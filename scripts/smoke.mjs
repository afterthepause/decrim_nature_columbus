// Behavioural smoke test against a running server (dev, preview, or a Vercel URL).
//   node scripts/smoke.mjs [baseUrl=http://localhost:4321]
// Never submits a real email to Mailchimp: the only valid-looking submission uses the honeypot.
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://localhost:4321';
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const browser = await chromium.launch();

// --- Mobile menu ----------------------------------------------------------
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${base}/research/`);
  const toggle = page.locator('[data-menu-toggle]');
  const menu = page.locator('#mobile-menu');
  check('mobile menu hidden initially', !(await menu.isVisible()));
  await toggle.click();
  check('mobile menu opens', await menu.isVisible());
  check('toggle aria-expanded=true', (await toggle.getAttribute('aria-expanded')) === 'true');
  await page.keyboard.press('Escape');
  check('Escape closes menu', !(await menu.isVisible()));
  check('focus returns to toggle', await toggle.evaluate((el) => el === document.activeElement));
  await toggle.click();
  await menu.getByRole('link', { name: 'Contact' }).click();
  await page.waitForURL(/\/#contact$/);
  check('Contact link lands on /#contact', page.url().endsWith('/#contact'));
  await page.close();
}

// --- Desktop nav + anchors ---------------------------------------------------
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${base}/`);
  check('one <h1> on home', (await page.locator('h1').count()) === 1);
  check('single newsletter form in #contact', (await page.locator('#contact form[data-newsletter-form]').count()) === 1 && (await page.locator('form[data-newsletter-form]').count()) === 1);
  check('header has no badge image', (await page.locator('header[data-site-header] img').count()) === 0);
  check('no DN Georgia link', (await page.locator('a[href*="decriminalizenaturegeorgia"]').count()) === 0);
  check('footer links to national DN', (await page.locator('footer a[href="https://www.decriminalizenature.org/"]').count()) === 1);
  const cities = await page.locator('#cities li, section:has(h3:text("Cities and States")) li').count();
  check('35 cities/states listed (incl. 2025–26 additions)', cities === 35, String(cities));
  check('national intro video present (click-to-load)', (await page.locator('[data-youtube="ywjEwxN9Nws"]').count()) === 1 && (await page.locator('iframe').count()) === 0);
  const moreInfo = await page.locator('a', { hasText: 'More Information' }).evaluateAll((as) => as.map((a) => a.href));
  check(
    'More Information links → decriminalizenature.org',
    moreInfo.length === 4 && moreInfo.every((h) => h.startsWith('https://www.decriminalizenature.org/understand/entheogenic-plants/')),
    moreInfo.map((h) => h.split('/').slice(-2, -1)[0]).join(', '),
  );
  check('no group photo', (await page.locator('img[src*="dn-columbus-group"], source[srcset*="dn-columbus-group"]').count()) === 0);
  const headerBg = await page.locator('header[data-site-header]').evaluate((el) => getComputedStyle(el).backgroundColor);
  check('header color = hero sky (#d3fbfb)', headerBg === 'rgb(211, 251, 251)', headerBg);
  await page.getByRole('link', { name: 'About' }).first().click();
  await page.waitForTimeout(800);
  const aboutTop = await page.locator('#about').evaluate((el) => el.getBoundingClientRect().top);
  check('About anchor scrolls to Who We Are', Math.abs(aboutTop) < 120, `top=${Math.round(aboutTop)}`);
  await page.goto(`${base}/research/`);
  check('Research nav item marked current', (await page.locator('nav a[aria-current="page"]', { hasText: 'Research' }).count()) >= 1);
  check('20 research cards', (await page.locator('main article').count()) === 20);
  const first = await page.locator('main article h2').first().textContent();
  check('research order matches WordPress', first?.startsWith('Ibogaine treatment outcomes') ?? false, first ?? '');
  await page.goto(`${base}/news-articles/`);
  check('16 news cards', (await page.locator('main article').count()) === 16);
  await page.close();
}

// --- Newsletter form (with JS) ----------------------------------------------
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${base}/`);
  const form = page.locator('form[data-newsletter-form]').first();
  const submit = form.getByRole('button', { name: 'Subscribe' });
  await submit.click();
  check('empty submit shows field errors', await form.locator('[data-error-for="email"]').isVisible());
  check('empty submit sets aria-invalid', (await form.locator('input[name="email"]').getAttribute('aria-invalid')) === 'true');

  await form.locator('input[name="firstName"]').fill('Test');
  await form.locator('input[name="lastName"]').fill('Bot');
  await form.locator('input[name="email"]').fill('not-an-email');
  await submit.click();
  check('invalid email caught client-side', (await form.locator('[data-error-for="email"]').textContent())?.includes('valid') ?? false);

  // Honeypot filled → server pretends success and never calls Mailchimp.
  await form.locator('input[name="email"]').fill('honeypot@example.com');
  await form.locator('input[name="company"]').evaluate((el) => (el.value = 'Spam Inc'));
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().includes('/api/subscribe/')),
    submit.click(),
  ]);
  check('honeypot submission returns 200', res.status() === 200);
  await page.waitForTimeout(200);
  check('success message shown', ((await form.locator('[data-form-status]').textContent()) ?? '').startsWith('Thank you'));
  await page.close();
}

// --- Endpoint directly ----------------------------------------------------------
{
  const post = (body, accept = 'application/json') =>
    fetch(`${base}/api/subscribe/`, { method: 'POST', body: new URLSearchParams(body), headers: { Accept: accept }, redirect: 'manual' });
  let r = await post({ firstName: '', lastName: 'X', email: 'bad' });
  const j = await r.json();
  check('API rejects invalid input with 400', r.status === 400 && Boolean(j.fields?.email && j.fields?.firstName));
  r = await post({ firstName: 'A', lastName: 'B', email: 'a@example.com', company: 'bot' }, 'text/html');
  check('no-JS honeypot → 303 to /newsletter/thanks/', r.status === 303 && (r.headers.get('location') ?? '').endsWith('/newsletter/thanks/'));
  r = await post({ firstName: '', lastName: '', email: '' }, 'text/html');
  check('no-JS invalid → 303 to /newsletter/error/', r.status === 303 && (r.headers.get('location') ?? '').endsWith('/newsletter/error/'));
}

// --- YouTube facade -------------------------------------------------------------
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const ytRequests = [];
  page.on('request', (req) => /youtube|ytimg|googlevideo/.test(new URL(req.url()).host) && ytRequests.push(req.url()));
  await page.goto(`${base}/`);
  await page.locator('[data-youtube] a').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  check('no YouTube requests before play', ytRequests.length === 0, `${ytRequests.length} requests`);
  await page.locator('[data-youtube] a').click();
  const src = await page.locator('[data-youtube] iframe').getAttribute('src');
  check('click loads youtube-nocookie iframe', src?.startsWith('https://www.youtube-nocookie.com/embed/ywjEwxN9Nws') ?? false);
  await page.close();
}

// --- Third-party requests on page load ----------------------------------------
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const hosts = new Set();
  page.on('request', (req) => hosts.add(new URL(req.url()).host));
  for (const p of ['/', '/research/', '/news-articles/']) {
    await page.goto(`${base}${p}`, { waitUntil: 'networkidle' });
  }
  const baseHost = new URL(base).host;
  const external = [...hosts].filter((h) => h !== baseHost && !h.endsWith('vercel-insights.com') && !h.endsWith('vercel-scripts.com'));
  check('no third-party requests on load', external.length === 0, external.join(', '));
  await page.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
