// Browser checks: no horizontal overflow, no console errors, axe WCAG A/AA.
// Usage: npm run build && npm run preview (in another terminal), then `npm run test:browser`.
// Set CHROME_PATH to use an existing Chrome; otherwise run `npx playwright install chromium` first.
import { chromium } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const axeSource = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
const origin = process.env.PREVIEW_URL ?? 'http://localhost:4321/adheeb-portfolio/';
const paths = ['', 'work/gcc-onboarding/', 'work/jewellery-erp/', 'work/pursuit/', 'work/speech-ai/', '404/'];
const viewports = [[320, 640], [390, 844], [768, 1024], [1366, 768], [1920, 1080]];

await mkdir('qa', { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
let failures = 0;
for (const reducedMotion of ['no-preference', 'reduce']) {
  for (const [width, height] of viewports) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    for (const p of paths) {
      await page.goto(origin + p, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 0) { failures++; console.log(`OVERFLOW ${overflow}px at ${width}px: /${p}`); }
      if (reducedMotion === 'reduce' || width === 390 || width === 1366) {
        await page.addScriptTag({ content: axeSource });
        const result = await page.evaluate(async () => {
          document.querySelectorAll('.rv').forEach((el) => el.classList.add('in'));
          await new Promise((r) => setTimeout(r, 900));
          return window.axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] });
        });
        for (const v of result.violations) { failures++; console.log(`AXE ${v.id} (${v.nodes.length}) at ${width}px /${p}: ${v.help}`); }
      }
      if (reducedMotion === 'no-preference') {
        await page.screenshot({ path: `qa/${(p || 'home').replace(/\//g, '_')}-${width}.png`, fullPage: true });
      }
    }
    for (const e of errors) { failures++; console.log(`CONSOLE at ${width}px: ${e}`); }
    await page.close();
  }
}
await browser.close();
console.log(failures ? `${failures} problem(s)` : 'Browser checks passed');
process.exitCode = failures ? 1 : 0;
