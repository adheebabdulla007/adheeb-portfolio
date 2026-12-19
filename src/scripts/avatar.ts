// A smooth, sculpted 3D bust that stands in for Adheeb: a faceless gallery-style figure,
// with only hints of hair and a short beard. Built from a few displaced spheres and lathes
// (no model download). Loaded lazily; renders only while visible.
import {
  AmbientLight, BufferGeometry, Color, CylinderGeometry, DirectionalLight, Group, HemisphereLight,
  LatheGeometry, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, SphereGeometry, TorusGeometry,
  Vector2, Vector3, WebGLRenderer,
} from 'three';

export type Avatar = { nod: () => void; destroy: () => void };

const C = {
  stone: 0xe9e2d6, // warm matte ceramic, close to the site's light tone
  hair: 0x3b342d, // dark warm grey: a hint of hair and beard, not a likeness
  plinth: 0x221e1a,
  gold: 0xd9a648, // the site's accent, used once
};

function mat(color: number, rough = 0.72, metal = 0) {
  return new MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

const g2 = (d: number, s: number) => Math.exp(-(d * d) / (2 * s * s));

// Move each vertex of a geometry with f, then recompute smooth normals.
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

// Head shape on a unit sphere: y up, z toward the viewer.
function headShape(v: Vector3) {
  const { x, y, z } = v;
  const front = Math.max(0, z);
  let sx = 0.74, sy = 0.98, sz = 0.86;
  // Narrow toward the jaw and chin.
  if (y < 0) sx *= 1 - 0.3 * Math.pow(-y, 1.6);
  if (y < -0.2) sz *= 1 - 0.12 * (-y - 0.2);
  // Fuller back of the skull.
  if (z < 0 && y > -0.2) sz *= 1.08;
  v.set(x * sx, y * sy, z * sz);
  // Soft facial planes, no detail: brow, nose ridge, cheekbones, chin.
  const f4 = Math.pow(front, 4);
  v.z += 0.05 * f4 * g2(y - 0.2, 0.07) * g2(x, 0.4);
  v.z += 0.13 * f4 * g2(x, 0.07) * g2(y + 0.02, 0.14) * (y < 0.15 ? 1 : 0.5);
  v.z -= 0.035 * f4 * g2(Math.abs(x) - 0.28, 0.1) * g2(y - 0.1, 0.07);
  v.z += 0.03 * Math.pow(front, 2) * g2(Math.abs(x) - 0.42, 0.12) * g2(y + 0.05, 0.1);
  v.z += 0.05 * f4 * g2(x, 0.18) * g2(y + 0.78, 0.1);
}

function build() {
  const root = new Group();

  // Shoulders and chest, cut like a classical bust.
  const torso = new Mesh(
    new LatheGeometry(
      [[0, -1.78], [0.56, -1.78], [0.74, -1.7], [0.94, -1.5], [1.1, -1.28], [1.2, -1.08], [1.22, -0.96], [1.14, -0.84], [0.9, -0.72], [0.6, -0.62], [0.36, -0.57], [0, -0.56]]
        .map(([x, y]) => new Vector2(x, y)),
      64,
    ),
    mat(C.stone),
  );
  torso.scale.set(1, 1, 0.5);
  root.add(torso);

  // Plinth with a thin gold ring.
  const plinth = new Mesh(new CylinderGeometry(0.62, 0.7, 0.34, 64), mat(C.plinth, 0.55, 0.1));
  plinth.position.y = -1.95;
  root.add(plinth);
  const ring = new Mesh(new TorusGeometry(0.66, 0.016, 8, 80), mat(C.gold, 0.35, 0.7));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -1.79;
  root.add(ring);

  const neck = new Mesh(new CylinderGeometry(0.25, 0.33, 0.8, 40), mat(C.stone));
  neck.position.y = -0.26;
  neck.rotation.x = 0.08;
  root.add(neck);

  // Head pivots at the top of the neck.
  const head = new Group();
  head.position.y = -0.16;
  root.add(head);

  const skull = new Mesh(sculpt(new SphereGeometry(0.8, 96, 72), (v) => { v.divideScalar(0.8); headShape(v); v.multiplyScalar(0.8); }), mat(C.stone));
  skull.position.set(0, 0.62, 0.02);
  head.add(skull);

  // Ears: soft flattened shapes.
  for (const s of [-1, 1]) {
    const ear = new Mesh(new SphereGeometry(0.13, 24, 16), mat(C.stone));
    ear.scale.set(0.45, 1, 0.75);
    ear.position.set(0.58 * s, 0.6, -0.04);
    head.add(ear);
  }

  // Hair: a close shell over the top and back with a soft lift at the front.
  const hair = new Mesh(
    sculpt(new SphereGeometry(0.8, 96, 48, 0, Math.PI * 2, 0, Math.PI * 0.4), (v) => {
      v.divideScalar(0.8);
      headShape(v);
      const lift = 0.05 + 0.05 * Math.max(0, v.z) * g2(v.y - 0.75, 0.25);
      v.multiplyScalar(0.8 * (1 + lift));
    }),
    mat(C.hair, 0.85),
  );
  hair.position.copy(skull.position);
  hair.rotation.x = -0.32; // hairline sits back at the front, lower at the back
  head.add(hair);

  // Beard: a thin shell along the jaw and chin, same tone as the hair.
  const beard = new Mesh(
    sculpt(new SphereGeometry(0.8, 96, 40, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.68, Math.PI * 0.27), (v) => {
      v.divideScalar(0.8);
      headShape(v);
      v.multiplyScalar(0.8 * 1.02);
    }),
    mat(C.hair, 0.9),
  );
  beard.position.copy(skull.position);
  head.add(beard);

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
  camera.position.set(0, 0.2, 9.4);
  camera.lookAt(0, -0.5, 0);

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

  const { root, head, torso } = build();
  root.position.y = 0.05;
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
  let visible = true;
  let running = false;
  let raf = 0;
  let last = performance.now();
  let t = 0;
  let idleSince = performance.now();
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
  resize();
  wake();

  return {
    nod() {
      if (opts.still) return;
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
