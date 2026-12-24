import { Color, Mesh, Object3D, PerspectiveCamera, Scene } from 'three';
import { flavours } from '../../src/content/flavours';
import { boxedRoll, creamLayer, creamMaterial, doughGeometry, doughMaterial, drapeGeometry, drizzleGeometry, fillingGeometry, fillingMaterial, glazeLayer, glazeMaterial, sprinkle, type Layer } from '../../src/three/pastry';
import { lights, makeRenderer, studio } from '../../src/three/light';

const q = new URLSearchParams(location.search);
const size = +(q.get('size') ?? 460), ids = (q.get('ids') ?? '').split(',').filter(Boolean), low = q.has('low');
const elev = +(q.get('elev') ?? 24), t = +(q.get('t') ?? 1), clear = q.has('clear');
const canvas = document.getElementById('c') as HTMLCanvasElement;
const r = makeRenderer(canvas, 1);
r.setSize(size, size, true);
const scene = new Scene();
scene.environment = studio(r);
lights(scene, 1024, 1.7);
const cam = new PerspectiveCamera(26, 1, 0.1, 40);
const e = (elev * Math.PI) / 180;
cam.position.set(0, 0.55 + Math.sin(e) * 5.6, Math.cos(e) * 5.6);
cam.lookAt(0, 0.5, 0);
const dough = doughGeometry(), fill = fillingGeometry();
const out = document.createElement('div');
document.body.append(out); canvas.style.display = 'none';
(window as any).shots = {};
for (const f of flavours) {
  if (ids.length && !ids.includes(f.id)) continue;
  let g = new Object3D();
  if (low) g = boxedRoll(f);
  else {
    g.add(new Mesh(dough, doughMaterial()), new Mesh(fill, fillingMaterial()));
    const cream = creamLayer(1, !f.look.glaze); let top: Layer = cream;
    if (f.id !== 'plain' && !q.has('plain')) {
      const d = drapeGeometry(cream); g.add(new Mesh(d.geometry, creamMaterial(f.look.cream!)));
      if (f.look.glaze) { top = glazeLayer(cream, f.look.glaze.reach, f.look.glaze.drip, 1); const x = drapeGeometry(top, 288, 52); x.set(t); g.add(new Mesh(x.geometry, glazeMaterial(f.look.glaze.color, f.look.glaze.gloss))); }
      if (f.look.drizzle) g.add(new Mesh(drizzleGeometry(top), glazeMaterial(f.look.drizzle.color)));
      if (t >= 1) for (const s of f.look.toppings ?? []) g.add(sprinkle(s, top, 1).mesh);
    }
  }
  g.traverse((o) => { if ((o as Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.rotation.y = +(q.get('rot') ?? 0.5);
  scene.add(g);
  scene.background = clear ? null : new Color(f.paper);
  r.shadowMap.needsUpdate = true;
  r.render(scene, cam);
  const im = new Image(); im.src = canvas.toDataURL('image/png'); (window as any).shots[f.id] = im.src; out.append(im);
  scene.remove(g);
}
document.title = 'done';
