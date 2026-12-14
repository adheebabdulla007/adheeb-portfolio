import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// GitHub Pages today. For a custom domain later, set SITE_URL=https://your.domain and BASE_PATH=/
const site = process.env.SITE_URL || 'https://adheebabdulla007.github.io';
const base = process.env.BASE_PATH || '/adheeb-portfolio';

export default defineConfig({
  site,
  base,
  trailingSlash: 'always',
  integrations: [sitemap()],
});
