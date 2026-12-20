// Code portrait: Adheeb's face drawn with C#. Each character's brightness comes from a tone
// grid made offline from a photo (only the grid ships, never the photo). Hovering shows a
// round magnifier at the pointer with the real source, highlighted as in Visual Studio's dark
// theme. Plain 2D canvas.
import tones from '../data/portrait-tones.json';
import source from '../data/portrait-code.cs?raw';
import { tokenize, VS_DARK } from './csharp-highlight';

export type Portrait = { scan: () => void; destroy: () => void };

const WARM = '239,230,214';
const GOLD = '217,166,72';
const SCRAMBLE = '{}()<>=;:.,_+-*/&|!?#$%[]';
const LENS_GROW_MS = 140;

function decode(b64: string) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// The source lines, and the same source as one stream (indentation dropped, lines joined by a
// space) for the glyphs that draw the face.
function sourceOf(src: string) {
  const lines = src.replace(/\r/g, '').replace(/\n+$/, '').split('\n');
  const stream = lines.map((l) => l.trim()).filter(Boolean).join(' ');
  return { lines, stream };
}

export function mountPortrait(
  host: HTMLElement,
  opts: { still: boolean },
): Portrait | null {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  const base = document.createElement('canvas');
  const b = base.getContext('2d');
  if (!g || !b) return null;
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const { lines, stream } = sourceOf(source);
  const tokens = lines.map(tokenize);
  const longest = Math.max(...lines.map((l) => l.length));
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
  const MONO = '"JetBrains Mono Variable", ui-monospace, monospace';
  const font = () => `700 ${fs}px ${MONO}`;
  // Magnifier: radius, and the editor font inside it.
  let lr = 64, lfs = 12, lcw = 7.2, llh = 18;
  const lensFont = () => `400 ${lfs}px ${MONO}`;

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
    lr = Math.round(Math.min(100, Math.max(58, w * 0.18)));
    lfs = w < 340 ? 11 : 12;
    b.font = lensFont();
    lcw = b.measureText('M').width;
    llh = Math.round(lfs * 1.5);
    return true;
  };

  const ptr = { x: 0, y: 0, on: false };
  let scanAt = -1, lensAt = -1;
  const SCAN_MS = 1100;

  // The pointer is over the drawn grid, not the empty margin around it.
  const overGrid = () => ptr.on && ptr.x >= ox && ptr.x <= ox + cols * cw && ptr.y >= oy && ptr.y <= oy + rows * ch;

  // The magnifier treats the source as one editor page stretched over the portrait: top to
  // bottom runs through every line, left to right across the line width. So moving the pointer
  // scrolls the page smoothly under the lens.
  const drawLens = (now: number) => {
    const grow = opts.still || lensAt < 0 ? 1 : Math.min(1, (now - lensAt) / LENS_GROW_MS);
    const R = Math.max(1, lr * (1 - Math.pow(1 - grow, 3)));
    const ty = (ptr.y - oy) / (rows * ch), tx = (ptr.x - ox) / (cols * cw);
    const line = ty * (lines.length - 1);
    const col = 4 + tx * Math.max(0, longest - 12);
    const cur = Math.round(line);
    const x0 = ptr.x - col * lcw;
    const yOf = (i: number) => ptr.y + (i - line) * llh - llh / 2;

    g.save();
    g.shadowColor = 'rgba(0,0,0,0.55)';
    g.shadowBlur = 22;
    g.shadowOffsetY = 6;
    g.beginPath();
    g.arc(ptr.x, ptr.y, R, 0, Math.PI * 2);
    g.fillStyle = VS_DARK.background;
    g.fill();
    g.restore();

    g.save();
    g.beginPath();
    g.arc(ptr.x, ptr.y, R, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = VS_DARK.currentLine;
    g.fillRect(ptr.x - R, yOf(cur), R * 2, llh);
    g.font = lensFont();
    g.textBaseline = 'middle';
    const first = Math.max(0, Math.floor(line - R / llh) - 1);
    const last = Math.min(lines.length - 1, Math.ceil(line + R / llh) + 1);
    for (let i = first; i <= last; i++) {
      const y = yOf(i) + llh / 2;
      g.textAlign = 'right';
      g.fillStyle = i === cur ? '#c6c6c6' : VS_DARK.lineNumber;
      g.fillText(String(i + 1), x0 - lcw * 1.5, y);
      g.textAlign = 'left';
      let x = x0;
      for (const t of tokens[i]) {
        if (t.text.trim()) {
          g.fillStyle = t.color;
          g.fillText(t.text, x, y);
        }
        x += t.text.length * lcw;
      }
    }
    // Editor caret at the pointer.
    g.fillStyle = '#aeafad';
    g.fillRect(Math.round(ptr.x), yOf(cur) + 2, 1, llh - 4);
    g.restore();

    g.beginPath();
    g.arc(ptr.x, ptr.y, Math.max(0.5, R - 0.5), 0, Math.PI * 2);
    g.strokeStyle = `rgba(${GOLD},0.55)`;
    g.lineWidth = 1;
    g.stroke();

    host.dataset.lensLine = String(cur + 1);
    return grow < 1;
  };

  // Returns true while something is still animating.
  const draw = (now: number) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(base, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.font = font();
    g.textBaseline = 'top';
    let busy = false;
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
      busy = true;
    }
    const on = overGrid();
    if (on) {
      if (lensAt < 0) lensAt = now;
      // A soft gold halo on the characters just around the lens.
      const R = lr * 1.5;
      for (const q of cells) {
        const dx = ox + q.c * cw - ptr.x, dy = oy + q.r * ch - ptr.y;
        if (Math.abs(dx) > R || Math.abs(dy) > R || q.ch === ' ') continue;
        const f = 1 - Math.hypot(dx, dy) / R;
        if (f <= 0) continue;
        g.fillStyle = `rgba(${GOLD},${Math.min(1, (0.35 + q.a) * f * 1.4)})`;
        g.fillText(q.ch, ox + q.c * cw, oy + q.r * ch);
      }
      busy = drawLens(now) || busy;
    } else lensAt = -1;
    host.dataset.lens = on ? 'on' : 'off';
    return busy;
  };

  let raf = 0, visible = true;
  const frame = (now: number) => {
    raf = 0;
    if (scanAt >= 0 && now - scanAt > SCAN_MS) scanAt = -1;
    if (draw(now) && visible && !document.hidden) raf = requestAnimationFrame(frame);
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
    // On touch there is no hover: show the magnifier where the finger lands, briefly.
    if (e.pointerType === 'mouse') return;
    onMove(e);
    clearTimeout(touchTimer);
    touchTimer = window.setTimeout(onLeave, 2600);
  };
  // Reading the code is not motion, so the magnifier works with reduced motion too.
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
