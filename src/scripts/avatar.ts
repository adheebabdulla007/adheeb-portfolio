// Adheeb's avatar: a classical bust (blank eyes, curled hair, short beard) drawn as a network
// of dots joined by thin lines. Shapes are sculpted from a few spheres and lathes, sampled into
// points, and linked to their nearest neighbours. No model download. Loaded lazily; renders
// only while visible and sleeps when nothing moves.
import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, LatheGeometry,
  LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, PerspectiveCamera, Points, Scene,
  ShaderMaterial, SphereGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';

// The bust rests in a three-quarter view, like a classical portrait, so the profile reads.
const TURN = -0.55;

export type Avatar = { nod: () => void; destroy: () => void };

const DOT = new Color(0xefe6d6); // warm white
const ACCENT = new Color(0xd6b273); // muted gold, for hair and beard

const g2 = (d: number, s: number) => Math.exp(-(d * d) / (2 * s * s));

// Seeded random, so the bust looks the same on every visit.
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

function sculpt<T extends BufferGeometry>(geo: T, f: (v: Vector3) => void): T {
  const pos = geo.attributes.position;
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    f(v);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Head on a unit sphere: y up, z toward the viewer. Classical planes: a straight brow-to-nose
// line, smooth blank eyes (no pupils), firm jaw and chin.
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function headShape(v: Vector3) {
  const { x, y, z } = v;
  // Base proportions, with the lower face narrowing to the jaw and chin.
  const jaw = y < 0 ? 1 - 0.36 * Math.pow(-y, 1.5) : 1 - 0.06 * y * y;
  let sz = 0.86;
  if (z < 0 && y > -0.3) sz *= 1.06; // fuller back of the skull
  if (z > 0) sz *= 0.92 + 0.08 * (1 - Math.abs(x)); // flatter face plane
  v.set(x * 0.74 * jaw, y, z * sz);
  const w = smooth(0.35, 0.92, z); // only the front of the head gets features
  const ax = Math.abs(v.x);
  let d = 0;
  d += 0.05 * g2(v.y - 0.14, 0.05) * smooth(0.46, 0.2, ax); // brow ridge
  d -= 0.1 * g2(ax - 0.24, 0.1) * g2(v.y - 0.02, 0.075); // eye sockets
  d += 0.035 * g2(ax - 0.24, 0.065) * g2(v.y - 0.02, 0.04); // blank eyeballs
  const nt = smooth(0.12, -0.3, v.y); // 0 at the brow, 1 at the tip
  d += (0.04 + 0.2 * nt) * g2(v.x, 0.06 + 0.04 * nt) * smooth(-0.42, -0.3, v.y) * smooth(0.22, 0.1, v.y); // nose
  d += 0.03 * g2(ax - 0.4, 0.1) * g2(v.y + 0.1, 0.08); // cheekbones
  d += 0.035 * g2(v.x, 0.14) * g2(v.y + 0.5, 0.04); // lips
  d -= 0.02 * g2(v.x, 0.12) * g2(v.y + 0.62, 0.03); // under the lip
  d += 0.07 * g2(v.x, 0.16) * g2(v.y + 0.78, 0.08); // chin
  v.z += d * w;
}

type Part = { geo: BufferGeometry; count: number; color: Color; head: boolean; curl?: number };

function parts(): Part[] {
  const head = (r: number, ...args: ConstructorParameters<typeof SphereGeometry>) =>
    sculpt(new SphereGeometry(...args), (v) => { v.divideScalar(0.8); headShape(v); v.multiplyScalar(0.8 * r); });

  const skull = head(1, 0.8, 96, 72);
  // Hair: a shell over the top and back, tilted so the hairline sits back at the front.
  const hair = head(1.07, 0.8, 96, 48, 0, Math.PI * 2, 0, Math.PI * 0.42).rotateX(-0.3);
  // Beard: along the jaw and chin.
  const beard = head(1.05, 0.8, 96, 40, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.64, Math.PI * 0.3);
  for (const g of [skull, hair, beard]) g.translate(0, 0.46, 0.02);

  const ears = [-1, 1].map((s) => new SphereGeometry(0.13, 16, 12).scale(0.45, 1, 0.75).translate(0.58 * s, 0.44, -0.04));
  const neck = new CylinderGeometry(0.26, 0.34, 0.9, 40, 1, true).translate(0, -0.36, 0);
  // Shoulders and chest, cut like a classical bust.
  const torso = new LatheGeometry(
    [[0.56, -1.78], [0.74, -1.7], [0.94, -1.5], [1.1, -1.28], [1.2, -1.08], [1.22, -0.96], [1.14, -0.84], [0.9, -0.72], [0.6, -0.62], [0.36, -0.57], [0, -0.56]]
      .map(([x, y]) => new Vector2(x, y)),
    64,
  ).scale(1, 1, 0.5);

  return [
    { geo: skull, count: 5200, color: DOT, head: true },
    { geo: hair, count: 2200, color: ACCENT, head: true, curl: 0.05 },
    { geo: beard, count: 1000, color: ACCENT, head: true, curl: 0.03 },
    ...ears.map((geo) => ({ geo, count: 60, color: DOT, head: true })),
    { geo: neck, count: 320, color: DOT, head: false },
    { geo: torso, count: 1700, color: DOT, head: false },
  ];
}

type Cloud = { dots: BufferGeometry; lines: BufferGeometry; solids: BufferGeometry[] };

// Sample dots on each part and join them to their two nearest neighbours.
function cloud(list: Part[], rand: () => number): Cloud {
  const pos: number[] = [];
  const col: number[] = [];
  const seed: number[] = [];
  const p = new Vector3(), n = new Vector3();
  const light = new Vector3(-0.35, 0.5, 0.8).normalize();
  for (const part of list) {
    const sampler = new MeshSurfaceSampler(new Mesh(part.geo)).setRandomGenerator(rand).build();
    const total = part.count;
    for (let i = 0; i < total; i++) {
      sampler.sample(p, n);
      // Keep dots on thin horizontal bands, like a scan: the bands bend around the
      // brow, nose and chin, which is what makes the face readable.
      const band = ((p.y + 10) / 0.045) % 1;
      if (band > 0.3) { i--; continue; }
      if (part.curl) {
        // Small regular offsets along the surface normal read as curls.
        const a = p.x * 38 + p.y * 31 + p.z * 17;
        p.addScaledVector(n, part.curl * (0.5 + 0.5 * Math.sin(a)));
      }
      pos.push(p.x, p.y, p.z);
      // Shade each dot by how much it faces the light, with a soft rim on the edges.
      const shade = 0.32 + 0.9 * Math.pow(Math.max(0, n.dot(light)), 1.5) + 0.25 * (1 - Math.abs(n.z));
      const k = Math.min(1, shade);
      col.push(part.color.r * k, part.color.g * k, part.color.b * k);
      seed.push(rand());
    }
  }

  const count = pos.length / 3;
  const dots = new BufferGeometry();
  dots.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  dots.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  dots.setAttribute('seed', new BufferAttribute(new Float32Array(seed), 1));

  // A spatial grid keeps the neighbour search fast.
  const cell = 0.12;
  const grid = new Map<string, number[]>();
  for (let i = 0; i < count; i++) {
    const k = `${Math.floor(pos[i * 3] / cell)},${Math.floor(pos[i * 3 + 1] / cell)},${Math.floor(pos[i * 3 + 2] / cell)}`;
    let list2 = grid.get(k);
    if (!list2) grid.set(k, (list2 = []));
    list2.push(i);
  }
  const seg: number[] = [];
  const segCol: number[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < count; i += 2) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
    const best: [number, number][] = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      for (const j of grid.get(`${cx + a},${cy + b},${cz + c}`) ?? []) {
        if (j === i) continue;
        const d = (pos[j * 3] - x) ** 2 + (pos[j * 3 + 1] - y) ** 2 + (pos[j * 3 + 2] - z) ** 2;
        if (d < cell * cell) best.push([d, j]);
      }
    }
    best.sort((u, v) => u[0] - v[0]);
    for (const [, j] of best.slice(0, 2)) {
      const id = i < j ? i * count + j : j * count + i;
      if (seen.has(id)) continue;
      seen.add(id);
      seg.push(x, y, z, pos[j * 3], pos[j * 3 + 1], pos[j * 3 + 2]);
      segCol.push(col[i * 3], col[i * 3 + 1], col[i * 3 + 2], col[j * 3], col[j * 3 + 1], col[j * 3 + 2]);
    }
  }
  const lines = new BufferGeometry();
  lines.setAttribute('position', new BufferAttribute(new Float32Array(seg), 3));
  lines.setAttribute('color', new BufferAttribute(new Float32Array(segCol), 3));
  return { dots, lines, solids: list.map((q) => q.geo) };
}

const dotMaterial = (pixelRatio: number) => new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { uTime: { value: 0 }, uPulse: { value: -10 }, uScale: { value: pixelRatio } },
  vertexShader: /* glsl */ `
    attribute float seed;
    attribute vec3 color;
    uniform float uTime, uPulse, uScale;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      vec4 world = modelMatrix * vec4(position, 1.0);
      vec4 mv = viewMatrix * world;
      // After a tap, a band of light runs up the bust.
      float k = (world.y + 2.0) - (uTime - uPulse) * 4.0;
      float wave = exp(-k * k * 6.0);
      float twinkle = 0.75 + 0.25 * sin(uTime * 1.5 + seed * 40.0);
      vColor = color + vec3(0.25) * wave;
      vAlpha = min(1.0, twinkle * 0.9 + wave);
      gl_PointSize = (2.4 + 2.5 * wave + seed * 1.2) * uScale * (8.6 / -mv.z);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      gl_FragColor = vec4(vColor, vAlpha * smoothstep(0.5, 0.15, d));
    }`,
});

export function mountAvatar(host: HTMLElement, opts: { still: boolean }): Avatar | null {
  // Check for WebGL 2 first, so devices without it keep the still image quietly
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
  const dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(new Color(0x000000), 0);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0.2, 9.4);
  camera.lookAt(0, -0.5, 0);

  const root = new Group();
  const head = new Group();
  const body = new Group();
  head.position.y = -0.3; // pivot at the neck
  root.add(body, head);
  root.position.y = 0.05;
  scene.add(root);

  const rand = rng(7);
  const all = parts();
  const dm = dotMaterial(dpr);
  const lm = new LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false });
  // Invisible solids write depth only, so dots on the far side stay hidden.
  const hide = new MeshBasicMaterial({ colorWrite: false });
  for (const [group, isHead] of [[head, true], [body, false]] as const) {
    const c = cloud(all.filter((q) => q.head === isHead), rand);
    const items = [new Points(c.dots, dm), new LineSegments(c.lines, lm)];
    for (const g of c.solids) {
      const m = new Mesh(g, hide);
      m.scale.setScalar(0.985);
      m.renderOrder = -1;
      items.push(m as never);
    }
    for (const o of items) {
      if (isHead) o.position.y = 0.3; // undo the pivot offset
      group.add(o);
    }
  }

  // Pointer: head and shoulders turn toward it.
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
  let visible = true;
  let running = false;
  let raf = 0;
  let last = performance.now();
  let t = 0;
  let idleSince = performance.now();

  const draw = () => { dm.uniforms.uTime.value = t; renderer.render(scene, camera); };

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

  const step = (time: number) => {
    const dt = Math.min(0.05, (time - last) / 1000);
    last = time;
    t += dt;
    now.x += (target.x - now.x) * Math.min(1, dt * 5);
    now.y += (target.y - now.y) * Math.min(1, dt * 5);
    let nod = 0;
    if (nodT >= 0) {
      nodT += dt;
      nod = Math.sin(nodT * 9) * 0.1 * Math.max(0, 1 - nodT / 1.1);
      if (nodT > 1.4) nodT = -1;
    }
    head.rotation.y = TURN * 0.6 + now.x * 0.4;
    head.rotation.x = now.y * 0.2 + nod;
    root.rotation.y = TURN * 0.4 + now.x * 0.18;
    draw();
    // Settle to sleep after a few quiet seconds to save battery; pointer or tap wakes it.
    const settled = Math.abs(target.x - now.x) < 0.002 && Math.abs(target.y - now.y) < 0.002 && nodT < 0;
    if (!settled) idleSince = time;
    if (visible && !document.hidden && time - idleSince < 6000) raf = requestAnimationFrame(step);
    else running = false;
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
  head.rotation.y = TURN * 0.6;
  root.rotation.y = TURN * 0.4;
  resize();
  wake();

  return {
    nod() {
      if (opts.still) return;
      nodT = 0;
      dm.uniforms.uPulse.value = t;
      wake();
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
