import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// GitHub Pages by default. For a custom domain set SITE_URL=https://domain and BASE_PATH=/
export default defineConfig({
  site: process.env.SITE_URL || 'https://adheebabdulla007.github.io',
  base: process.env.BASE_PATH || '/adheeb-portfolio',
  trailingSlash: 'always',
  integrations: [sitemap()],
});
