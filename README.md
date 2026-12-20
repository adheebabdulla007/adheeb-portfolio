# Adheeb Abdulla, portfolio

Personal site of Adheeb Abdulla, software engineer (.NET, ERP, business systems) in Dubai.
Live: https://adheebabdulla007.github.io/adheeb-portfolio/

## Stack

[Astro](https://astro.build) static site, no UI framework. Oswald, Inter and JetBrains Mono, self-hosted through Fontsource.
Images are optimised at build time. Client scripts are small and page-local: scroll reveal and chapter tracking
(`src/layouts/Base.astro`), the code portrait (`src/scripts/portrait.ts`, 2D canvas), the trophy and the chapter demos.

## Structure

```
src/data/me.ts                 Contact details and chapter list. Edit facts here.
src/data/portrait-tones.json   Brightness grid for the code portrait (made offline from a photo; the photo is not in the repo)
src/data/portrait-code.cs      The C# the portrait is drawn with and that the hover view shows
src/pages/index.astro          Home: hero, four chapters, one-minute summary, contact
src/pages/work/*.astro         Case studies (first GCC client, Pursuit)
src/components/                Portrait, Award (trophy), Next (case-study footer)
src/scripts/                   Portrait canvas and the C# highlighter for the hover view
src/layouts/Base.astro         Page shell: head, top bar, chapter bar, shared scripts
src/styles/global.css          All styles; tokens at the top
src/assets/trophy.png          Trophy cut out from a photo; resized and converted at build time
public/                        CV, favicon, social preview, portrait still image
tests/                         Static checks, axe checks, end-to-end checks on 13 device profiles
```

## Develop

```sh
npm ci
npm run dev           # http://localhost:4321/adheeb-portfolio/
npm run build
npm test              # static checks on dist/
npm run preview       # then, in another terminal:
npm run test:browser  # overflow, console errors, axe
npm run test:e2e      # devices, links, keyboard, no-JS (BROWSER=firefox|webkit to switch)
```

`test:browser` needs Chromium: `npx playwright install chromium`, or set `CHROME_PATH`.

## Deploy

Pushing to `main` deploys `dist/` to GitHub Pages (`.github/workflows/publish.yml`). Pages must use "GitHub Actions" as its source.
For a custom domain later, set repository variables `SITE_URL` and `BASE_PATH` (`/`) and add the domain under Settings → Pages.

## Content

Company source code and client data are confidential, so work is shown with diagrams, not screenshots.
Photographs, CV and identifying content belong to Adheeb Abdulla and may not be reused.
