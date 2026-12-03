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

See `.env.example`. In Vercel: Project → Settings → Environment Variables.

- `MAILCHIMP_API_KEY`: Mailchimp → Account → Extras → API keys
- `MAILCHIMP_AUDIENCE_ID`: Audience → Settings → Audience name and defaults
- `MAILCHIMP_STATUS`: `pending` (double opt-in, the default) or `subscribed`

Without the Mailchimp variables the site still builds and runs. The form shows a "try again later" error.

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
