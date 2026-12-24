import { BufferAttribute, BufferGeometry, Color, Mesh, PerspectiveCamera, ShaderMaterial, Vector3 } from 'three';
import { edgeAt, noise, rng, surface, type Layer } from './pastry';

/** One chalk stroke: a flat ribbon with a rough, dusty edge that can be drawn on. */
function stroke(pts: Vector3[], width: number, from: number, to: number, facing: Vector3, seed: number, strength = 1, behind = false) {
  const n = pts.length, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let len = 0;
  const lens = pts.map((p, i) => (len += i ? p.distanceTo(pts[i - 1]) : 0));
  const dir = new Vector3(), side = new Vector3();
  for (let i = 0; i < n; i++) {
    dir.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
    side.crossVectors(dir, facing).normalize();
    const w = width * (0.75 + 0.5 * (0.5 + 0.5 * noise(lens[i] * 2.4, seed)));
    for (const k of [-1, 1]) {
      pos.push(pts[i].x + side.x * w * k, pts[i].y + side.y * w * k, pts[i].z + side.z * w * k);
      uv.push(lens[i], k);
    }
    if (i < n - 1) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  const m = new ShaderMaterial({
    transparent: true, depthTest: behind, depthWrite: false, side: 2,
    uniforms: { uColor: { value: new Color('#f5f1e8') }, uHead: { value: 0 }, uAlpha: { value: 1 }, uSeed: { value: seed }, uStrength: { value: strength } },
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      varying vec2 vUv; varying vec3 vP; uniform vec3 uColor; uniform float uHead,uAlpha,uSeed,uStrength;
      float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1))+uSeed)*45758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){
        if(vUv.x>uHead) discard;
        vec2 q=vP.xy*vec2(95.,95.);
        float g=n(q)*.6+n(q*2.3)*.4;
        float edge=1.-smoothstep(.35,1.,abs(vUv.y)+.35*(n(vec2(vUv.x*38.,vUv.y*3.))-.5));
        float a=smoothstep(.22,.6,edge*(.45+g))*uStrength;
        gl_FragColor=vec4(uColor,a*uAlpha);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(g, m);
  mesh.renderOrder = 10; mesh.frustumCulled = false;
  return {
    mesh,
    set(t: number, alpha: number) {
      const k = Math.min(1, Math.max(0, (t - from) / (to - from)));
      m.uniforms.uHead.value = k * len + (k >= 1 ? 1 : 0);
      m.uniforms.uAlpha.value = alpha;
      mesh.visible = k > 0 && alpha > 0.004;
    },
  };
}

/**
 * The chalk picture is traced from the 3D roll as the camera sees it,
 * so when the colour arrives every line is already in the right place.
 */
export function chalkDrawing(camera: PerspectiveCamera, glaze: Layer, turn: number, cloud: Float32Array[]) {
  camera.updateMatrixWorld();
  const eye = camera.position.clone(), facing = eye.clone().normalize();
  const centre = new Vector3(0, 0.45, 0);
  const right = new Vector3(1, 0, 0), up = new Vector3().crossVectors(facing, right).normalize();
  const cs = Math.cos(turn), sn = Math.sin(turn);
  const spin = (p: Vector3) => p.set(p.x * cs + p.z * sn, p.y, -p.x * sn + p.z * cs);
  /** follow the line of sight to a sheet standing in the middle of the roll */
  const flat = (p: Vector3) => {
    const d = p.clone().sub(eye), t = centre.clone().sub(eye).dot(facing) / d.dot(facing);
    return eye.clone().addScaledVector(d, t);
  };
  const rand = rng(12), wob = (p: Vector3, i: number, k: number) => p.add(new Vector3(noise(i * 0.21, k) * 0.012, noise(i * 0.21, k + 9) * 0.012, 0));

  // outline: the furthest point of the roll in every direction
  const N = 150, best = new Float32Array(N);
  const v = new Vector3();
  for (const c of cloud) for (let i = 0; i < c.length; i += 3) {
    const f = flat(spin(v.set(c[i], c[i + 1], c[i + 2]))).sub(centre);
    const x = f.dot(right), y = f.dot(up), a = Math.atan2(y, x), r = Math.hypot(x, y);
    const k = Math.floor(((a + Math.PI) / (Math.PI * 2)) * N) % N;
    if (r > best[k]) best[k] = r;
  }
  const outline = (off: number, k: number) => Array.from({ length: N + 7 }, (_, i) => {
    const j = (i + 40) % N, a = (j / N) * Math.PI * 2 - Math.PI + Math.PI / N;
    let r = 0, w = 0;
    for (let d = -4; d <= 4; d++) { const g = Math.exp(-(d * d) / 6); r += best[(j + d + N) % N] * g; w += g; }
    r = r / w + off;
    return wob(centre.clone().addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r), i, k);
  });

  // front edge of the glaze, with its drips
  const drip = (k: number) => {
    const out: Vector3[] = [];
    for (let i = 0; i <= 220; i++) {
      const want = Math.PI * (0.985 - 0.97 * (i / 220)); // left to right as seen from the camera
      out.push(wob(flat(spin(edgeAt(glaze, want + turn))), i, k));
    }
    return out;
  };
  // the spiral on top
  const spiral = Array.from({ length: 200 }, (_, i) => {
    const t = i / 199, a = 0.4 + t * Math.PI * 2 * 2.6, s = 0.07 + 0.7 * t;
    return wob(flat(spin(surface(glaze, a, s, 0.01).p)), i, 4);
  });
  const steam = (x: number, h: number, k: number) => Array.from({ length: 60 }, (_, i) => {
    const t = i / 59;
    return centre.clone().addScaledVector(right, x + 0.085 * Math.sin(t * 7 + k) * (0.5 + t)).addScaledVector(up, 0.86 + t * h);
  });
  const floor = (x0: number, x1: number, y: number, k: number) => Array.from({ length: 30 }, (_, i) =>
    wob(centre.clone().addScaledVector(right, x0 + ((x1 - x0) * i) / 29).addScaledVector(up, y + 0.012 * Math.sin(i * 0.5 + k)), i, k));

  const s = (p: Vector3[], w: number, a: number, b: number, str = 1, behind = false) => stroke(p, w, a, b, facing, rand() * 90, str, behind);
  const body = [
    s(outline(0.0, 1), 0.024, 0, 0.42), s(outline(0.022, 2), 0.011, 0.1, 0.5, 0.6),
    s(drip(3), 0.022, 0.36, 0.72), s(drip(6), 0.009, 0.42, 0.78, 0.55),
    s(spiral, 0.021, 0.55, 0.92),
  ];
  const puffs = [
    s(steam(-0.3, 0.42, 0), 0.013, 0.75, 1, 0.8), s(steam(0.02, 0.56, 2), 0.013, 0.8, 1, 0.8), s(steam(0.34, 0.4, 4), 0.013, 0.85, 1, 0.8),
  ];
  const table = [
    s(floor(-1.55, 1.5, -0.6, 1), 0.013, 0.7, 0.9, 0.7, true), s(floor(-1.2, 1.62, -0.69, 2), 0.011, 0.78, 1, 0.55, true), s(floor(-0.9, 1.05, -0.95, 3), 0.01, 0.85, 1, 0.4, true),
  ];
  return {
    meshes: [...body, ...puffs, ...table].map((x) => x.mesh),
    set(t: number, bodyAlpha: number, steamAlpha: number, tableAlpha: number) {
      body.forEach((x) => x.set(t, bodyAlpha));
      puffs.forEach((x) => x.set(t, steamAlpha));
      table.forEach((x) => x.set(t, tableAlpha));
    },
  };
}
