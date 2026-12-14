# Adheeb Abdulla, portfolio

Personal site of Adheeb Abdulla V P, ERP and .NET software engineer in Dubai.
Live: https://adheebabdulla007.github.io/adheeb-portfolio/

## Stack

[Astro](https://astro.build) static site. No client framework; one small script for scroll reveals.
Fonts are self-hosted through Fontsource. Images are optimised at build time.

## Structure

```
src/data/profile.ts        Contact details, timeline, skills, languages. Edit facts here.
src/pages/index.astro      Home: hero, selected work, about, contact
src/pages/work/*.astro     Case studies (GCC ERP migration, Pursuit)
src/layouts/               Base page shell and case-study layout
src/styles/global.css      All styles; design tokens at the top
public/                    CV PDF, favicon, social preview image
tests/                     Static build checks and browser checks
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

`test:browser` needs Chromium: run `npx playwright install chromium`, or set `CHROME_PATH`.

## Deploy

Pushing to `main` runs `.github/workflows/publish.yml` and deploys `dist/` to GitHub Pages.
In the repository settings, Pages must use "GitHub Actions" as its source.

### Custom domain later

Set repository variables `SITE_URL` (for example `https://adheeb.dev`) and `BASE_PATH` (`/`), add the domain under Settings → Pages, and push. No code changes needed.

## Content notes

Company source code and client data are private, so the ERP work is shown with diagrams, not screenshots.
Personal photographs, CV and identifying content belong to Adheeb Abdulla V P and may not be reused.
