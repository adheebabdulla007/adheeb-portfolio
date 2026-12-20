// Code portrait: Adheeb's face drawn with C#. Each character's brightness comes from a tone
// grid made offline from a photo (only the grid ships, never the photo). Hovering opens a
// small editor view with the real, highlighted source under the pointer. Plain 2D canvas.
import tones from '../data/portrait-tones.json';
import source from '../data/portrait-code.cs?raw';
import { highlight } from './csharp-highlight';

export type Portrait = { scan: () => void; destroy: () => void };

const WARM = '239,230,214';
const GOLD = '217,166,72';
const SCRAMBLE = '{}()<>=;:.,_+-*/&|!?#$%[]';
const LENS_LINES = 9;

function decode(b64: string) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// The source as one stream (indentation dropped, lines joined by a space), plus the source
// line each stream character came from, so a cell can be traced back to its line.
function streamOf(src: string) {
  const lines = src.replace(/\r/g, '').split('\n');
  let stream = '';
  const lineAt: number[] = [];
  lines.forEach((raw, i) => {
    const t = raw.trim();
    if (!t) return;
    const s = (stream ? ' ' : '') + t;
    stream += s;
    for (let k = 0; k < s.length; k++) lineAt.push(i);
  });
  return { lines, stream, lineAt };
}

export function mountPortrait(
  host: HTMLElement,
  lens: HTMLElement | null,
  opts: { still: boolean },
): Portrait | null {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  const base = document.createElement('canvas');
  const b = base.getContext('2d');
  if (!g || !b) return null;
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const { lines, stream, lineAt } = streamOf(source);
  const vals = decode(tones.d);
  const { cols, rows, cell } = tones;
  type Cell = { c: number; r: number; k: number; ch: string; a: number };
  const cells: Cell[] = [];
  for (let r = 0, k = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++, k++) {
      const v = vals[r * cols + c];
      if (!v) continue;
      const t = v / 255;
      cells.push({ c, r, k: k % stream.length, ch: stream[k % stream.length], a: 0.04 + 0.96 * Math.pow(t, 1.5) });
    }
  }

  let w = 0, h = 0, dpr = 1, cw = 1, ch = 1, fs = 10, ox = 0, oy = 0;
  const font = () => `700 ${fs}px "JetBrains Mono Variable", ui-monospace, monospace`;

  const layout = () => {
    w = host.clientWidth; h = host.clientHeight;
    if (!w || !h) return false;
    dpr = Math.min(devicePixelRatio || 1, 2);
    for (const cv of [canvas, base]) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    // A mono character is 0.6em wide; a row is `cell` times as tall as a column is wide.
    fs = Math.min((w * 0.98) / (cols * 0.6), (h * 0.99) / (rows * 0.6 * cell));
    cw = fs * 0.6; ch = cw * cell;
    ox = (w - cols * cw) / 2; oy = h - rows * ch;
    // Tone first, so the face reads at any size; code on top.
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    b.clearRect(0, 0, w, h);
    b.fillStyle = `rgb(${WARM})`;
    for (const q of cells) {
      b.globalAlpha = q.a * q.a * 0.42;
      b.fillRect(ox + q.c * cw, oy + q.r * ch, cw + 0.4, ch + 0.4);
    }
    b.font = font();
    b.textBaseline = 'top';
    const levels = 12;
    for (let lv = 1; lv <= levels; lv++) {
      b.globalAlpha = lv / levels;
      for (const q of cells) if (q.ch !== ' ' && Math.ceil(q.a * levels) === lv) b.fillText(q.ch, ox + q.c * cw, oy + q.r * ch);
    }
    b.globalAlpha = 1;
    return true;
  };

  const ptr = { x: 0, y: 0, on: false };
  let scanAt = -1;
  const SCAN_MS = 1100;

  const draw = (now: number) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(base, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.font = font();
    g.textBaseline = 'top';
    if (ptr.on) {
      // Gold glow on the characters under the pointer.
      const R = Math.max(36, w * 0.12);
      for (const q of cells) {
        const dx = ox + q.c * cw - ptr.x, dy = oy + q.r * ch - ptr.y;
        if (Math.abs(dx) > R || Math.abs(dy) > R) continue;
        const f = 1 - Math.hypot(dx, dy) / R;
        if (f <= 0 || q.ch === ' ') continue;
        g.fillStyle = `rgba(${GOLD},${Math.min(1, (0.35 + q.a) * f * 1.4)})`;
        g.fillText(q.ch, ox + q.c * cw, oy + q.r * ch);
      }
    }
    if (scanAt >= 0) {
      // Scan after a tap: a band moves down, re-typing the characters it passes.
      const p = (now - scanAt) / SCAN_MS;
      const bandY = oy - 20 + p * (rows * ch + 40), band = Math.max(24, h * 0.08);
      for (const q of cells) {
        const y = oy + q.r * ch, d = bandY - y;
        if (d < 0 || d > band || q.ch === ' ') continue;
        const f = 1 - d / band;
        const glyph = f > 0.7 ? SCRAMBLE[(q.c * 7 + q.r * 3 + Math.floor(now / 60)) % SCRAMBLE.length] : q.ch;
        g.fillStyle = `rgba(${GOLD},${Math.min(1, 0.25 + q.a + f * 0.6)})`;
        g.fillText(glyph, ox + q.c * cw, y);
      }
    }
  };

  // Editor view: the real source lines around the character under the pointer.
  const pre = lens?.querySelector('pre');
  let shownLine = -1;
  const showLens = () => {
    if (!lens || !pre) return;
    const c = Math.floor((ptr.x - ox) / cw), r = Math.floor((ptr.y - oy) / ch);
    const inside = ptr.on && c >= 0 && c < cols && r >= 0 && r < rows && vals[r * cols + c] > 0;
    if (!inside) { lens.classList.remove('on'); return; }
    const line = lineAt[(r * cols + c) % stream.length];
    if (line !== shownLine) {
      shownLine = line;
      const start = Math.max(0, Math.min(lines.length - LENS_LINES, line - Math.floor(LENS_LINES / 2)));
      pre.innerHTML = lines.slice(start, start + LENS_LINES)
        .map((text, i) => `<span class="ln${start + i === line ? ' cur' : ''}"><i>${start + i + 1}</i>${highlight(text) || ' '}</span>`)
        .join('');
    }
    // Sit beside the pointer, inside the stage.
    const lw = lens.offsetWidth, lh = lens.offsetHeight;
    const right = ptr.x + 18 + lw <= w;
    const x = right ? ptr.x + 18 : Math.max(0, ptr.x - 18 - lw);
    const y = Math.max(0, Math.min(h - lh, ptr.y - lh / 2));
    lens.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    lens.classList.add('on');
  };

  let raf = 0, visible = true;
  const frame = (now: number) => {
    raf = 0;
    if (scanAt >= 0 && now - scanAt > SCAN_MS) scanAt = -1;
    draw(now);
    showLens();
    if (scanAt >= 0 && visible && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const paint = () => { if (!raf) raf = requestAnimationFrame(frame); };

  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.on = true;
    paint();
  };
  const onLeave = () => { ptr.on = false; paint(); };
  let touchTimer = 0;
  const onDown = (e: PointerEvent) => {
    // On touch there is no hover: show the editor view where the finger lands, briefly.
    if (e.pointerType === 'mouse') return;
    onMove(e);
    clearTimeout(touchTimer);
    touchTimer = window.setTimeout(onLeave, 2600);
  };
  // Reading the code is not motion, so the editor view works with reduced motion too.
  const area = host.parentElement ?? host;
  area.addEventListener('pointermove', onMove, { passive: true });
  area.addEventListener('pointerdown', onDown, { passive: true });
  area.addEventListener('pointerleave', onLeave);
  area.addEventListener('pointercancel', onLeave);

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) paint(); });
  io.observe(host);
  const ro = new ResizeObserver(() => { if (layout()) paint(); });
  ro.observe(host);
  const onVis = () => { if (!document.hidden) paint(); };
  document.addEventListener('visibilitychange', onVis);
  // Redraw once the mono font is ready (the page already uses it).
  document.fonts?.load('700 12px "JetBrains Mono Variable"').catch(() => {}).finally(() => { if (layout()) paint(); });
  if (layout()) paint();

  return {
    scan() {
      if (opts.still || !w) return;
      scanAt = performance.now();
      paint();
    },
    destroy() {
      cancelAnimationFrame(raf);
      clearTimeout(touchTimer);
      io.disconnect(); ro.disconnect();
      area.removeEventListener('pointermove', onMove);
      area.removeEventListener('pointerdown', onDown);
      area.removeEventListener('pointerleave', onLeave);
      area.removeEventListener('pointercancel', onLeave);
      document.removeEventListener('visibilitychange', onVis);
      canvas.remove();
    },
  };
}
