// A small 3D robot that stands in for Adheeb: a software-engineer robot, not a human likeness.
// Built from a few smooth shapes (no model download). The face is a screen drawn on a canvas:
// two eyes that follow the pointer and a terminal prompt. Loaded lazily; renders only while visible.
import {
  AmbientLight, CanvasTexture, Color, CylinderGeometry, DirectionalLight, Group, HemisphereLight,
  LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene,
  SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type Avatar = { nod: () => void; destroy: () => void };

const C = {
  shell: 0xe8e1d5, // warm white, matches the site's light tone
  shellShade: 0xcfc6b6,
  plate: 0x2a2520, // dark graphite: top plate, ears, neck
  glass: 0x0f0d0b,
  gold: 0xd9a648, // the site's accent, used sparingly
};

function mat(color: number, rough = 0.55, metal = 0.05) {
  return new MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

// The face screen: drawn in 2D, uploaded as a texture only when it changes.
function makeScreen() {
  const W = 512, H = 320;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  const rr = (x: number, y: number, w: number, h: number, r: number) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  };
  const draw = (lookX: number, lookY: number, open: number, cursor: boolean, happy: boolean) => {
    g.clearRect(0, 0, W, H);
    rr(0, 0, W, H, 70);
    g.fillStyle = '#100e0c';
    g.fill();
    // faint scanlines
    g.fillStyle = 'rgba(217,166,72,0.045)';
    for (let y = 10; y < H; y += 8) g.fillRect(30, y, W - 60, 2);
    // eyes
    const ex = lookX * 34, ey = lookY * 18;
    g.fillStyle = '#f2d9a6';
    g.shadowColor = 'rgba(217,166,72,0.8)';
    g.shadowBlur = 22;
    for (const cx of [W / 2 - 100, W / 2 + 100]) {
      const x = cx + ex, y = 128 + ey;
      if (happy) {
        g.lineWidth = 16; g.lineCap = 'round'; g.strokeStyle = '#f2d9a6';
        g.beginPath(); g.arc(x, y + 18, 34, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
      } else {
        const h = Math.max(8, 86 * open);
        rr(x - 26, y - h / 2, 52, h, 26);
        g.fill();
      }
    }
    g.shadowBlur = 0;
    // terminal prompt where a mouth would be
    g.font = '600 68px "JetBrains Mono Variable", ui-monospace, monospace';
    g.fillStyle = '#d9a648';
    g.textAlign = 'center';
    g.fillText(cursor ? '>_' : '> ', W / 2 + ex * 0.4, 272 + ey * 0.3);
    tex.needsUpdate = true;
  };
  return { tex, draw };
}

function build(screen: ReturnType<typeof makeScreen>) {
  const root = new Group();

  // Shoulders: a smooth lathe shell, flattened front to back.
  const torso = new Mesh(
    new LatheGeometry(
      [[0, -2.3], [1.22, -2.3], [1.28, -1.7], [1.27, -1.35], [1.21, -1.05], [1.08, -0.82], [0.86, -0.66], [0.58, -0.57], [0.3, -0.53], [0, -0.52]].map(([x, y]) => new Vector2(x, y)),
      48,
    ),
    mat(C.shell, 0.6),
  );
  torso.scale.set(1, 1, 0.6);
  root.add(torso);

  // Chest badge: a small "</>" plate.
  const badgeCv = document.createElement('canvas');
  badgeCv.width = 256; badgeCv.height = 128;
  const bg = badgeCv.getContext('2d')!;
  bg.fillStyle = '#2a2520'; bg.beginPath(); bg.roundRect(0, 0, 256, 128, 40); bg.fill();
  bg.font = '700 64px "JetBrains Mono Variable", ui-monospace, monospace';
  bg.fillStyle = '#d9a648'; bg.textAlign = 'center'; bg.textBaseline = 'middle';
  bg.fillText('</>', 128, 68);
  const badgeTex = new CanvasTexture(badgeCv);
  badgeTex.colorSpace = SRGBColorSpace;
  const badge = new Mesh(new PlaneGeometry(0.46, 0.23), new MeshBasicMaterial({ map: badgeTex, transparent: true }));
  badge.position.set(0.44, -0.98, 0.68);
  badge.rotation.set(-0.12, 0.32, 0);
  root.add(badge);

  // Neck: graphite column with two rings.
  const neck = new Mesh(new CylinderGeometry(0.24, 0.28, 0.5, 32), mat(C.plate, 0.5, 0.2));
  neck.position.y = -0.28;
  root.add(neck);
  for (const y of [-0.38, -0.2]) {
    const ring = new Mesh(new TorusGeometry(0.27, 0.03, 12, 40), mat(C.shellShade, 0.5));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    root.add(ring);
  }

  // Head pivots at the top of the neck.
  const head = new Group();
  root.add(head);

  const skull = new Mesh(new RoundedBoxGeometry(1.7, 1.36, 1.36, 6, 0.42), mat(C.shell, 0.5));
  skull.position.y = 0.66;
  head.add(skull);

  // Graphite top plate: a small nod to hair, nothing more.
  const top = new Mesh(new RoundedBoxGeometry(1.74, 0.52, 1.3, 6, 0.24), mat(C.plate, 0.6, 0.15));
  top.position.set(0, 1.16, -0.06);
  head.add(top);

  // Visor: dark glass frame with the screen face on it.
  const frame = new Mesh(new RoundedBoxGeometry(1.44, 0.94, 0.2, 5, 0.09), mat(C.glass, 0.25, 0.4));
  frame.position.set(0, 0.64, 0.6);
  head.add(frame);
  const face = new Mesh(new PlaneGeometry(1.34, 0.84), new MeshBasicMaterial({ map: screen.tex, transparent: true }));
  face.position.set(0, 0.64, 0.705);
  head.add(face);

  // Headset: ear pods with gold rings and a mic boom.
  for (const s of [-1, 1]) {
    const pod = new Mesh(new CylinderGeometry(0.3, 0.3, 0.2, 40), mat(C.plate, 0.45, 0.2));
    pod.rotation.z = Math.PI / 2;
    pod.position.set(0.9 * s, 0.62, 0);
    head.add(pod);
    const ring = new Mesh(new TorusGeometry(0.2, 0.022, 10, 40), mat(C.gold, 0.35, 0.6));
    ring.rotation.y = Math.PI / 2;
    ring.position.set(1.005 * s, 0.62, 0);
    head.add(ring);
  }
  const band = new Mesh(new TorusGeometry(0.94, 0.05, 12, 60, Math.PI), mat(C.plate, 0.45, 0.2));
  band.position.set(0, 0.66, -0.02);
  band.scale.set(1, 0.95, 1);
  head.add(band);
  const boom = new Mesh(new CylinderGeometry(0.03, 0.03, 0.66, 12), mat(C.plate, 0.45, 0.2));
  boom.rotation.set(Math.PI / 2, 0, 0.18);
  boom.rotation.order = 'YXZ';
  boom.rotation.y = -0.55;
  boom.position.set(0.82, 0.38, 0.32);
  head.add(boom);
  const mic = new Mesh(new SphereGeometry(0.06, 16, 12), mat(C.gold, 0.35, 0.6));
  mic.position.set(0.63, 0.34, 0.6);
  head.add(mic);

  return { root, head, torso };
}

export function mountAvatar(host: HTMLElement, opts: { still: boolean }): Avatar | null {
  // Check for WebGL 2 first, so devices without it keep the poster quietly
  // instead of three.js logging context errors.
  const attrs: WebGLContextAttributes = { antialias: true, alpha: true, powerPreference: 'low-power' };
  const surface = document.createElement('canvas');
  let context: WebGL2RenderingContext | null = null;
  try {
    context = surface.getContext('webgl2', attrs);
  } catch {
    context = null;
  }
  if (!context) return null;
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ ...attrs, canvas: surface, context });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setClearColor(new Color(0x000000), 0);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0.5, 9.4);
  camera.lookAt(0, 0.05, 0);

  scene.add(new HemisphereLight(0xfff6e8, 0x2a221a, 1.1));
  scene.add(new AmbientLight(0xffffff, 0.2));
  const key = new DirectionalLight(0xfff3e0, 2.0);
  key.position.set(2.5, 3, 4);
  scene.add(key);
  const fill = new DirectionalLight(0xfff3e0, 0.5);
  fill.position.set(-3, 0.5, 3);
  scene.add(fill);
  const rim = new DirectionalLight(0xd9a648, 1.6); // the site's gold, as a rim light only
  rim.position.set(-3.5, 2.5, -3);
  scene.add(rim);

  const screen = makeScreen();
  const { root, head, torso } = build(screen);
  root.position.y = 0.15;
  scene.add(root);

  // Pointer: head and eyes turn toward it.
  const target = { x: 0, y: 0 };
  const now = { x: 0, y: 0 };
  const onPointer = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height * 0.35;
    target.x = Math.max(-1, Math.min(1, (e.clientX - cx) / (innerWidth / 2)));
    target.y = Math.max(-1, Math.min(1, (e.clientY - cy) / (innerHeight / 2)));
    wake();
  };
  if (!opts.still) addEventListener('pointermove', onPointer, { passive: true });

  let nodT = -1;
  let blinkAt = 1.5;
  let visible = true;
  let running = false;
  let raf = 0;
  let last = performance.now();
  let t = 0;
  let idleSince = performance.now();
  let face = '';

  const paint = (open: number, happy: boolean) => {
    const cursor = Math.floor(t * 1.8) % 2 === 0;
    const key = `${now.x.toFixed(2)}|${now.y.toFixed(2)}|${open.toFixed(1)}|${cursor}|${happy}`;
    if (key === face) return;
    face = key;
    screen.draw(now.x, now.y, open, cursor, happy);
  };

  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the whole bust in frame on narrow or wide stages.
    camera.position.z = 9.4 * Math.max(1, 0.92 / camera.aspect);
    camera.updateProjectionMatrix();
    draw();
  };

  const draw = () => renderer.render(scene, camera);

  const step = (time: number) => {
    const dt = Math.min(0.05, (time - last) / 1000);
    last = time;
    t += dt;
    now.x += (target.x - now.x) * Math.min(1, dt * 5);
    now.y += (target.y - now.y) * Math.min(1, dt * 5);
    let nod = 0;
    const happy = nodT >= 0;
    if (nodT >= 0) {
      nodT += dt;
      nod = Math.sin(nodT * 9) * 0.12 * Math.max(0, 1 - nodT / 1.1);
      if (nodT > 1.1) nodT = -1;
    }
    head.rotation.y = now.x * 0.45;
    head.rotation.x = now.y * 0.22 + nod;
    root.rotation.y = now.x * 0.15;
    torso.scale.y = 1 + Math.sin(t * 1.6) * 0.006;
    head.position.y = Math.sin(t * 1.6) * 0.01;
    // Blink
    blinkAt -= dt;
    const open = blinkAt < 0 && blinkAt > -0.14 ? 0.1 : 1;
    if (blinkAt < -0.14) blinkAt = 2.5 + Math.random() * 3;
    paint(open, happy);
    draw();
    // Settle to sleep after a few quiet seconds to save battery; pointer or tap wakes it.
    const settled = Math.abs(target.x - now.x) < 0.002 && Math.abs(target.y - now.y) < 0.002 && nodT < 0;
    if (!settled) idleSince = time;
    if (visible && !document.hidden && time - idleSince < 6000) raf = requestAnimationFrame(step);
    else { running = false; t = 0; face = ''; paint(1, false); draw(); }
  };

  function wake() {
    if (opts.still) { draw(); return; }
    if (running || !visible || document.hidden) return;
    running = true;
    last = performance.now();
    idleSince = last;
    raf = requestAnimationFrame(step);
  }

  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); });
  io.observe(host);
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const onVis = () => { if (!document.hidden) wake(); };
  document.addEventListener('visibilitychange', onVis);
  paint(1, false);
  // Redraw the face once the mono font is ready, so the prompt uses it.
  document.fonts?.ready.then(() => { face = ''; paint(1, false); draw(); });
  resize();
  wake();

  return {
    nod() {
      if (opts.still) { screen.draw(0, 0, 1, true, true); draw(); setTimeout(() => { screen.draw(0, 0, 1, true, false); draw(); }, 900); return; }
      nodT = 0; wake();
    },
    destroy() {
      cancelAnimationFrame(raf);
      io.disconnect(); ro.disconnect();
      removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', onVis);
      renderer.dispose();
      canvas.remove();
    },
  };
}
