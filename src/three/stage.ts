import {
  CanvasTexture, Color, CylinderGeometry, Group, Material, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, Vector3,
} from 'three';
import type { Flavour } from '../content/flavours';
import { chalkDrawing } from './chalk';
import { breathe, lights, makeRenderer, studio } from './light';
import { makeSteam } from './steam';
import {
  clamp, creamLayer, creamMaterial, doughGeometry, doughMaterial, drapeGeometry, drizzleGeometry, fillingGeometry, fillingMaterial,
  glazeLayer, glazeMaterial, mix, smooth, sprinkle, type Layer, type Sprinkles,
} from './pastry';

export type Spot = { x: number; y: number; size: number };
type Options = {
  canvas: HTMLCanvasElement;
  first: Flavour;
  /** where the roll should be right now, in CSS pixels inside the canvas; `chalk` fades the drawing */
  spot: () => Spot & { chalk: number };
  small: boolean;
  still: boolean;
  onReady?: () => void;
  onIntroDone?: () => void;
};

const TURN = 0.5;       // how the roll faces the camera when it is drawn
const WIDE = 2.4;      // width of the roll in scene units, used to size it on screen
const FOV = 26, DIST = 6.1, TILT = (31 * Math.PI) / 180;

export async function createStage(o: Options) {
  const renderer = makeRenderer(o.canvas, o.small ? 1.75 : 2);
  let W = o.canvas.clientWidth, H = o.canvas.clientHeight;
  const scene = new Scene();
  await breathe();
  scene.environment = studio(renderer);
  await breathe();
  lights(scene, o.small ? 512 : 1024, 1.7);
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 30);
  const look = new Vector3(0, 0.45, 0);
  camera.position.set(0, look.y + Math.sin(TILT) * DIST, Math.cos(TILT) * DIST);
  camera.lookAt(look);

  /* the roll */
  const bun = new Group();
  scene.add(bun);
  const reveal = { value: -0.4 };
  const hidden = <T extends Material>(m: T): T => {
    // colour climbs up the drawing with a ragged edge, like chalk being filled in
    m.onBeforeCompile = (s) => {
      s.uniforms.uReveal = reveal;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBun;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBun = transformed;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vBun; uniform float uReveal;')
        .replace('void main() {', 'void main() {\nfloat rag = vBun.y + .05*sin(vBun.x*7.+vBun.z*5.) + .035*sin(vBun.x*23.-vBun.z*17.) + .02*sin(vBun.z*61.+vBun.y*40.);\nif (rag > uReveal) discard;')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.96,.94,.9), smoothstep(.07,.0,uReveal-rag));');
    };
    return m;
  };
  const q = o.small ? { a: 340, d: 0.75, phi: 200, s: 42, sp: 0.7 } : { a: 520, d: 1, phi: 300, s: 62, sp: 1 };
  const dough = new Mesh(doughGeometry(q.a, q.d), hidden(doughMaterial()));
  await breathe();
  const filling = new Mesh(fillingGeometry(), hidden(fillingMaterial()));
  bun.add(dough, filling);

  const thickCream = creamLayer(1), thinCream = creamLayer(1, true);
  const creamOf = (f: Flavour) => (f.look.glaze ? thickCream : thinCream);
  const glazeOf = (f: Flavour) => glazeLayer(thickCream, f.look.glaze!.reach, f.look.glaze!.drip, 1);
  let flavour = o.first;

  const creamDrape = drapeGeometry(creamOf(flavour), Math.round(q.phi * 0.7), Math.round(q.s * 0.8));
  const cream = new Mesh(creamDrape.geometry, creamMaterial(flavour.look.cream ?? '#ffffff'));
  bun.add(cream);
  await breathe();

  const coat = () => {
    const d = drapeGeometry(glazeOf(o.first), q.phi, q.s);
    const m = new Mesh(d.geometry, glazeMaterial('#ffffff'));
    m.visible = false;
    bun.add(m);
    return { d, m, layer: null as Layer | null };
  };
  let above = coat();
  await breathe();
  let below = coat();
  await breathe();
  const paint = (c: typeof above, f: Flavour, lift: number) => {
    const g = f.look.glaze!, next = glazeMaterial(g.color, g.gloss);
    (c.m.material as Material).dispose();
    c.m.material = next;
    c.layer = glazeOf(f); c.layer.lift = lift;
    c.d.use(c.layer);
  };

  const stream = new Mesh(new CylinderGeometry(0.05, 0.066, 1, 14, 1), glazeMaterial('#ffffff'));
  stream.visible = false;
  bun.add(stream);

  let extras: { drizzle: Mesh | null; tops: Sprinkles[] } = { drizzle: null, tops: [] };
  const makeExtras = (f: Flavour, layer: Layer) => {
    const drizzle = f.look.drizzle ? new Mesh(drizzleGeometry(layer), glazeMaterial(f.look.drizzle.color)) : null;
    const tops = (f.look.toppings ?? []).map((t, i) => sprinkle(t, layer, i + 1, q.sp));
    if (drizzle) { drizzle.geometry.setDrawRange(0, 0); bun.add(drizzle); }
    for (const t of tops) { t.set(0); bun.add(t.mesh); }
    shade();
    return { drizzle, tops };
  };
  const setExtras = (e: typeof extras, t: number) => {
    if (e.drizzle) { const n = e.drizzle.geometry.index!.count; e.drizzle.geometry.setDrawRange(0, Math.floor((n * clamp(t * 1.2)) / 3) * 3); }
    e.tops.forEach((x) => x.set(t));
  };
  const dropExtras = (e: typeof extras) => {
    if (e.drizzle) { bun.remove(e.drizzle); e.drizzle.geometry.dispose(); }
    for (const t of e.tops) { bun.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh.dispose(); }
  };
  const shade = () => bun.traverse((m) => { if ((m as Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true; } });

  /* soft shadow on the table */
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sx = sc.getContext('2d')!, gr = sx.createRadialGradient(64, 64, 18, 64, 64, 62);
  gr.addColorStop(0, 'rgba(20,8,0,.62)'); gr.addColorStop(0.55, 'rgba(20,8,0,.26)'); gr.addColorStop(1, 'rgba(20,8,0,0)');
  sx.fillStyle = gr; sx.fillRect(0, 0, 128, 128);
  const ground = new Mesh(new PlaneGeometry(3.3, 3.3), new MeshBasicMaterial({ map: new CanvasTexture(sc), transparent: true, depthWrite: false, opacity: 0 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0.12, -0.01, 0.02); ground.renderOrder = -1;
  scene.add(ground);

  /* the chalk picture, traced from the finished roll */
  const firstLayer = flavour.look.glaze ? glazeOf(flavour) : thinCream;
  const traced = flavour.look.glaze ? above.d : creamDrape; // already has the right shape
  const chalk = chalkDrawing(camera, firstLayer, TURN, [dough.geometry.attributes.position.array as Float32Array, traced.geometry.attributes.position.array as Float32Array]);
  scene.add(...chalk.meshes);
  await breathe();

  /* real steam takes over from the chalk steam once the roll is finished */
  const steam = makeSteam(camera);
  scene.add(steam.group);
  let warm = 0, clock = 7;
  await breathe();
  shade();

  /* ---------- time ---------- */
  type Job = { t: number; len: number; step: (k: number) => void; end?: () => void };
  let jobs: Job[] = [];
  const run = (delay: number, len: number, step: (k: number) => void, end?: () => void) => jobs.push({ t: -delay, len, step, end });

  let drawn = 0, introDone = false, spinSpeed = 0, angle = TURN, tilt = 0, idle = 0, dragging = false;

  const pour = (f: Flavour, delay: number, onLand?: () => void, onDone?: () => void) => {
    const old = extras, had = below;
    if (f.look.glaze) {
      const next = above;
      paint(next, f, 0.014);
      next.m.visible = false;
      const topY = 1.18;
      (stream.material as Material).dispose();
      stream.material = glazeMaterial(f.look.glaze.color, f.look.glaze.gloss);
      run(delay, 1.0, (k) => {
        // the ribbon falls, keeps running, then lets go
        const lo = mix(5, topY, clamp(k / 0.16)), hi = k < 0.72 ? 5.2 : mix(5.2, topY, clamp((k - 0.72) / 0.2));
        stream.visible = hi - lo > 0.02;
        stream.scale.set(1 - 0.35 * smooth(0.6, 0.9, k), Math.max(0.01, hi - lo), 1 - 0.35 * smooth(0.6, 0.9, k));
        stream.position.set(0.02 * Math.sin(k * 30), (hi + lo) / 2, 0);
      }, () => { stream.visible = false; });
      let landed = false;
      run(delay + 0.16, 1.75, (k) => {
        if (!landed) { landed = true; next.m.visible = true; onLand?.(); }
        next.d.set(mix(0.03, 1, 1 - Math.pow(1 - k, 1.7)));
        if (had.m.visible && k > 0.3) had.d.set(mix(1, 0.6, smooth(0.3, 0.85, k)));
      }, () => {
        had.m.visible = false;
        if (next.layer) { next.layer.lift = 0; next.d.set(1); }
        [above, below] = [had, next];
      });
      if (creamDrape.geometry.userData.kind !== 'thick') {
        run(delay, 0.35, (k) => { creamDrape.set(mix(1, 0.75, k)); }, undefined);
        run(delay + 0.2, 0.01, () => { creamDrape.use(thickCream); creamDrape.set(1); creamDrape.geometry.userData.kind = 'thick'; });
      }
    } else {
      run(delay, 0.55, (k) => { if (had.m.visible) had.d.set(mix(1, 0.02, k)); }, () => { had.m.visible = false; });
      run(delay + 0.3, 0.8, (k) => {
        if (creamDrape.geometry.userData.kind !== 'thin') { creamDrape.use(thinCream); creamDrape.geometry.userData.kind = 'thin'; onLand?.(); }
        creamDrape.set(mix(0.2, 1, 1 - Math.pow(1 - k, 2)));
      });
    }
    run(delay, 0.22, (k) => setExtras(old, 1 - k), () => dropExtras(old));
    const layer = f.look.glaze ? glazeOf(f) : thinCream;
    extras = makeExtras(f, layer);
    const mine = extras, at = f.look.glaze ? 1.25 : 0.9;
    run(delay + at, 0.95, (k) => setExtras(mine, k), onDone);
  };

  const intro = () => {
    cream.visible = false;
    setExtras(extras, 0);
    run(0.15, 1.9, (k) => { drawn = k; });
    run(1.75, 0.95, (k) => { reveal.value = mix(-0.2, 1.15, k); (ground.material as MeshBasicMaterial).opacity = 0.9 * k; });
    run(2.62, 0.7, (k) => { cream.visible = true; creamDrape.set(mix(0.05, 1, 1 - Math.pow(1 - k, 2))); });
    pour(flavour, 3.05, undefined, () => { introDone = true; o.onIntroDone?.(); });
    run(3.5, 3.2, (k) => { warm = k; });
    run(2.6, 2.6, (k) => { spinSpeed = 0.22 * k; });
  };
  const finished = () => {
    drawn = 1; warm = 1; reveal.value = 9; cream.visible = true; introDone = true;
    (ground.material as MeshBasicMaterial).opacity = 0.9;
    if (flavour.look.glaze) { paint(below, flavour, 0); below.d.set(1); below.m.visible = true; }
    creamDrape.geometry.userData.kind = flavour.look.glaze ? 'thick' : 'thin';
    extras = makeExtras(flavour, flavour.look.glaze ? glazeOf(flavour) : thinCream);
    setExtras(extras, 1);
    o.onIntroDone?.();
  };
  creamDrape.geometry.userData.kind = flavour.look.glaze ? 'thick' : 'thin';

  /* ---------- frame ---------- */
  let ratio = renderer.getPixelRatio();
  const resize = () => {
    const w = o.canvas.clientWidth, h = o.canvas.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    W = w; H = h;
    renderer.setSize(w, h, false);
    dirty = true;
  };
  let resting = false, dirty = true, raf = 0, last = 0, slow = 0, seen = true, key = '', level = 0;

  const tick = (dt: number) => {
    const busy = jobs.length > 0;
    for (const j of [...jobs]) {
      j.t += dt;
      if (j.t < 0) continue;
      j.step(clamp(j.t / j.len));
      if (j.t >= j.len) { jobs.splice(jobs.indexOf(j), 1); j.end?.(); }
    }
    idle += dt;
    if (!o.still) clock += dt;
    // turns slowly while someone is looking, then rests to save the battery
    const want = o.still ? 0 : introDone ? 0.22 * (1 - smooth(14, 18, idle)) : spinSpeed;
    if (!dragging) { drift += (want - drift) * Math.min(1, dt * 2.5); angle += drift * dt; tilt += (0 - tilt) * Math.min(1, dt * 3); }
    return busy || Math.abs(drift) > 0.002 || dragging || Math.abs(tilt) > 0.002;
  };
  let drift = 0, shadowAge = 0;

  const draw = (moved = true) => {
    const s = o.spot();
    const ppu = H / (2 * DIST * Math.tan((FOV * Math.PI) / 360));
    camera.aspect = W / H;
    camera.zoom = s.size / WIDE / ppu;
    camera.setViewOffset(W, H, W / 2 - s.x, H / 2 - s.y, W, H);
    camera.updateProjectionMatrix();
    bun.rotation.set(tilt, angle, 0);
    // the drawing stays as a faint outline behind the finished roll while on the blackboard
    const colour = clamp((reveal.value + 0.2) / 1.35);
    chalk.set(drawn, (1 - smooth(0.3, 1, colour)) * s.chalk, s.chalk * 0.85 * (1 - smooth(0, 0.45, warm)), s.chalk * 0.85);
    steam.set(clock, smooth(0.1, 0.8, warm) * mix(0.72, 1, s.chalk), smooth(0, 1, warm));
    renderer.shadowMap.needsUpdate = moved && (level < 2 || shadowAge++ % 4 === 0);
    renderer.render(scene, camera);
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    // when only the steam is moving, half the frames are plenty and the shadows can stay as they are
    if (resting && now - last < 30) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    resize();
    if (!W) return;
    const moving = tick(dt);
    const s = o.spot(), k = `${s.x.toFixed(1)},${s.y.toFixed(1)},${s.size.toFixed(1)},${s.chalk.toFixed(2)}`;
    const same = !dirty && k === key;
    resting = !moving && same;
    if (resting && (o.still || warm === 0)) return;
    key = k; dirty = false;
    draw(!resting);
    if (resting) return;
    // a device that cannot keep up gets a lighter picture: less sharp first, then fewer shadow updates and thinner steam
    slow = mix(slow, dt, 0.05);
    if (slow > 0.027 && level < 3) {
      if (ratio > 1.05) { ratio = Math.max(1, ratio * 0.78); renderer.setPixelRatio(ratio); W = 0; } else { level = level < 2 ? 2 : 3; if (level === 3) steam.thin(); }
      slow = 0.012;
    }
  };
  const go = () => { cancelAnimationFrame(raf); if (seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  resize();
  // graphics programs are built in the background, before the first frame needs them
  reveal.value = 9; stream.visible = above.m.visible = true;
  await Promise.race([renderer.compileAsync(scene, camera).catch(() => {}), new Promise((ok) => setTimeout(ok, 2500))]);
  reveal.value = -0.4; stream.visible = above.m.visible = false;
  if (o.still) finished(); else intro();
  o.onReady?.();
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; idle = Math.min(idle, 10); go(); });
  io.observe(o.canvas);
  document.addEventListener('visibilitychange', go);
  // phones may take the graphics memory back while the page is in the background
  o.canvas.addEventListener('webglcontextrestored', () => { scene.environment = studio(renderer); dirty = true; go(); });
  go();

  return {
    show(f: Flavour, onLand?: () => void) {
      if (f.id === flavour.id) return;
      if (!introDone || jobs.length) this.settle();
      flavour = f; idle = 0;
      (cream.material as { color?: Color }).color?.set(f.look.cream ?? '#fff');
      if (o.still) { onLand?.(); pour(f, 0); this.settle(); dirty = true; } else pour(f, 0, onLand);
    },
    /** jump to the end of whatever is moving */
    settle() {
      for (let i = 0; i < 6 && jobs.length; i++) { const now = jobs; jobs = []; for (const j of now) { j.step(0.0001); j.step(1); j.end?.(); } }
      introDone = true;
    },
    grab() { dragging = true; idle = 0; },
    turn(dx: number, dy: number) { angle += dx * 0.009; tilt = clamp(tilt + dy * 0.004, -0.25, 0.4); drift = clamp(dx * 0.35, -5, 5); },
    release() { dragging = false; idle = 0; },
    wake() { idle = 0; dirty = true; },
    debugStep(t: number) { for (let i = 0; i < Math.round(t / 0.04); i++) tick(0.04); draw(); },
    freeze() { io.disconnect(); document.removeEventListener('visibilitychange', go); cancelAnimationFrame(raf); },
    resize,
  };
}
export type Stage = Awaited<ReturnType<typeof createStage>>;
