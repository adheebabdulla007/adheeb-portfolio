// Adheeb's avatar: his portrait redrawn with C# code. Each character's brightness comes from
// the photo's light and shade at that spot. The photo is never shipped: only the brightness
// grid in ../data/portrait.json, made offline. A gold glow follows the pointer; a tap runs a
// scan down the portrait. Plain 2D canvas, no libraries. Draws only when something changes.
import data from '../data/portrait.json';

export type Avatar = { nod: (line: number) => void; destroy: () => void };

// Illustrative C#, in the style of the work described on the page.
const CODE = `public sealed class BranchSync(IErpGateway erp, ILogger<BranchSync> log) {
  public async Task<SyncResult> RunAsync(Branch branch, CancellationToken ct) {
    var vouchers = await erp.ReadVouchersAsync(branch.Id, ct);
    foreach (var v in vouchers.OrderBy(v => v.Date)) {
      var entry = Ledger.Map(v);
      if (!entry.IsBalanced) { log.LogWarning("Unbalanced {No}", v.No); continue; }
      await erp.PostAsync(entry, ct);
    }
    return SyncResult.From(vouchers);
  }
}
public record Tenant(Guid Id, string Name);
app.MapGet("/api/accounts/{id}", async (Guid id, AppDb db) =>
  await db.Accounts.FindAsync(id) is { } a ? Results.Ok(a) : Results.NotFound());
builder.Services.AddRateLimiter(o => o.AddFixedWindowLimiter("api", w => {
  w.PermitLimit = 60; w.Window = TimeSpan.FromMinutes(1); }));
var stock = items.GroupBy(i => i.Location).Select(g => new { g.Key, Weight = g.Sum(i => i.NetWeight) });
`.replace(/\s+/g, ' ');

const WARM = '239,230,214';
const GOLD = '217,166,72';
const SCRAMBLE = '{}()<>=;:.,_+-*/&|!?#$%[]';

function decode(b64: string) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function mountAvatar(host: HTMLElement, opts: { still: boolean }): Avatar | null {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  const base = document.createElement('canvas');
  const b = base.getContext('2d');
  if (!g || !b) return null;
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const vals = decode(data.d);
  const { cols, rows, cell } = data;
  // One code character per grid cell, read left to right like text.
  const cells: { c: number; r: number; ch: string; a: number }[] = [];
  {
    let k = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const ch = CODE[k++ % CODE.length];
      const v = vals[r * cols + c];
      if (!v) continue;
      const t = v / 255;
      cells.push({ c, r, ch, a: 0.04 + 0.96 * Math.pow(t, 1.6) });
    }
  }

  let w = 0, h = 0, dpr = 1, cw = 1, chh = 1, fs = 10, ox = 0, oy = 0;
  const font = () => `700 ${fs}px "JetBrains Mono Variable", ui-monospace, monospace`;

  const layout = () => {
    w = host.clientWidth; h = host.clientHeight;
    if (!w || !h) return false;
    dpr = Math.min(devicePixelRatio || 1, 2);
    for (const cv of [canvas, base]) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    // A mono character is 0.6em wide; rows are `cell` times as tall as a column is wide.
    fs = Math.min((w * 0.98) / (cols * 0.6), (h * 0.98) / (rows * 0.6 * cell));
    cw = fs * 0.6; chh = cw * cell;
    ox = (w - cols * cw) / 2; oy = h - rows * chh;
    // Pre-draw the portrait once; interactions paint on top of it.
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    b.clearRect(0, 0, w, h);
    // A faint tone under the text, so the face reads even where glyphs are thin.
    b.fillStyle = `rgb(${WARM})`;
    for (const q of cells) {
      b.globalAlpha = q.a * q.a * 0.32;
      b.fillRect(ox + q.c * cw, oy + q.r * chh, cw + 0.5, chh + 0.5);
    }
    b.font = font();
    b.textBaseline = 'top';
    const levels = 12;
    for (let lv = 1; lv <= levels; lv++) {
      b.globalAlpha = lv / levels;
      for (const q of cells) {
        if (Math.ceil(q.a * levels) !== lv) continue;
        b.fillText(q.ch, ox + q.c * cw, oy + q.r * chh);
      }
    }
    b.globalAlpha = 1;
    return true;
  };

  const ptr = { x: 0, y: 0, on: false };
  let scanAt = -1; // ms timestamp when a scan started
  const SCAN_MS = 1100;

  const draw = (now: number) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(base, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.font = font();
    g.textBaseline = 'top';
    // Gold glow under the pointer: nearby characters light up.
    if (ptr.on) {
      const R = Math.max(50, w * 0.16);
      const c0 = Math.floor((ptr.x - R - ox) / cw), c1 = Math.ceil((ptr.x + R - ox) / cw);
      const r0 = Math.floor((ptr.y - R - oy) / chh), r1 = Math.ceil((ptr.y + R - oy) / chh);
      for (const q of cells) {
        if (q.c < c0 || q.c > c1 || q.r < r0 || q.r > r1) continue;
        const dx = ox + q.c * cw - ptr.x, dy = oy + q.r * chh - ptr.y;
        const f = 1 - Math.sqrt(dx * dx + dy * dy) / R;
        if (f <= 0) continue;
        g.fillStyle = `rgba(${GOLD},${Math.min(1, (0.35 + q.a) * f * 1.4)})`;
        g.fillText(q.ch, ox + q.c * cw, oy + q.r * chh);
      }
    }
    // Scan after a tap: a band moves down, re-typing the characters it passes.
    if (scanAt >= 0) {
      const p = (now - scanAt) / SCAN_MS;
      const bandY = oy - 20 + p * (rows * chh + 40), band = Math.max(24, h * 0.08);
      for (const q of cells) {
        const y = oy + q.r * chh, d = bandY - y;
        if (d < 0 || d > band) continue;
        const f = 1 - d / band;
        const ch = f > 0.7 ? SCRAMBLE[(q.c * 7 + q.r * 3 + Math.floor(now / 60)) % SCRAMBLE.length] : q.ch;
        g.fillStyle = `rgba(${GOLD},${Math.min(1, 0.25 + q.a + f * 0.6)})`;
        g.fillText(ch, ox + q.c * cw, y);
      }
    }
  };

  let raf = 0, visible = true;
  const frame = (now: number) => {
    raf = 0;
    if (scanAt >= 0 && now - scanAt > SCAN_MS) scanAt = -1;
    draw(now);
    if (scanAt >= 0 && visible && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const paint = () => { if (!raf) raf = requestAnimationFrame(frame); };

  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.on = true;
    paint();
  };
  const onLeave = () => { ptr.on = false; paint(); };
  const onUp = (e: PointerEvent) => { if (e.pointerType !== 'mouse') onLeave(); };
  const area = host.parentElement ?? host;
  if (!opts.still) {
    area.addEventListener('pointermove', onMove, { passive: true });
    area.addEventListener('pointerleave', onLeave);
    area.addEventListener('pointercancel', onLeave);
    area.addEventListener('pointerup', onUp);
  }

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) paint(); });
  io.observe(host);
  const ro = new ResizeObserver(() => { if (layout()) paint(); });
  ro.observe(host);
  const onVis = () => { if (!document.hidden) paint(); };
  document.addEventListener('visibilitychange', onVis);
  // Draw with the mono font once it is ready (it is already used on the page).
  const ready = document.fonts?.load(`600 12px "JetBrains Mono Variable"`) ?? Promise.resolve();
  ready.catch(() => {}).finally(() => { if (layout()) paint(); });
  if (layout()) paint();

  return {
    nod() {
      if (opts.still || !w) return;
      scanAt = performance.now();
      paint();
    },
    destroy() {
      cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect();
      area.removeEventListener('pointermove', onMove);
      area.removeEventListener('pointerleave', onLeave);
      area.removeEventListener('pointercancel', onLeave);
      area.removeEventListener('pointerup', onUp);
      document.removeEventListener('visibilitychange', onVis);
      canvas.remove();
    },
  };
}
