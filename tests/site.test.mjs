// Static checks on the built site. Run `npm run build` first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
import path from 'node:path';

const dist = path.resolve('dist');
const base = process.env.BASE_PATH || '/adheeb-portfolio';
const prefix = base.endsWith('/') ? base : base + '/';

async function htmlFiles(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await htmlFiles(p)));
    else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}
const pages = await htmlFiles(dist);
const read = (f) => readFile(f, 'utf8');

test('expected pages exist', () => {
  const rel = pages.map((p) => path.relative(dist, p)).sort();
  for (const want of ['index.html', '404.html', 'work/gcc-onboarding/index.html', 'work/pursuit/index.html']) {
    assert.ok(rel.includes(want), `missing ${want}`);
  }
});

test('internal links and assets resolve', async () => {
  for (const file of pages) {
    const html = await read(file);
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    for (const [, href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https?:|mailto:|tel:|data:)/.test(href)) continue;
      if (href.startsWith('#')) { assert.ok(ids.has(href.slice(1)), `${file}: missing anchor ${href}`); continue; }
      assert.ok(href.startsWith(prefix), `${file}: link outside base path ${href}`);
      let target = path.join(dist, href.slice(prefix.length).split('#')[0]);
      if (target.endsWith(path.sep) || href.split('#')[0].endsWith('/')) target = path.join(target, 'index.html');
      await access(target).catch(() => assert.fail(`${file}: broken link ${href}`));
    }
  }
});

test('every page has title, description, Open Graph image and one h1', async () => {
  for (const file of pages) {
    const html = await read(file);
    assert.match(html, /<title>[^<]+<\/title>/);
    assert.match(html, /<meta name="description" content="[^"]{50,}"/);
    assert.match(html, /<meta property="og:image" content="https:\/\/[^"]+og\.jpg"/);
    assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, `${file}: needs exactly one h1`);
  }
});

test('images have alt text and dimensions', async () => {
  for (const file of pages) {
    for (const [tag] of (await read(file)).matchAll(/<img[^>]*>/g)) {
      assert.match(tag, /\salt="[^"]+"/, `${file}: ${tag}`);
      assert.match(tag, /\swidth="\d+"/, `${file}: ${tag}`);
      assert.match(tag, /\sheight="\d+"/, `${file}: ${tag}`);
    }
  }
});

test('contact details are current (Dubai number, no old Indian number)', async () => {
  const html = await read(path.join(dist, 'index.html'));
  assert.ok(html.includes('tel:+971508743256'));
  assert.ok(html.includes('https://wa.me/971508743256'));
  assert.ok(!/9400727023/.test(html), 'old phone number found');
});

test('no third-party scripts or trackers', async () => {
  for (const file of pages) {
    for (const [, src] of (await read(file)).matchAll(/<script[^>]*\ssrc="([^"]+)"/g)) {
      assert.ok(src.startsWith(prefix), `${file}: external script ${src}`);
    }
  }
});

test('no Hyper-V claim anywhere', async () => {
  for (const file of pages) assert.ok(!/hyper-?v/i.test(await read(file)), `${file}: mentions Hyper-V`);
});
