# Decriminalize Nature Columbus

Rebuild of decriminalizenaturecolumbus.org (formerly WordPress + Elementor Pro) in **Astro 7 + Tailwind CSS 4**, deployed on **Vercel**.

Every page is static HTML. The only server code is the newsletter endpoint (`src/pages/api/subscribe.ts`), which adds subscribers to the existing **Mailchimp** audience.

## Commands

Node is pinned to 22.23.5 via Volta (`package.json` → `volta`). Astro 7 needs ≥ 22.23.4.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server at http://localhost:4321 |
| `npm run build` | Production build (`.vercel/output/`) |
| `npm run check` | Type-check `.astro` / `.ts` files |
| `node scripts/smoke.mjs [url]` | Behavioural tests (menu, form, anchors, video, no third-party requests) |
| `node scripts/capture.mjs <url> <dir>` | Full-page screenshots at 1440 / 1024 / 768 / 390 for visual comparison |

## Editing content

| What | Where |
|---|---|
| Research papers | `src/content/research.json` |
| News articles | `src/content/news.json` |
| Cities/states list | `src/data/cities.json` |
| Entheogen cards | `src/data/entheogens.ts` |
| Nav, social links, site name | `src/data/site.ts` |
| Home page copy | `src/pages/index.astro` |

To add a research paper or article, add an object to the JSON file. Its position in the file is its position on the page. Put the image in `src/assets/uploads/`.

```json
{
  "id": "short-unique-slug",
  "title": "Paper title",
  "image": "../assets/uploads/my-image.jpeg",
  "body": ["One-paragraph summary. Inline <a href=\"…\">links</a> are allowed."],
  "url": "https://link-to-the-paper",
  "linkLabel": "View research paper…"
}
```

Images are converted to AVIF/WebP at several sizes automatically at build time.

## Environment variables

See `.env.example`. In Vercel: Project → Settings → Environment Variables (Production and Preview).

| Variable | Used for |
|---|---|
| `MAILCHIMP_API_KEY`, `MAILCHIMP_AUDIENCE_ID` | Newsletter signups (Mailchimp → Account → Extras → API keys; Audience → Settings) |
| `MAILCHIMP_STATUS` | `pending` (double opt-in, default) or `subscribed` |
| `RESEND_API_KEY` | Contact form email delivery (resend.com → API Keys) |
| `CONTACT_EMAIL` | Where contact-form messages go; also the (encoded) "email us" link |
| `CONTACT_FROM` | Sender on a Resend-verified domain, e.g. `DN Columbus Website <website@yourdomain.org>` |

Without them the site still builds and runs. The newsletter or contact form shows a "try again later" message, and
the "email us" link is hidden until `CONTACT_EMAIL` is set.

## Anti-spam

Both forms (`/api/subscribe/`, `/api/contact/`) are screened by `src/lib/spam.ts`, cheapest check first:

1. **Same-site**: the request's Origin/Referer must be this site.
2. **Honeypot**: a hidden `company` field; anything in it is a bot.
3. **Minimum fill time**: the form records its load time (`ts`); posts under 3 seconds later are dropped.
4. **Vercel BotID**: invisible bot detection (`botid` package; client in `src/scripts/forms.ts`, proxy routes in
   `vercel.json`). It treats everyone as human in local development.
5. **Content rules** (contact form): no links in the name, at most 2 links in the message.

Honeypot and timing failures get a fake "success" so bots learn nothing. Same-site and BotID failures get a 403
with a message. The forms need JavaScript: the submit buttons stay disabled without it. The "email us" link's address
ships reversed + base64-encoded and is decoded in the browser, so it never appears as plain text in the HTML.

## Layout of the code

- `src/layouts/BaseLayout.astro`: `<head>` (SEO, Open Graph, JSON-LD, fonts), header, footer, fade-in script
- `src/components/`:
  - `Header`: sticky, sky-colored, text wordmark, mobile menu
  - `Footer`
  - `PageBanner`
  - `CoverImage`: art-directed hero images
  - `NewsletterSignup`: the form card
  - `LinkCard`
  - `CitiesList`
  - `SocialIcons`
- `src/styles/global.css`: the design system
  - Tokens: brand colors, `--color-ice`, shadows, breakpoints
  - Reusable classes: `container-page`, `section`, `h-section`, `h-card`, `lede`, `prose-body`, `btn-primary`, `btn-outline`, `btn-light`, `link-arrow`
- Breakpoints: phone < 768px, tablet 768–1024px (`md:`), desktop ≥ 1025px (`lg:`)

## Design notes

- The header background is `--color-ice` (`#D3FBFB`), the exact sky color along the top edge of the 2026 hero and banner art. Heroes and banners are anchored to their top edge and add a short ice fade, so the header and image read as one continuous sky. Keep new header or hero art on that sky color, or update the token.
- Two font families: Lora (headings) and Open Sans (everything else).
- Social preview image: `public/og-image.png` (1200×630), generated from the home hero art plus the badge.
