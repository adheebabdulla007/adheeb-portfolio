// A small, procedural 3D avatar of Adheeb: built from a few low-poly shapes, no model download.
// Loaded lazily by the page; renders only while visible.
import {
  AmbientLight, CapsuleGeometry, Color, CylinderGeometry, DirectionalLight, Group, HemisphereLight,
  LatheGeometry, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, SphereGeometry, Vector2, WebGLRenderer,
  BoxGeometry,
} from 'three';

export type Avatar = { nod: () => void; destroy: () => void };

const C = {
  skin: 0x9c6f52,
  hair: 0x1c1510,
  beard: 0x2a1f18,
  lip: 0x6b4434,
  shirt: 0xe6dccb,
  shirtShade: 0xcfc3ad,
  eye: 0x0f0c0a,
};

function mat(color: number, rough = 0.85) {
  return new MeshStandardMaterial({ color, roughness: rough, metalness: 0, flatShading: true });
}

function build() {
  const root = new Group();

  // Shoulders and chest: a lathe profile, flattened front to back.
  const torso = new Mesh(
    new LatheGeometry(
      [[0, -2.1], [1.18, -2.1], [1.24, -1.3], [1.1, -0.82], [0.72, -0.5], [0.34, -0.38], [0, -0.36]].map(([x, y]) => new Vector2(x, y)),
      22,
    ),
    mat(C.shirt, 0.95),
  );
  torso.scale.set(1, 1, 0.62);
  root.add(torso);

  // Open collar: two flaps and a V of skin.
  const flapGeo = new BoxGeometry(0.42, 0.08, 0.26);
  for (const s of [-1, 1]) {
    const flap = new Mesh(flapGeo, mat(C.shirtShade, 0.95));
    flap.position.set(0.2 * s, -0.44, 0.31);
    flap.rotation.set(0.5, 0, -0.65 * s);
    root.add(flap);
  }

  const neck = new Mesh(new CylinderGeometry(0.31, 0.35, 0.5, 10), mat(C.skin));
  neck.position.y = -0.18;
  root.add(neck);

  // Head pivots at the top of the neck.
  const head = new Group();
  head.position.y = 0.0;
  root.add(head);

  const skull = new Mesh(new SphereGeometry(0.74, 18, 14), mat(C.skin));
  skull.scale.set(0.9, 1.08, 0.95);
  skull.position.y = 0.62;
  head.add(skull);

  // Hair: a close cap plus soft waves on top, swept up at the front.
  const cap = new Mesh(new SphereGeometry(0.77, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), mat(C.hair, 0.9));
  cap.scale.set(0.93, 1.06, 0.99);
  cap.position.set(0, 0.7, -0.03);
  head.add(cap);
  const waves: [number, number, number, number][] = [
    [-0.3, 1.22, 0.28, 0.3], [0.02, 1.3, 0.32, 0.33], [0.32, 1.22, 0.26, 0.29],
    [-0.42, 1.12, -0.05, 0.3], [0, 1.28, -0.05, 0.34], [0.42, 1.12, -0.05, 0.3],
    [-0.2, 1.12, -0.38, 0.3], [0.22, 1.12, -0.38, 0.3],
  ];
  for (const [x, y, z, r] of waves) {
    const w = new Mesh(new SphereGeometry(r, 9, 7), mat(C.hair, 0.9));
    w.scale.set(1.15, 0.7, 1);
    w.position.set(x, y, z);
    head.add(w);
  }
  for (const s of [-1, 1]) {
    const side = new Mesh(new SphereGeometry(0.26, 9, 7), mat(C.hair, 0.9));
    side.scale.set(0.42, 1, 1.15);
    side.position.set(0.6 * s, 0.86, -0.08);
    head.add(side);
  }

  // Beard along the jaw, and a moustache.
  const beard = new Mesh(new SphereGeometry(0.75, 18, 10, 0, Math.PI * 2, Math.PI * 0.645, Math.PI * 0.26), mat(C.beard, 0.95));
  beard.scale.set(0.91, 1.09, 0.97);
  beard.position.set(0, 0.61, 0.015);
  head.add(beard);
  const stache = new Mesh(new CapsuleGeometry(0.045, 0.3, 3, 6), mat(C.beard, 0.95));
  stache.rotation.z = Math.PI / 2;
  stache.position.set(0, 0.38, 0.68);
  head.add(stache);
  const mouth = new Mesh(new CapsuleGeometry(0.03, 0.16, 3, 6), mat(C.lip, 0.7));
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, 0.29, 0.69);
  head.add(mouth);

  // Ears, nose, brows, eyes.
  for (const s of [-1, 1]) {
    const ear = new Mesh(new SphereGeometry(0.13, 8, 6), mat(C.skin));
    ear.scale.set(0.5, 1, 0.8);
    ear.position.set(0.67 * s, 0.6, 0);
    head.add(ear);
  }
  const nose = new Mesh(new SphereGeometry(0.1, 8, 6), mat(C.skin));
  nose.scale.set(0.8, 1.2, 1);
  nose.position.set(0, 0.52, 0.7);
  head.add(nose);

  const eyes: Mesh[] = [];
  for (const s of [-1, 1]) {
    const eye = new Mesh(new SphereGeometry(0.07, 8, 6), mat(C.eye, 0.4));
    eye.position.set(0.24 * s, 0.68, 0.63);
    head.add(eye);
    eyes.push(eye);
    const brow = new Mesh(new BoxGeometry(0.24, 0.05, 0.06), mat(C.hair));
    brow.position.set(0.25 * s, 0.84, 0.64);
    brow.rotation.z = -0.1 * s;
    head.add(brow);
  }

  return { root, head, eyes, torso };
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
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.setClearColor(new Color(0x000000), 0);
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0.55, 8.4);
  camera.lookAt(0, 0.3, 0);

  scene.add(new HemisphereLight(0xfff4e2, 0x2a221a, 1.15));
  scene.add(new AmbientLight(0xffffff, 0.15));
  const key = new DirectionalLight(0xfff1dc, 1.9);
  key.position.set(2.5, 3, 4);
  scene.add(key);
  const rim = new DirectionalLight(0xd9a648, 1.4); // the site's gold, as a rim light only
  rim.position.set(-3.5, 2, -3);
  scene.add(rim);

  const { root, head, eyes, torso } = build();
  root.position.y = 0.2;
  scene.add(root);

  // Pointer: head turns toward it.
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

  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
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
      nod = Math.sin(nodT * 9) * 0.16 * Math.max(0, 1 - nodT / 0.9);
      if (nodT > 0.9) nodT = -1;
    }
    head.rotation.y = now.x * 0.55;
    head.rotation.x = now.y * 0.28 + nod;
    root.rotation.y = now.x * 0.18;
    torso.scale.y = 1 + Math.sin(t * 1.6) * 0.008;
    head.position.y = Math.sin(t * 1.6) * 0.008;
    // Blink
    blinkAt -= dt;
    const blink = blinkAt < 0 && blinkAt > -0.12;
    for (const e of eyes) e.scale.y = blink ? 0.15 : 1;
    if (blinkAt < -0.12) blinkAt = 2.5 + Math.random() * 3;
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
    nod() { if (opts.still) return; nodT = 0; wake(); },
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
