// Behavioural smoke test against a running server (dev, preview, or a Vercel URL).
//   node scripts/smoke.mjs [baseUrl=http://localhost:4321]
// For a deployment behind Vercel Authentication, pass the token from a share link:
//   VERCEL_SHARE=<_vercel_share value> node scripts/smoke.mjs https://<deployment>.vercel.app
// Never submits a real email to Mailchimp: the only valid-looking submission uses the honeypot.
import { chromium, request } from 'playwright';

const base = process.argv[2] ?? 'http://localhost:4321';
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const browser = await chromium.launch();

// Protected deployments: open the share link once, then reuse its access cookie everywhere.
const cookies = [];
if (process.env.VERCEL_SHARE) {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto(`${base}/?_vercel_share=${process.env.VERCEL_SHARE}`);
  cookies.push(...(await ctx.cookies()));
  await ctx.close();
  if (!cookies.length) console.log('WARN  share link set no cookie; protected pages may fail');
}
const newPage = async (opts) => {
  const ctx = await browser.newContext(opts);
  if (cookies.length) await ctx.addCookies(cookies);
  return ctx.newPage();
};
const api = await request.newContext({ storageState: { cookies, origins: [] } });

// --- Mobile menu ----------------------------------------------------------
{
  const page = await newPage({ viewport: { width: 390, height: 844 } });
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
  const page = await newPage({ viewport: { width: 1440, height: 900 } });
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
  const page = await newPage({ viewport: { width: 1440, height: 900 } });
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

// --- Contact form + "email us" link -----------------------------------------------
{
  const page = await newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${base}/`);
  const raw = await (await api.get(`${base}/`)).text();
  check('contact form in #contact', (await page.locator('#contact form[data-contact-form]').count()) === 1);
  check('submit buttons ship disabled (need JS)', (raw.match(/<button type="submit" disabled/g) ?? []).length === 2);
  const form = page.locator('form[data-contact-form]');
  const submit = form.getByRole('button', { name: 'Send Message' });
  check('JS enables contact submit', await submit.isEnabled());
  await submit.click();
  check(
    'contact empty submit shows 3 field errors',
    (await form.locator('[data-error-for]:not(.hidden)').count()) === 3,
  );
  const mail = page.locator('a[href^="mailto:"]');
  if ((await page.locator('a[data-email]').count()) > 0) {
    const addr = ((await mail.first().getAttribute('href')) ?? '').replace(/^mailto:/, '');
    check('email link decoded to a mailto', (await mail.count()) === 1 && addr.includes('@'));
    check('address not in page HTML as plain text', !raw.includes(addr) && !raw.includes('mailto:'));
  } else {
    console.log('SKIP  email link (CONTACT_EMAIL not set)');
  }
  // Honeypot filled → server pretends success; nothing is emailed.
  await form.locator('input[name="name"]').fill('Test Bot');
  await form.locator('input[name="email"]').fill('honeypot@example.com');
  await form.locator('textarea[name="message"]').fill('This is an automated test message.');
  await form.locator('input[name="company"]').evaluate((el) => (el.value = 'Spam Inc'));
  const [res] = await Promise.all([page.waitForResponse((r) => r.url().includes('/api/contact/')), submit.click()]);
  await page.waitForTimeout(200);
  check('contact honeypot → fake success', res.status() === 200 && ((await form.locator('[data-form-status]').textContent()) ?? '').startsWith('Thank you'));
  await page.close();
}

// --- Endpoints directly: anti-spam layers ---------------------------------------
{
  const remote = !/localhost|127\.0\.0\.1/.test(base);
  const origin = new URL(base).origin;
  const oldTs = () => String(Date.now() - 10_000);
  const post = (path, body, { accept = 'application/json', from = origin } = {}) =>
    api.post(`${base}${path}`, {
      form: body,
      headers: { Accept: accept, ...(from ? { Origin: from } : {}) },
      maxRedirects: 0,
    });
  const msg = { name: 'Tester', email: 'a@example.com', message: 'Hello there, this is a test.' };

  let r = await post('/api/contact/', { ...msg, ts: oldTs() }, { from: 'https://evil.example' });
  check('cross-site POST rejected (403)', r.status() === 403);
  r = await post('/api/subscribe/', { firstName: 'A', lastName: 'B', email: 'a@example.com', ts: oldTs() }, { from: null });
  check('POST without Origin rejected (403)', r.status() === 403);
  r = await post('/api/contact/', { ...msg, ts: oldTs(), company: 'Spam Inc' });
  check('honeypot → silent 200', r.status() === 200 && (await r.json()).ok === true);
  r = await post('/api/contact/', { ...msg, ts: String(Date.now()) });
  check('submitted < 3s after load → silent 200', r.status() === 200 && (await r.json()).ok === true);
  r = await post('/api/subscribe/', { firstName: 'A', lastName: 'B', email: 'a@example.com' });
  check('missing load stamp → silent 200', r.status() === 200 && (await r.json()).ok === true);

  if (remote) {
    // On Vercel, scripted requests carry no BotID token → classified as bots.
    r = await post('/api/contact/', { ...msg, ts: oldTs() });
    check('BotID blocks scripted contact POST (403)', r.status() === 403);
    r = await post('/api/subscribe/', { firstName: 'A', lastName: 'B', email: 'a@example.com', ts: oldTs() });
    check('BotID blocks scripted subscribe POST (403)', r.status() === 403);
  } else {
    // Locally BotID treats everyone as human, so validation + content rules are reachable.
    r = await post('/api/subscribe/', { firstName: '', lastName: 'X', email: 'bad', ts: oldTs() });
    const j = await r.json();
    check('subscribe validates input (400)', r.status() === 400 && Boolean(j.fields?.email && j.fields?.firstName));
    r = await post('/api/contact/', { name: 'A', email: 'nope', message: 'short', ts: oldTs() });
    const k = await r.json();
    check('contact validates input (400)', r.status() === 400 && Boolean(k.fields?.email && k.fields?.message));
    r = await post('/api/contact/', { ...msg, message: 'Buy now http://a.example http://b.example http://c.example', ts: oldTs() });
    check('contact rejects 3+ links (400)', r.status() === 400 && Boolean((await r.json()).fields?.message));
    r = await post('/api/contact/', { ...msg, name: 'Visit www.spam.example', ts: oldTs() });
    check('contact rejects a link in the name (400)', r.status() === 400 && Boolean((await r.json()).fields?.name));
    r = await post('/api/subscribe/', { firstName: 'A', lastName: 'B', email: 'a@example.com', company: 'bot', ts: oldTs() }, { accept: 'text/html' });
    check('no-JS post → 303 redirect', r.status() === 303 && (r.headers()['location'] ?? '').endsWith('/newsletter/thanks/'));
  }
}

// --- YouTube facade -------------------------------------------------------------
{
  const page = await newPage({ viewport: { width: 1440, height: 900 } });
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
  const page = await newPage({ viewport: { width: 1440, height: 900 } });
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

await api.dispose();
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
