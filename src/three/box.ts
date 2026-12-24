import {
  BoxGeometry, CanvasTexture, CircleGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera,
  PlaneGeometry, Raycaster, RingGeometry, SRGBColorSpace, Scene, Vector2, Vector3,
} from 'three';
import type { Flavour } from '../content/flavours';
import { breathe, lights, makeRenderer, studio } from './light';
import { boxedRoll, clamp, grainTexture, mix, smooth } from './pastry';

export type BoxItem = { flavour: Flavour; hearts: boolean };
const SHAPE: Record<number, [number, number]> = { 4: [2, 2], 6: [3, 2], 9: [3, 3] };
const CELL = 2.34, WALL = 1.2, T = 0.07;

export async function createBox(o: { canvas: HTMLCanvasElement; small: boolean; still: boolean; stickerFont: string; logo: HTMLImageElement | null; onTap: (slot: number) => void }) {
  const renderer = makeRenderer(o.canvas, o.small ? 1.5 : 2);
  let W = o.canvas.clientWidth, H = o.canvas.clientHeight;
  const scene = new Scene();
  await breathe();
  scene.environment = studio(renderer);
  await breathe();
  lights(scene, o.small ? 1024 : 1536, 6.2);
  const camera = new PerspectiveCamera(24, 1, 1, 90);

  const kraft = new MeshStandardMaterial({ color: '#b07a45', roughness: 0.86, bumpMap: grainTexture(), bumpScale: 0.25 });
  const inside = new MeshStandardMaterial({ color: '#c79560', roughness: 0.9 });
  const paper = new MeshStandardMaterial({ color: '#f0e4cf', roughness: 0.95 });
  const unit = new BoxGeometry(1, 1, 1);
  const part = (m: MeshStandardMaterial, parent: Object3D) => { const x = new Mesh(unit, m); x.castShadow = x.receiveShadow = true; parent.add(x); return x; };

  const box = new Group(), lid = new Group(), rolls = new Group(), marks = new Group();
  scene.add(box); box.add(lid, rolls, marks);
  const base = part(kraft, box), liner = part(paper, box);
  const left = part(inside, box), right = part(inside, box), front = part(kraft, box), back = part(inside, box);
  const top = part(kraft, lid), lipF = part(kraft, lid), lipL = part(kraft, lid), lipR = part(kraft, lid);

  /* round sticker with the bakery's logo, inside and outside the lid; just the name if the picture is missing */
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const sticker = new CanvasTexture(c); sticker.colorSpace = SRGBColorSpace; sticker.anisotropy = 4;
  const paintSticker = () => {
    const x = c.getContext('2d')!;
    x.fillStyle = '#fffaf0'; x.fillRect(0, 0, 512, 512);
    if (o.logo?.naturalWidth) { x.drawImage(o.logo, 0, 0, 512, 512); sticker.needsUpdate = true; dirty = true; return; }
    x.strokeStyle = '#1d1a17'; x.lineWidth = 9; x.beginPath(); x.arc(256, 256, 232, 0, 7); x.stroke();
    x.fillStyle = '#1d1a17'; x.textAlign = 'center';
    x.font = `800 78px ${o.stickerFont}`; x.fillText('Cinnamon', 256, 236); x.fillText('Dream', 256, 318);
    x.font = `600 38px ${o.stickerFont}`; x.fillText('Košice', 256, 386);
    x.lineWidth = 9; x.lineCap = 'round'; x.beginPath();
    for (let i = 0; i < 60; i++) { const a = i / 6.2, r = 4 + i * 0.66; x.lineTo(256 + Math.cos(a) * r * 1.25, 120 + Math.sin(a) * r * 0.85); }
    x.stroke();
    sticker.needsUpdate = true; dirty = true;
  };
  const badge = (up: boolean) => {
    const m = new Mesh(new CircleGeometry(1, 48), new MeshStandardMaterial({ map: sticker, roughness: 0.6 }));
    m.rotation.x = up ? -Math.PI / 2 : Math.PI / 2;
      m.receiveShadow = true; lid.add(m); return m;
  };
  const outer = badge(true), inner = badge(false);

  /* soft shadow under the box */
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sx = sc.getContext('2d')!;
  // drawn off to the side so only its blurred shadow lands in the picture (Safari has no canvas blur filter)
  sx.shadowColor = 'rgba(60,16,0,.8)'; sx.shadowBlur = 24; sx.shadowOffsetX = 300; sx.fillStyle = '#000'; sx.fillRect(24 - 300, 24, 80, 80);
  const ground = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: new CanvasTexture(sc), transparent: true, depthWrite: false }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.renderOrder = -1;
  scene.add(ground);

  let size = 6, cols = 3, rows = 2, w = 0, d = 0;
  type Anim = { t: number; len: number; step: (k: number) => void; end?: () => void };
  let anims: Anim[] = [];
  const animate = (len: number, step: (k: number) => void, end?: () => void, delay = 0) => { if (o.still) { step(1); end?.(); dirty = true; } else anims.push({ t: -delay, len, step, end }); };
  const slots: { hit: Mesh; ring: Mesh; roll: Object3D | null; id: string }[] = [];
  let dirty = true, open = 1;

  const put = (m: Object3D, x: number, y: number, z: number, sx: number, sy: number, sz: number) => { m.position.set(x, y, z); m.scale.set(sx, sy, sz); };
  const setLid = (k: number) => { open = k; lid.rotation.x = mix(0, -1.52, k); dirty = true; };

  const layout = () => {
    w = cols * CELL + 0.24; d = rows * CELL + 0.24;
    put(base, 0, 0, 0, w, T, d); put(liner, 0, 0.06, 0, w - 0.16, 0.03, d - 0.16);
    put(left, -w / 2, WALL / 2, 0, T, WALL, d); put(right, w / 2, WALL / 2, 0, T, WALL, d);
    put(front, 0, WALL * 0.41, d / 2, w + T, WALL * 0.82, T); put(back, 0, WALL / 2, -d / 2, w + T, WALL, T);
    lid.position.set(0, WALL + 0.42, -d / 2 - 0.02);
    const lw = w + 0.2, ld = d + 0.18;
    put(top, 0, 0, ld / 2, lw, T, ld); put(lipF, 0, -0.28, ld, lw, 0.56, T);
    put(lipL, -lw / 2, -0.28, ld / 2, T, 0.56, ld); put(lipR, lw / 2, -0.28, ld / 2, T, 0.56, ld);
    const r = Math.min(w, d) * 0.27;
    put(outer, 0, T / 2 + 0.012, ld / 2, r, r, r); put(inner, 0, -T / 2 - 0.012, ld / 2, r, r, r);
    put(ground, 0.12, -0.05, 0.3, w * 1.3, d * 1.36, 1);
  };

  const ringGeo = new RingGeometry(0.78, 0.83, 40, 1), hitGeo = new CircleGeometry(1.12, 20);
  const ringMat = new MeshBasicMaterial({ color: '#c9a67a' }), hitMat = new MeshBasicMaterial({ visible: false });
  const setSize = (n: number) => {
    size = n; [cols, rows] = SHAPE[n];
    slots.splice(0); rolls.clear(); marks.clear(); anims = []; queue = [];
    layout();
    for (let i = 0; i < n; i++) {
      const x = ((i % cols) - (cols - 1) / 2) * CELL, z = (Math.floor(i / cols) - (rows - 1) / 2) * CELL;
      const ring = new Mesh(ringGeo, ringMat), hit = new Mesh(hitGeo, hitMat);
      ring.rotation.x = hit.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.085, z); hit.position.set(x, 0.7, z); hit.userData.slot = i;
      marks.add(ring, hit); slots.push({ hit, ring, roll: null, id: '' });
    }
    W = 0; dirty = true;
  };

  // rolls are built one per frame, so filling a whole box never makes the page stutter
  let queue: { i: number; it: BoxItem; id: string }[] = [];
  const buildNext = () => {
    const job = queue.shift();
    if (!job) return;
    const s = slots[job.i];
    if (!s || s.id !== job.id) return buildNext();
    const r = boxedRoll(job.it.flavour, { hearts: job.it.hearts });
    r.traverse((m) => { m.castShadow = true; m.receiveShadow = true; });
    r.position.set(s.ring.position.x, 0.09, s.ring.position.z);
    r.rotation.y = job.i * 1.7 + 0.5; r.visible = false;
    rolls.add(r); s.roll = r;
    animate(0.55, (k) => {
      r.visible = true;
      // drops in and squashes a little when it lands
      const fall = k < 0.55 ? 1 - Math.pow(k / 0.55, 2) : 0, sq = k > 0.55 ? Math.sin(((k - 0.55) / 0.45) * Math.PI) * 0.12 * (1 - (k - 0.55) / 0.45) : 0;
      r.position.y = 0.09 + fall * 5.5; r.scale.set(1 + sq * 0.7, 1 - sq, 1 + sq * 0.7);
    }, () => { r.scale.setScalar(1); });
  };
  const fill = (items: (BoxItem | null)[]) => {
    items.forEach((it, i) => {
      const s = slots[i], id = it ? it.flavour.id + (it.hearts ? '+' : '') : '';
      if (!s || s.id === id) return;
      const old = s.roll;
      if (old) animate(0.2, (k) => old.scale.setScalar(1 - k * 0.999), () => rolls.remove(old));
      s.id = id; s.roll = null; s.ring.visible = !it;
      if (it) queue.push({ i, it, id });
    });
    dirty = true;
  };

  const frameCamera = () => {
    const cw = o.canvas.clientWidth, ch = o.canvas.clientHeight;
    if (!cw || !ch) return;
    if (cw !== W || ch !== H) { W = cw; H = ch; renderer.setSize(cw, ch, false); }
    camera.aspect = cw / ch;
    // steeper when open so every roll is in view, lower when closed so the box reads as a box
    const e = mix(0.66, 1.0, open), side = mix(0.42, 0, smooth(0, 1, open));
    // step back until the box and its lid fit the picture, then centre it
    const dir = new Vector3(Math.sin(side) * Math.cos(e), Math.sin(e), Math.cos(side) * Math.cos(e));
    lid.updateWorldMatrix(true, false);
    const lw = w / 2 + 0.1, ld = d + 0.18, pts: Vector3[] = [];
    for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) pts.push(new Vector3(x, 0, z), new Vector3(x, WALL + 0.5, z));
    for (const x of [-lw, lw]) for (const z of [0, ld]) pts.push(new Vector3(x, 0, z).applyMatrix4(lid.matrixWorld));
    let dist = 24; const at = new Vector3(0, 0.6, 0), v = new Vector3();
    camera.clearViewOffset(); camera.updateProjectionMatrix();
    for (let i = 0; i < 4; i++) {
      camera.position.copy(at).addScaledVector(dir, dist); camera.lookAt(at); camera.updateMatrixWorld();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of pts) { v.copy(p).project(camera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      const half = dist * Math.tan((camera.fov * Math.PI) / 360);
      at.addScaledVector(v.setFromMatrixColumn(camera.matrixWorld, 0), ((x0 + x1) / 2) * half * camera.aspect);
      at.addScaledVector(v.setFromMatrixColumn(camera.matrixWorld, 1), ((y0 + y1) / 2) * half);
      dist *= Math.max((x1 - x0) / 2, (y1 - y0) / 2) / 0.84;
    }
    camera.position.copy(at).addScaledVector(dir, dist); camera.lookAt(at); camera.updateMatrixWorld();
  };
  const draw = () => { frameCamera(); renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); };

  let raf = 0, last = 0, seen = false, beat = 0;
  const tick = (dt: number) => {
    if (queue.length && beat++ % 4 === 0) buildNext();
    const now = anims.length > 0 || queue.length > 0;
    for (const a of [...anims]) { a.t += dt; if (a.t < 0) continue; a.step(clamp(a.t / a.len)); if (a.t >= a.len) { anims.splice(anims.indexOf(a), 1); a.end?.(); } }
    return now;
  };
  const frame = (t: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    const moving = tick(dt);
    if (moving || dirty || o.canvas.clientWidth !== W || o.canvas.clientHeight !== H) { dirty = false; draw(); }
  };
  const go = () => { cancelAnimationFrame(raf); if (seen && !document.hidden) { dirty = true; raf = requestAnimationFrame(frame); } };
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }, { rootMargin: '80px' });
  document.addEventListener('visibilitychange', go);
  o.canvas.addEventListener('webglcontextrestored', () => { scene.environment = studio(renderer); go(); });

  const ray = new Raycaster(), at = new Vector2();
  const slotAt = (ev: PointerEvent | MouseEvent) => {
    if (open < 0.9) return -1;
    const r = o.canvas.getBoundingClientRect();
    at.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(at, camera);
    hitMat.visible = true;
    const hit = ray.intersectObjects(slots.map((s) => s.hit))[0];
    hitMat.visible = false;
    return hit ? (hit.object.userData.slot as number) : -1;
  };
  o.canvas.addEventListener('click', (e) => { const i = slotAt(e); if (i >= 0) o.onTap(i); });
  o.canvas.addEventListener('pointermove', (e) => { const i = slotAt(e); o.canvas.style.cursor = i >= 0 && slots[i].roll ? 'pointer' : ''; });

  setSize(size); setLid(1); paintSticker();
  await Promise.race([renderer.compileAsync(scene, camera).catch(() => {}), new Promise((ok) => setTimeout(ok, 2500))]);
  io.observe(o.canvas);
  return {
    setSize, fill, paintSticker,
    close(done?: () => void) { const from = open; animate(1.0, (k) => setLid(from * (1 - (k < 0.8 ? smooth(0, 0.8, k) : 1 - 0.04 * Math.sin(((k - 0.8) / 0.2) * Math.PI)))), done, 0.5); },
    open() { const from = open; animate(0.8, (k) => setLid(mix(from, 1, smooth(0, 1, k)))); },
    debugStep(t: number) { for (let i = 0; i < Math.round(t / 0.04); i++) tick(0.04); draw(); },
    freeze() { io.disconnect(); document.removeEventListener('visibilitychange', go); cancelAnimationFrame(raf); },
  };
}
export type BoxView = Awaited<ReturnType<typeof createBox>>;
