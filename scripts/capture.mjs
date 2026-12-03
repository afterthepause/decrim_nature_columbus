// Full-page screenshots of the site at the four QA widths, for side-by-side comparison.
//
//   node scripts/capture.mjs <baseUrl> <outDir> [--dump]
//
//   node scripts/capture.mjs https://www.decriminalizenaturecolumbus.org reference/live --dump
//   node scripts/capture.mjs http://localhost:4321 reference/local
//
// --dump also writes a computed-style outline of every Elementor element (live site only),
// which is where the exact sizes/colors/spacing in src/styles/global.css came from.
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const [baseUrl, outDir, ...flags] = process.argv.slice(2);
if (!baseUrl || !outDir) {
  console.error('usage: node scripts/capture.mjs <baseUrl> <outDir> [--dump]');
  process.exit(1);
}
const dump = flags.includes('--dump');
const pages = { home: '/', research: '/research/', news: '/news-articles/' };
const widths = [1440, 1024, 768, 390];

// Runs in the page: one line per Elementor element with its box and key computed styles.
function elementorOutline() {
  const R = (n) => Math.round(n);
  const skip = ['rgba(0, 0, 0, 0)', 'none', 'normal', '0px', 'auto', 'start', '0% 0%', '50% 50%'];
  const st = (el, keys) => {
    const c = getComputedStyle(el);
    return keys
      .map((k) => {
        const v = String(c[k] ?? '');
        if (!v || skip.includes(v)) return '';
        return k.replace(/([A-Z])/g, (m) => '-' + m.toLowerCase()) + ':' + v.replace(/-apple-system.*$/, 'SYS');
      })
      .filter(Boolean)
      .join('; ');
  };
  const text = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color', 'textAlign', 'letterSpacing',
    'textTransform', 'textShadow', 'backgroundColor', 'borderRadius', 'paddingTop', 'paddingBottom',
    'paddingLeft', 'paddingRight', 'boxShadow', 'borderTopWidth', 'borderTopColor', 'borderTopStyle'];
  const out = [];
  document.querySelectorAll('[data-element_type]').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.height === 0) return;
    const t = el.dataset.element_type;
    const w = (el.dataset.widget_type || '').replace('.default', '');
    let line = `${t[0]} ${el.dataset.id} ${w} [${R(r.left)},${R(r.top + scrollY)} ${R(r.width)}x${R(r.height)}]`;
    if (t !== 'widget') {
      const s = st(el, ['backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundPosition', 'paddingTop',
        'paddingBottom', 'paddingLeft', 'paddingRight', 'marginTop', 'marginBottom', 'borderRadius', 'boxShadow']);
      if (s) line += ` {${s.replace(/url\("[^"]*\/([^/"?]+)[^"]*"\)/g, 'url($1)')}}`;
      const inner = el.querySelector(':scope > .elementor-container, :scope > .elementor-widget-wrap');
      if (inner) {
        const s2 = st(inner, ['paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight', 'backgroundColor',
          'borderRadius', 'boxShadow', 'maxWidth']);
        line += ` in[${R(inner.getBoundingClientRect().width)}${s2 ? ' ' + s2 : ''}]`;
      }
    } else {
      const tgt = el.querySelector('.elementor-heading-title, .elementor-button, .elementor-social-icon, img, form, .elementor-field')
        || el.querySelector('.elementor-widget-container') || el;
      line += tgt.tagName === 'IMG'
        ? ` {${st(tgt, ['width', 'height', 'objectFit', 'borderRadius', 'boxShadow', 'opacity'])}}`
        : ` {${st(tgt, text)}}`;
      if (w === 'text-editor') {
        const p = el.querySelector('p, li');
        if (p) line += ` p{${st(p, ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color', 'textAlign', 'marginBottom'])}}`;
        const span = el.querySelector('p span[style], p a');
        if (span) line += ` span{${st(span, ['fontFamily', 'fontSize', 'fontWeight', 'color', 'textDecorationLine'])}}`;
      }
      if (w === 'form') {
        const f = el.querySelector('.elementor-field');
        const b = el.querySelector('.elementor-button');
        const l = el.querySelector('.elementor-field-label');
        if (f) line += ` field{${st(f, [...text, 'height', 'borderTopWidth', 'borderTopColor', 'borderTopStyle'])}}`;
        if (b) line += ` btn{${st(b, [...text, 'height'])}}`;
        if (l) line += ` label{${st(l, ['display', 'fontFamily', 'fontSize', 'color'])}}`;
      }
      const wc = el.querySelector('.elementor-widget-container');
      if (wc) {
        const s = st(wc, ['marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'paddingTop', 'paddingBottom',
          'paddingLeft', 'paddingRight', 'backgroundColor', 'borderRadius', 'boxShadow']);
        if (s) line += ` wc{${s}}`;
      }
      const txt = (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      if (txt) line += ` "${txt}"`;
    }
    out.push(line);
  });
  // Header/footer outside Elementor (Hello theme footer, sticky header on inner pages)
  document.querySelectorAll('header, footer, #site-footer, .site-footer').forEach((el) => {
    const r = el.getBoundingClientRect();
    out.push(`# ${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ').slice(0, 3).join('.')} [${R(r.left)},${R(r.top + scrollY)} ${R(r.width)}x${R(r.height)}] {${st(el, ['backgroundColor', 'position', 'paddingTop', 'paddingBottom'])}}`);
  });
  return out.join('\n');
}

const browser = await chromium.launch();
await mkdir(outDir, { recursive: true });
for (const width of widths) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  for (const [name, path] of Object.entries(pages)) {
    await page.goto(new URL(path, baseUrl).href, { waitUntil: 'networkidle' });
    // Reveal entrance-animated elements and trigger lazy images, then return to top.
    await page.evaluate(async () => {
      document.querySelectorAll('.elementor-invisible').forEach((e) => e.classList.remove('elementor-invisible'));
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(outDir, `${name}-${width}.png`), fullPage: true });
    if (dump && [1440, 1024, 390].includes(width)) {
      await writeFile(join(outDir, `${name}-${width}.styles.txt`), await page.evaluate(elementorOutline));
    }
    console.log(`captured ${name} @ ${width}`);
  }
  await ctx.close();
}
await browser.close();
