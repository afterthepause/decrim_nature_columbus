// @ts-check
import { defineConfig, envField, fontProviders } from 'astro/config';
import vercel from '@astrojs/vercel';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://www.decriminalizenaturecolumbus.org',

  // Every page is prerendered to static HTML. The only server code is the
  // newsletter endpoint (src/pages/api/subscribe.ts, `prerender = false`).
  output: 'static',
  adapter: vercel(),

  // Keep the WordPress URL shape (/research/, /news-articles/) so links and SEO carry over.
  trailingSlash: 'always',
  build: {
    format: 'directory',
    // The whole stylesheet is small; inlining it removes the one render-blocking request.
    inlineStylesheets: 'always',
  },

  integrations: [
    sitemap({
      filter: (page) => !page.includes('/newsletter/'),
    }),
  ],

  vite: {
    plugins: [tailwindcss()],
  },

  // Keeps dev-server screenshots (scripts/capture.mjs) clean.
  devToolbar: { enabled: false },

  // Self-hosted at build time — no requests to Google/Adobe at runtime.
  // Names are --ff-* so they don't collide with Tailwind's --font-* theme namespace.
  // Two families only: Lora (headings) + Open Sans (everything else).
  fonts: [
    {
      name: 'Lora',
      cssVariable: '--ff-lora',
      provider: fontProviders.fontsource(),
      weights: [500, 600, 700],
      styles: ['normal'],
      fallbacks: ['Georgia', 'serif'],
    },
    {
      name: 'Open Sans',
      cssVariable: '--ff-open-sans',
      provider: fontProviders.fontsource(),
      weights: [400, 500, 600, 700],
      styles: ['normal'],
      fallbacks: ['Arial', 'sans-serif'],
    },
  ],

  env: {
    schema: {
      // Mailchimp Marketing API. The key's suffix (e.g. "-us21") is the server prefix.
      MAILCHIMP_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      MAILCHIMP_AUDIENCE_ID: envField.string({ context: 'server', access: 'secret', optional: true }),
      // "pending" = double opt-in (Mailchimp sends a confirmation email); "subscribed" = single opt-in.
      MAILCHIMP_STATUS: envField.enum({
        context: 'server',
        access: 'public',
        values: ['pending', 'subscribed'],
        default: 'pending',
      }),
    },
  },

  // Old WordPress URLs that may be bookmarked or indexed.
  redirects: {
    '/Home/': '/',
    '/home/': '/',
    '/sitemap_index.xml': '/sitemap-index.xml',
    '/page-sitemap.xml': '/sitemap-index.xml',
    '/wp-sitemap.xml': '/sitemap-index.xml',
    '/feed/': '/',
  },
});
