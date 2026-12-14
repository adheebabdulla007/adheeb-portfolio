# Adheeb Abdulla, portfolio

Personal site of Adheeb Abdulla, software engineer (.NET, ERP, business systems) in Dubai.
Live: https://adheebabdulla007.github.io/adheeb-portfolio/

## Stack

[Astro](https://astro.build) static site. Geist, Geist Mono and Instrument Serif, self-hosted through Fontsource.
Images are optimised at build time. The only client script is the "Ring up a sale" demo and a scroll reveal.

## Structure

```
src/data/site.ts             Contact details and the project list. Edit facts here.
src/pages/index.astro        Home: hero, highlights, work, demo, about, contact
src/pages/work/*.astro       Project pages (GCC onboarding, Jewellery ERP, Pursuit, Speech AI)
src/components/Counter.astro "Ring up a sale" jewellery counter demo (sample data)
src/layouts/                 Page shell and project page layout
src/styles/site.css          All styles; palette and type at the top
public/                      CV, favicon, social preview image
tests/                       Static build checks and browser checks
```

## Develop

```sh
npm ci
npm run dev           # http://localhost:4321/adheeb-portfolio/
npm run build
npm test              # static checks on dist/
npm run preview       # then, in another terminal:
npm run test:browser  # overflow, console errors, axe at 5 widths
```

`test:browser` needs Chromium: `npx playwright install chromium`, or set `CHROME_PATH`.

## Deploy

Pushing to `main` deploys `dist/` to GitHub Pages (`.github/workflows/publish.yml`). Pages must use "GitHub Actions" as its source.
For a custom domain later, set repository variables `SITE_URL` and `BASE_PATH` (`/`) and add the domain under Settings → Pages.

## Content

Company source code and client data are confidential, so work is shown with diagrams, not screenshots.
Photographs, CV and identifying content belong to Adheeb Abdulla and may not be reused.
