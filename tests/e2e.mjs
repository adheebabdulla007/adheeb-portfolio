// End-to-end QA across devices, browsers and edge cases.
// Usage: npm run build && npm run preview (another terminal), then `npm run test:e2e`.
// BROWSER=chromium|firefox|webkit (default chromium). CHROME_PATH to reuse an installed Chrome.
// SHOTS=dir saves viewport screenshots.
import { chromium, firefox, webkit, devices } from 'playwright';
import { mkdir } from 'node:fs/promises';

const origin = process.env.PREVIEW_URL ?? 'http://localhost:4321/adheeb-portfolio/';
const engine = { chromium, firefox, webkit }[process.env.BROWSER ?? 'chromium'];
const shots = process.env.SHOTS;
if (shots) await mkdir(shots, { recursive: true });
const browser = await engine.launch(engine === chromium && process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const isFirefox = engine === firefox;

const strip = (d) => { const { defaultBrowserType, ...rest } = d; if (isFirefox) { delete rest.isMobile; } return rest; };
const profiles = [
  ['galaxy-s9', strip(devices['Galaxy S9+'])],
  ['iphone-se', strip(devices['iPhone SE'])],
  ['iphone-15', strip(devices['iPhone 15 Pro Max'])],
  ['pixel-7', strip(devices['Pixel 7'])],
  ['phone-landscape', strip(devices['iPhone 13 landscape'])],
  ['small-320', { viewport: { width: 320, height: 568 } }],
  ['ipad-mini', strip(devices['iPad Mini'])],
  ['ipad-pro-landscape', strip(devices['iPad Pro 11 landscape'])],
  ['laptop-1280', { viewport: { width: 1280, height: 720 } }],
  ['zoom-200', { viewport: { width: 683, height: 384 } }],
  ['desktop-1440', { viewport: { width: 1440, height: 900 } }],
  ['desktop-1920', { viewport: { width: 1920, height: 1080 } }],
  ['wide-2560', { viewport: { width: 2560, height: 1440 } }],
];
const pages = ['', 'work/gcc-onboarding/', 'work/pursuit/', 'missing-page/'];

let fails = 0;
const fail = (where, msg) => { fails++; console.log(`FAIL [${where}] ${msg}`); };
const wait = (p, ms) => p.waitForTimeout(ms);

// Layout problems visible at the current scroll position.
async function layoutCheck(page, where) {
  const r = await page.evaluate(() => {
    const out = [];
    const W = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > W) out.push(`page overflows by ${document.documentElement.scrollWidth - W}px`);
    for (const el of document.querySelectorAll('h1, h2, h3, p, a, b, dt, dd, li, span, td, th')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[aria-hidden="true"]')) continue;
      const b = el.getBoundingClientRect();
      if (b.width === 0 || b.height === 0) continue;
      if (b.right > W + 1 && !el.closest('.pipe, .gates')) out.push(`off-screen right: <${el.tagName.toLowerCase()} class="${el.className}"> "${el.textContent.trim().slice(0, 30)}"`);
      if (el.scrollWidth > el.clientWidth + 1 && cs.overflow !== 'visible' && !el.matches('.scrub-t, .vh, .hud-name span') && el.clientWidth > 0) out.push(`clipped text: "${el.textContent.trim().slice(0, 30)}"`);
    }
    return [...new Set(out)].slice(0, 6);
  });
  r.forEach((m) => fail(where, m));
}

for (const [name, ctxOpts] of profiles) {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const ctx = await browser.newContext({ ...ctxOpts, reducedMotion });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // 404s are checked on responses below; the 404 page's own console line is expected.
    page.on('console', (m) => m.type() === 'error' && !/status of 404/.test(m.text()) && errors.push(m.text()));
    page.on('requestfailed', (r) => { if (r.url().startsWith(origin)) errors.push(`request failed ${r.url()}`); });
    page.on('response', (r) => { if (r.url().startsWith(origin) && r.status() >= 400 && !r.url().includes('missing-page')) errors.push(`${r.status()} ${r.url()}`); });
    const tag = `${name}/${reducedMotion === 'reduce' ? 'reduced' : 'motion'}`;

    for (const p of pages) {
      await page.goto(origin + p, { waitUntil: 'networkidle' });
      if (p === 'missing-page/') { if (!(await page.textContent('h1'))?.match(/scene not found/i)) fail(tag, '404 page not shown'); continue; }
      // Fonts and images
      const media = await page.evaluate(async () => {
        await document.fonts.ready;
        const fonts = ['Oswald Variable', 'Inter Variable', 'JetBrains Mono Variable'].filter((f) => !document.fonts.check(`16px "${f}"`));
        return { fonts };
      });
      if (media.fonts.length) fail(tag, `fonts not loaded: ${media.fonts}`);
      // Walk the page in viewport steps
      const H = await page.evaluate(() => document.documentElement.scrollHeight);
      const vh = ctxOpts.viewport?.height ?? 800;
      let i = 0;
      for (let y = 0; y < H; y += Math.round(vh * 0.9), i++) {
        await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y);
        await wait(page, reducedMotion === 'reduce' ? 60 : 180);
        await layoutCheck(page, `${tag} /${p} @${y}`);
        if (shots && reducedMotion !== 'reduce' && p === '' && i % 3 === 0) await page.screenshot({ path: `${shots}/${name}-${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 60 });
      }
      // Images actually decoded once scrolled past
      const broken = await page.evaluate(() => [...document.images].filter((im) => !im.complete || im.naturalWidth === 0).map((im) => im.currentSrc || im.src));
      if (broken.length) fail(tag, `broken images: ${broken}`);
      // Everything revealed after a full pass
      const hidden = await page.evaluate(() => [...document.querySelectorAll('.rv:not(.in)')].map((e) => e.textContent.trim().slice(0, 30)));
      if (hidden.length) fail(`${tag} /${p}`, `never revealed after scrolling the whole page: ${hidden.join(' / ')}`);
    }

    // Home-specific behaviour
    await page.goto(origin, { waitUntil: 'networkidle' });
    const seq = await page.evaluate(() => {
      const s = document.querySelector('[data-seq]');
      return { on: s.classList.contains('seq-on'), v: s.querySelector('[data-v]').textContent };
    });
    if (reducedMotion === 'reduce') {
      if (seq.on) fail(tag, 'sequence animates under reduced motion');
      if (seq.v !== '130K+') fail(tag, `reduced motion shows ${seq.v} instead of 130K+`);
    } else if (!seq.on) {
      // Too short to pin (landscape phones): the scene must then show its final state in the flow.
      const vh = await page.evaluate(() => innerHeight);
      if (vh >= 500) fail(tag, 'sequence did not start');
      if (seq.v !== '130K+') fail(tag, `unpinned sequence shows ${seq.v}`);
    } else {
      // Start, middle and end of the sequence
      const at = async (f) => page.evaluate(async (f) => {
        const s = document.querySelector('[data-seq]');
        const top = s.getBoundingClientRect().top + scrollY;
        scrollTo({ top: top + f * (s.offsetHeight - innerHeight), behavior: 'instant' });
        await new Promise((r) => setTimeout(r, 250));
        const stage = s.querySelector('.seq-stage').getBoundingClientRect();
        const cur = s.querySelector('.steps li.cur');
        const machine = s.querySelector('.machine').getBoundingClientRect();
        const curBox = cur?.getBoundingClientRect();
        return {
          v: s.querySelector('[data-v]').textContent, step: s.dataset.step,
          stageTop: Math.round(stage.top), machineBottom: Math.round(machine.bottom), vh: innerHeight,
          curVisible: !!curBox && curBox.top >= 0 && curBox.bottom <= innerHeight,
        };
      }, f);
      const s0 = await at(0.02), s5 = await at(0.55), s1 = await at(1);
      if (s0.v !== '0') fail(tag, `sequence start shows ${s0.v}, expected 0`);
      if (s0.step !== '0') fail(tag, `sequence start step ${s0.step}`);
      if (s1.v !== '130K+') fail(tag, `sequence end shows ${s1.v}`);
      if (s1.step !== '5') fail(tag, `sequence end step ${s1.step}`);
      for (const [k, s] of [['start', s0], ['middle', s5], ['end', s1]]) {
        if (!s.curVisible) fail(tag, `sequence ${k}: current step is off screen`);
        if (s.machineBottom > s.vh + 2) fail(tag, `sequence ${k}: animation cut off at bottom (${s.machineBottom} > ${s.vh})`);
      }
    }
    // Timecode advances
    if (await page.locator('[data-timecode]').isVisible()) {
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await wait(page, 100);
      const t0 = await page.textContent('[data-timecode]');
      await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })); await wait(page, 200);
      const t1 = await page.textContent('[data-timecode]');
      if (t0 === t1) fail(tag, 'timecode does not move');
    }
    for (const e of errors) fail(tag, `console/network: ${e}`);
    await ctx.close();
  }
}

// ---------- Interactions (one phone, one desktop) ----------
for (const [name, opts] of [['phone', strip(devices['iPhone 13'])], ['desktop', { viewport: { width: 1440, height: 900 } }]]) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  const tag = `click/${name}`;
  await page.goto(origin, { waitUntil: 'networkidle' });

  // Every chapter link in the scrubber lands on its chapter, visible below the HUD
  const ids = await page.$$eval('[data-chapter-link]', (as) => as.map((a) => a.dataset.chapterLink));
  for (const id of ids) {
    await page.click(`[data-chapter-link="${id}"]`);
    await wait(page, 1200);
    const r = await page.evaluate((id) => {
      const s = document.getElementById(id).getBoundingClientRect();
      return { top: Math.round(s.top), hash: location.hash, cur: document.querySelector('[aria-current="step"]')?.dataset.chapterLink };
    }, id);
    if (Math.abs(r.top) > 80 && id !== 'credits') fail(tag, `chapter link #${id} landed at ${r.top}px`);
    if (r.hash !== `#${id}`) fail(tag, `chapter link #${id} hash is ${r.hash}`);
    if (r.cur !== id) fail(tag, `scrubber highlights ${r.cur} after jumping to ${id}`);
  }
  // Skip to credits
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.click('.hud-skip'); await wait(page, 1200);
  if (!(await page.locator('#credits h2').isVisible())) fail(tag, 'skip to credits did not reach credits');
  // Contact links have the right targets
  const hrefs = await page.$$eval('#credits a', (as) => as.map((a) => a.getAttribute('href')));
  for (const want of ['tel:+971508743256', 'mailto:adheebabdullavp@gmail.com', 'https://wa.me/971508743256', 'https://www.linkedin.com/in/adheeb-abdullavp/', 'https://github.com/adheebabdulla007']) {
    if (!hrefs.includes(want)) fail(tag, `credits missing ${want}`);
  }
  // CV downloads as a PDF
  const cv = await page.$eval('#credits a[href$=".pdf"]', (a) => a.href);
  const res = await page.request.get(cv);
  if (res.status() !== 200 || !(res.headers()['content-type'] ?? '').includes('pdf')) fail(tag, `CV link ${cv} → ${res.status()} ${res.headers()['content-type']}`);
  // Extended cuts open and link back
  for (const [btn, url] of [['#build .btn.solid', 'work/gcc-onboarding/'], ['#pursuit .btn.solid', 'work/pursuit/']]) {
    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.locator(btn).scrollIntoViewIfNeeded(); await page.click(btn);
    await page.waitForLoadState('networkidle');
    if (!page.url().endsWith(url)) fail(tag, `${btn} went to ${page.url()}`);
    await page.click('text=Back to the film');
    await page.waitForLoadState('networkidle');
    if (page.url() !== origin) fail(tag, `back to the film went to ${page.url()}`);
    await page.goBack(); await page.waitForLoadState('networkidle');
    if (!page.url().endsWith(url)) fail(tag, `browser back went to ${page.url()}`);
  }
  // HUD name goes home; Contact on a cut page reaches credits
  await page.goto(origin + 'work/pursuit/', { waitUntil: 'networkidle' });
  await page.click('.hud-skip'); await page.waitForLoadState('networkidle'); await wait(page, 600);
  if (!page.url().endsWith('#credits')) fail(tag, `Contact on a cut page went to ${page.url()}`);
  await page.goto(origin + 'work/pursuit/', { waitUntil: 'networkidle' });
  await page.click('.hud-name'); await page.waitForLoadState('networkidle');
  if (page.url() !== origin) fail(tag, `HUD name went to ${page.url()}`);
  // Deep link straight into a chapter
  await page.goto('about:blank'); await page.goto(origin + '#build', { waitUntil: 'networkidle' }); await wait(page, 800);
  const dl = await page.evaluate(() => Math.round(document.getElementById('build').getBoundingClientRect().top));
  if (Math.abs(dl) > 80) fail(tag, `deep link #build landed at ${dl}px`);
  // Resize mid-scroll keeps the page sane
  await page.setViewportSize({ width: 800, height: 600 }); await wait(page, 300);
  await layoutCheck(page, `${tag} resized`);
  // Tap targets on phone
  if (name === 'phone') {
    await page.goto(origin, { waitUntil: 'networkidle' });
    const small = await page.$$eval('a, button', (els) => els.filter((e) => {
      const b = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      return b.width > 0 && cs.visibility !== 'hidden' && !e.classList.contains('skip') && (b.height < 24 || b.width < 24);
    }).map((e) => `${e.textContent.trim().slice(0, 20)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
    small.forEach((s) => fail(tag, `tap target under 24px: ${s}`));
  }
  await ctx.close();
}

// ---------- Keyboard ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(origin, { waitUntil: 'networkidle' });
  await page.keyboard.press('Tab');
  if ((await page.evaluate(() => document.activeElement.className)) !== 'skip') fail('keyboard', 'first Tab is not the skip link');
  if (!(await page.locator('.skip').isVisible())) fail('keyboard', 'skip link not visible when focused');
  await page.keyboard.press('Enter'); await wait(page, 300);
  // Tab through the whole page: every focused element must be visible and not hidden under the HUD or scrubber
  let last = '';
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Tab'); await wait(page, 1000);
    const f = await page.evaluate(() => {
      const a = document.activeElement; if (!a || a === document.body) return null;
      const b = a.getBoundingClientRect();
      const hud = document.querySelector('.hud').getBoundingClientRect();
      const scrub = document.querySelector('.scrub')?.getBoundingClientRect();
      const inChrome = a.closest('.hud, .scrub');
      const outline = getComputedStyle(a).outlineStyle;
      return { id: a.textContent.trim().slice(0, 30) + '|' + a.getAttribute('href'), top: b.top, bottom: b.bottom, h: innerHeight,
        underHud: !inChrome && b.top < hud.bottom - 4, underScrub: !inChrome && scrub && b.bottom > scrub.top + 4, outline };
    });
    if (!f || f.id === last) break;
    last = f.id;
    if (f.bottom < 0 || f.top > f.h) fail('keyboard', `focused element off screen: ${f.id}`);
    if (f.underHud) fail('keyboard', `focused element hidden under the top bar: ${f.id}`);
    if (f.underScrub) fail('keyboard', `focused element hidden under the chapter bar: ${f.id}`);
    if (f.outline === 'none') fail('keyboard', `no focus outline: ${f.id}`);
  }
  await ctx.close();
}

// ---------- No JavaScript ----------
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  for (const p of pages.slice(0, 3)) {
    await page.goto(origin + p, { waitUntil: 'networkidle' });
    const hidden = await page.evaluate(() => [...document.querySelectorAll('.rv')].filter((e) => getComputedStyle(e).opacity < 0.99).length);
    if (hidden) fail('no-js', `/${p}: ${hidden} elements hidden without JavaScript`);
    const of = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (of > 0) fail('no-js', `/${p}: overflows ${of}px`);
  }
  if (await page.goto(origin).then(() => page.textContent('[data-v]')) !== '130K+') fail('no-js', 'sequence figure is not final');
  await ctx.close();
}

await browser.close();
console.log(fails ? `${fails} problem(s) on ${process.env.BROWSER ?? 'chromium'}` : `All e2e checks passed on ${process.env.BROWSER ?? 'chromium'}`);
process.exitCode = fails ? 1 : 0;
