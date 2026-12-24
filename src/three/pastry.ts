import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, ExtrudeGeometry, IcosahedronGeometry, InstancedMesh,
  Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Object3D, Quaternion, RepeatWrapping, Shape,
  SphereGeometry, BoxGeometry, Vector3, CatmullRomCurve3, TubeGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Flavour, Topping } from '../content/flavours';

/* Everything here is drawn by code: there is no model file to download. */

const TAU = Math.PI * 2;
export const HEIGHT = 0.78;

/* ---------- small helpers ---------- */
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const table = (() => { const r = rng(77); return new Float32Array(4096).map(() => r()); })();
const hash = (x: number, y: number, z: number) => table[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & 4095];
/** value noise, -1 to 1 */
export function noise(x: number, y: number, z = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const f = (t: number) => t * t * (3 - 2 * t);
  const u = f(x - xi), v = f(y - yi), w = f(z - zi);
  let r = 0;
  for (let i = 0; i < 8; i++) {
    const a = i & 1, b = (i >> 1) & 1, c = (i >> 2) & 1;
    r += hash(xi + a, yi + b, zi + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
  }
  return r * 2 - 1;
}

/* ---------- shape of the bun ---------- */
const topAt = (r: number) => HEIGHT * (1 + 0.24 * (1 - r * r));
const bulge = (y: number) => 0.065 * Math.sin(Math.PI * clamp(y / HEIGHT, 0, 1)) - 0.03 * smooth(0.18, 0, y);

const TURNS = 4;
const PITCH = 0.226;
const WALL = 0.212;
const R0 = 1 - WALL - PITCH * TURNS; // inner edge of the strip at the start

const taper = (th: number) => smooth(TURNS * TAU, TURNS * TAU - 0.9, th) * smooth(-0.1, 0.5, th) * 0.92 + 0.08;
const innerAt = (th: number) => Math.max(0.0, R0 + 0.12 * smooth(1.6, 0, th) + (PITCH * th) / TAU);

/** makes the last turn close to round, the way a proofed roll fills its place in the tray */
function rounder(r: number, th: number) {
  let a = th % TAU;
  const lastTurn = (TURNS - 1) * TAU + a;
  const out = innerAt(lastTurn) + WALL * taper(lastTurn);
  const target = mix(out, 1, 0.96);
  const k = r / out;
  return r * (1 + (target / out - 1) * k);
}

const C = {
  crust: new Color('#7a3d15'), gold: new Color('#a9672f'), pale: new Color('#d9ab70'),
  dark: new Color('#3f1a08'), base: new Color('#8a4a1c'),
};

export function doughGeometry(along = 520, detail = 1) {
  const wall = Math.round(7 * detail), arc = Math.round(9 * detail);
  const ring: { a: number; y: number; k: number }[] = [];
  const rho = 0.105;
  for (let i = 0; i <= wall; i++) ring.push({ a: 0, y: i / wall, k: 0 });
  for (let i = 1; i < arc; i++) {
    const t = (i / arc) * Math.PI;
    ring.push({ a: 0.5 - 0.5 * Math.sign(Math.cos(t)) * Math.pow(Math.abs(Math.cos(t)), 0.8), y: 1, k: Math.pow(Math.sin(t), 0.75) });
  }
  for (let i = wall; i >= 0; i--) ring.push({ a: 1, y: i / wall, k: 0 });
  const n = ring.length;
  const pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [];
  const c = new Color(), c2 = new Color();
  let len = 0;
  for (let i = 0; i <= along; i++) {
    const th = (i / along) * TURNS * TAU;
    const inner = innerAt(th), w = WALL * taper(th);
    len += ((TURNS * TAU) / along) * (inner + w / 2);
    for (let j = 0; j < n; j++) {
      const q = ring[j];
      const r0 = inner + w * q.a;
      const r = rounder(r0, th);
      const h = topAt(r) + 0.022 * noise(Math.cos(th) * r * 2.4 + 9, Math.sin(th) * r * 2.4, th * 0.4) - 0.05 * smooth(0.5, 0, th);
      const y = q.y * (h - rho) + q.k * rho;
      const outer = smooth(0.72, 1, r);
      const rr = r + outer * bulge(y) + 0.006 * noise(th * 3, y * 6, 3);
      pos.push(Math.cos(th) * rr, y, Math.sin(th) * rr);
      uv.push(len * 3.4, (j / n) * 5);
      // baked colour: browned crown, paler sides, dark where the cinnamon sits
      const crown = q.k;
      if (crown > 0) {
        c.copy(C.dark).lerp(C.gold, smooth(0.15, 0.75, crown));
        c.lerp(C.crust, smooth(0.8, 1, crown) * (0.45 + 0.35 * noise(th * 2.1, r * 7, 5)));
      } else {
        const v = y / h;
        c.copy(C.pale).lerp(C.gold, smooth(0.5, 0.98, v));
        c.lerp(C.base, smooth(0.24, 0.0, v) * 0.85);
        if (outer < 0.6) c.lerp(C.dark, 0.75);
        c.lerp(c2.copy(C.gold), 0.25 * (noise(th * 3.1, y * 4, 1) + 0.4));
      }
      col.push(c.r, c.g, c.b);
    }
    if (i < along) for (let j = 0; j < n - 1; j++) {
      const a = i * n + j, b = a + n;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** the sticky cinnamon line between the turns */
export function fillingGeometry(along = 380) {
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= along; i++) {
    const th = 0.5 + (i / along) * (TURNS * TAU - 0.9);
    const inner = innerAt(th);
    for (let j = 0; j < 3; j++) {
      const r = rounder(Math.max(0, inner - 0.012 + (j - 1) * 0.05), th);
      const y = topAt(r) - 0.062 + (j === 1 ? 0.016 : -0.03) + 0.008 * noise(th * 4, j);
      pos.push(Math.cos(th) * r, y, Math.sin(th) * r);
    }
    if (i < along) for (let j = 0; j < 2; j++) {
      const a = i * 3 + j, b = a + 3;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ---------- things that lie on top: cream and glaze ---------- */
type P = { r: number; y: number; nr: number; ny: number };
const path: (P & { s: number })[] = (() => {
  const raw: [number, number][] = [];
  const rho = 0.17, edge = 1.0;
  // the rounded shoulder starts at the slope the top already has, so the two join without a crease
  let r0 = edge - rho, a0 = 0;
  for (let i = 0; i < 6; i++) { a0 = Math.atan(0.48 * HEIGHT * r0); r0 = edge - rho + Math.sin(a0) * rho; }
  for (let i = 0; i <= 90; i++) { const r = (i / 90) * r0; raw.push([r, topAt(r) - 0.01]); }
  const yc = topAt(r0) - 0.01 - Math.cos(a0) * rho;
  for (let i = 1; i <= 42; i++) { const t = a0 + (i / 42) * (Math.PI / 2 - a0); raw.push([edge - rho + Math.sin(t) * rho, yc + Math.cos(t) * rho]); }
  for (let i = 1; i <= 72; i++) { const y = yc * (1 - i / 72); raw.push([edge + (bulge(y) - bulge(yc)) * smooth(0, 0.3, yc - y), y]); }
  let s = 0;
  return raw.map(([r, y], i) => {
    const [r1, y1] = raw[Math.max(0, i - 1)], [r2, y2] = raw[Math.min(raw.length - 1, i + 1)];
    if (i) s += Math.hypot(r - r1, y - y1);
    const l = Math.hypot(r2 - r1, y2 - y1) || 1;
    return { r, y, nr: -(y2 - y1) / l, ny: (r2 - r1) / l, s };
  });
})();
export const PATH_LENGTH = path[path.length - 1].s;

function along(s: number): P {
  s = clamp(s, 0, PATH_LENGTH);
  let lo = 0, hi = path.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (path[m].s <= s) lo = m; else hi = m; }
  const a = path[lo], b = path[hi], t = (s - a.s) / (b.s - a.s || 1);
  return { r: mix(a.r, b.r, t), y: mix(a.y, b.y, t), nr: mix(a.nr, b.nr, t), ny: mix(a.ny, b.ny, t) };
}

/**
 * A soft layer lying on the bun. At an angle `phi` it runs from the middle out to `rim`, plus `drip` where it drips.
 * `under` is what it lies on, `body` is its own thickness.
 */
export type Layer = {
  rim: (phi: number) => number;
  drip: (phi: number) => number;
  under: (phi: number, s: number) => number;
  body: (phi: number, s: number) => number;
  bead: number;
  lipWidth: number;
  lift: number;
};

const lip = (d: number, w: number) => { const x = clamp(d / w); return Math.sqrt(1 - (1 - x) * (1 - x)); };

/** reach of a layer when its pour is `g` done: it spreads first, then starts to drip */
const reachOf = (rim: number, drip: number, g: number) =>
  Math.max(0.001, Math.min(PATH_LENGTH - 0.02, rim * (1 - Math.pow(1 - clamp(g / 0.6), 2.2)) + drip * smooth(0.3, 1, g)));

const thickOf = (l: Layer, under: number, body: number, drip: number, d: number) =>
  under + l.lift + body * (1 + l.bead * clamp(drip * 2.6) * Math.exp(-Math.pow((d - 0.05) / 0.085, 2))) * lip(d, l.lipWidth);

export function creamLayer(seed = 1, spiral = false): Layer {
  const o = seed * 7.3;
  // plain cream is spread thinner, so the spiral of the dough still shows through
  if (spiral) return {
    rim: (phi) => 0.97 + 0.12 * noise(Math.cos(phi) * 2.2 + o, Math.sin(phi) * 2.2),
    drip: (phi) => 0.2 * Math.pow(Math.max(0, noise(Math.cos(phi) * 3.3 + o, Math.sin(phi) * 3.3)), 0.8),
    under: () => 0,
    body: (phi, s) => {
      const turn = Math.cos(TAU * (s / PITCH) - phi - 0.6);
      return 0.082 + 0.04 * turn * smooth(0.1, 0.25, s) * smooth(1.05, 0.85, s) + 0.02 * noise(Math.cos(phi) * s * 4 + o, Math.sin(phi) * s * 4);
    },
    bead: 0.4, lipWidth: 0.13, lift: 0,
  };
  return {
    rim: (phi) => 0.98 + 0.15 * noise(Math.cos(phi) * 1.7 + o, Math.sin(phi) * 1.7) + 0.1 * Math.pow(Math.max(0, noise(Math.cos(phi) * 3.1, Math.sin(phi) * 3.1 + o)), 1.2),
    drip: () => 0,
    under: () => 0,
    body: (phi, s) => {
      const x = Math.cos(phi) * s, z = Math.sin(phi) * s;
      const lump = 1 + 0.3 * noise(x * 2.4 + o, z * 2.4) + 0.1 * noise(x * 5.5 + o, z * 5.5);
      // the spiral of the roll still shows as soft waves under the cream and the glaze
      const wave = Math.cos(TAU * (s / 0.27) - phi - 0.6 + 0.5 * noise(x * 2, z * 2, 4));
      const swirl = 0.05 * (0.5 + 0.5 * wave) - 0.03;
      return Math.max(0, 0.125 * lump + 0.09 * Math.exp(-(s * s) / 0.35) + swirl * smooth(1.02, 0.82, s) * smooth(0.05, 0.2, s));
    },
    bead: 0, lipWidth: 0.2, lift: 0,
  };
}

export function glazeLayer(cream: Layer | null, reach: number, drip: number, seed = 1): Layer {
  const rand = rng(seed * 991 + 17);
  const drips: { a: number; w: number; l: number }[] = [];
  const n = 11;
  for (let i = 0; i < n; i++) drips.push({ a: ((i + 0.75 * rand()) / n) * TAU, w: 0.085 + 0.09 * rand(), l: drip * (0.3 + 0.75 * rand()) });
  return {
    rim: (phi) => reach + 0.055 * noise(Math.cos(phi) * 2.6 + seed, Math.sin(phi) * 2.6),
    drip: (phi) => {
      let m = 0;
      for (const d of drips) {
        let x = Math.abs(phi - d.a) % TAU; if (x > Math.PI) x = TAU - x;
        m = Math.max(m, d.l * Math.exp(-Math.pow(x / d.w, 2.2)));
      }
      return m;
    },
    // glaze rolls gently over the edge of the cream instead of falling off it
    under: (phi, s) => (cream ? cream.body(phi, s) * smooth(-0.16, 0.12, cream.rim(phi) - s) : 0) + 0.012,
    body: (phi, s) => 0.036 + 0.01 * noise(Math.cos(phi) * s * 3 + seed, Math.sin(phi) * s * 3),
    bead: 1.15, lipWidth: 0.075, lift: 0,
  };
}

export type Drape = { geometry: BufferGeometry; use: (l: Layer) => void; set: (g: number) => void };

export function drapeGeometry(first: Layer, nPhi = 240, nS = 44): Drape {
  const pos = new Float32Array(nPhi * (nS + 1) * 3);
  const idx: number[] = [];
  for (let i = 0; i < nPhi; i++) for (let j = 0; j < nS; j++) {
    const a = i * (nS + 1) + j, b = ((i + 1) % nPhi) * (nS + 1) + j;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  const nor = new Float32Array(pos.length);
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setIndex(idx);

  // The slow noise is worked out once per layer and looked up while the glaze is moving.
  const M = 72, phis = new Float32Array(nPhi), rim = new Float32Array(nPhi), drip = new Float32Array(nPhi);
  const under = new Float32Array(nPhi * (M + 1)), body = new Float32Array(nPhi * (M + 1));
  // smooth curve through four neighbouring values
  const pick = (a: Float32Array, q: number, m: number, w: number) => {
    const p1 = a[q], p2 = a[q + 1], p0 = m > 0 ? a[q - 1] : p1, p3 = m < M - 1 ? a[q + 2] : p2;
    return p1 + 0.5 * w * (p2 - p0 + w * (2 * p0 - 5 * p1 + 4 * p2 - p3 + w * (3 * (p1 - p2) + p3 - p0)));
  };
  const J = Math.round(nS * 0.56);
  let layer = first;
  const use = (l: Layer) => {
    layer = l;
    // more slices where a drip has a steep side, so its edge stays smooth
    const N = 2048, sum = new Float32Array(N + 1);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU, d = Math.abs(l.drip(a + 0.004) - l.drip(a - 0.004)) / 0.008;
      sum[i + 1] = sum[i] + 1 + Math.min(5, d * 1.1);
    }
    for (let i = 0, k = 0; i < nPhi; i++) {
      const want = (i / nPhi) * sum[N];
      while (sum[k + 1] < want) k++;
      const a = (phis[i] = ((k + (want - sum[k]) / (sum[k + 1] - sum[k])) / N) * TAU);
      rim[i] = l.rim(a); drip[i] = l.drip(a);
      for (let m = 0; m <= M; m++) {
        const s = (m / M) * PATH_LENGTH;
        under[i * (M + 1) + m] = l.under(a, s); body[i * (M + 1) + m] = l.body(a, s);
      }
    }
  };
  const set = (t: number) => {
    let k = 0;
    for (let i = 0; i < nPhi; i++) {
      const c = Math.cos(phis[i]), s0 = Math.sin(phis[i]), L = reachOf(rim[i], drip[i], t);
      for (let j = 0; j <= nS; j++) {
        // rows on top sit at the same distance in every slice, the rest follow the edge down
        const flat = Math.min(0.74, L * 0.8);
        const s = j <= J ? (flat * j) / J : flat + (L - flat) * (1 - Math.pow(1 - (j - J) / (nS - J), 1.45));
        const f = (s / PATH_LENGTH) * M, m = Math.min(M - 1, f | 0), w = f - m, q = i * (M + 1) + m;
        const p = along(s), th = thickOf(layer, pick(under, q, m, w), pick(body, q, m, w), drip[i], L - s);
        const r = p.r + p.nr * th;
        pos[k++] = c * r; pos[k++] = p.y + p.ny * th; pos[k++] = s0 * r;
      }
    }
    g.attributes.position.needsUpdate = true;
    // directions come from the neighbours on the smooth surface, so the shine has no streaks
    const row = (nS + 1) * 3, step = 2;
    for (let i = 0; i < nPhi; i++) {
      const l = ((i - step + nPhi) % nPhi) * row, r = ((i + step) % nPhi) * row, me = i * row;
      for (let j = 0; j <= nS; j++) {
        const o = me + j * 3, q = j * 3;
        if (j === 0) { nor[o] = 0; nor[o + 1] = 1; nor[o + 2] = 0; continue; }
        const a = me + Math.max(0, j - 1) * 3, b = me + Math.min(nS, j + 1) * 3;
        const ux = pos[r + q] - pos[l + q], uy = pos[r + q + 1] - pos[l + q + 1], uz = pos[r + q + 2] - pos[l + q + 2];
        const vx = pos[b] - pos[a], vy = pos[b + 1] - pos[a + 1], vz = pos[b + 2] - pos[a + 2];
        const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, k = 1 / (Math.hypot(x, y, z) || 1);
        nor[o] = x * k; nor[o + 1] = y * k; nor[o + 2] = z * k;
      }
    }
    g.attributes.normal.needsUpdate = true;
  };
  use(first); set(1);
  return { geometry: g, use, set };
}

/** where the lower edge of a finished layer is */
export const edgeAt = (l: Layer, phi: number) => surface(l, phi, reachOf(l.rim(phi), l.drip(phi), 1) - 0.01).p;

/** a point on the finished surface and the direction it faces */
export function surface(layer: Layer, phi: number, s: number, lift = 0) {
  const at = (p: number, q: number) => {
    const dr = layer.drip(p), a = along(q);
    const th = thickOf(layer, layer.under(p, q), layer.body(p, q), dr, reachOf(layer.rim(p), dr, 1) - q) + lift;
    const r = a.r + a.nr * th;
    return new Vector3(Math.cos(p) * r, a.y + a.ny * th, Math.sin(p) * r);
  };
  const e = 0.02, o = at(phi, s);
  const n = at(phi, s + e).sub(o).cross(at(phi + e / Math.max(s, 0.1), s).sub(o)).normalize();
  if (n.y < 0 && s < 0.8) n.negate();
  return { p: o, n };
}

/* ---------- toppings ---------- */
function berryGeometry() {
  const parts: BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    const y = k / 5, rad = Math.sin(Math.PI * (0.16 + 0.7 * (1 - y))) * 0.36, n = Math.max(1, Math.round(rad * 26));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + k * 0.5;
      const s = new SphereGeometry(0.135, 6, 5);
      s.translate(Math.cos(a) * rad, (y - 0.45) * 0.85, Math.sin(a) * rad);
      parts.push(s);
    }
  }
  return mergeGeometries(parts)!;
}
function heartGeometry() {
  const h = new Shape();
  h.moveTo(0, -0.5); h.bezierCurveTo(-0.9, 0.1, -0.45, 0.75, 0, 0.3); h.bezierCurveTo(0.45, 0.75, 0.9, 0.1, 0, -0.5);
  const g = new ExtrudeGeometry(h, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 6 });
  g.rotateX(-Math.PI / 2);
  return g.deleteAttribute('uv');
}
function crumbGeometry() {
  const g = new IcosahedronGeometry(0.55, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + 0.5 * noise(p.getX(i) * 3.3, p.getY(i) * 3.3, p.getZ(i) * 3.3);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}
const shapes: Record<Topping['shape'], () => BufferGeometry> = {
  crumb: crumbGeometry,
  flake: () => new BoxGeometry(1.4, 0.18, 0.5),
  shard: () => new IcosahedronGeometry(0.42, 0),
  seed: () => new IcosahedronGeometry(1, 0),
  berry: berryGeometry,
  heart: heartGeometry,
};

export type Sprinkles = { mesh: InstancedMesh; set: (t: number) => void };

export function sprinkle(top: Topping, layer: Layer, seed: number, density = 1): Sprinkles {
  const count = Math.max(1, Math.round(top.count * (top.shape === 'berry' ? 1 : density)));
  const rough = top.shape === 'berry' ? 0.35 : top.shape === 'seed' ? 0.55 : 0.75;
  const mesh = new InstancedMesh(shapes[top.shape](), new MeshStandardMaterial({ roughness: rough, flatShading: top.shape === 'crumb' || top.shape === 'shard' }), count);
  const r = rng(seed * 131 + top.shape.length * 7 + count);
  const items: { p: Vector3; q: Quaternion; s: number; d: number }[] = [];
  const up = new Vector3(0, 1, 0), c = new Color();
  for (let i = 0; i < count; i++) {
    const phi = r() * TAU;
    const s = top.shape === 'berry' ? (i === 0 ? 0.04 : 0.26 + 0.2 * r()) : Math.sqrt(r()) * 1.02 * (top.spread ?? 0.8);
    const { p, n } = surface(layer, top.shape === 'berry' ? (i / count) * TAU + 0.4 : phi, s, top.shape === 'berry' ? top.size * 0.25 : top.size * 0.12);
    const q = new Quaternion().setFromUnitVectors(up, n);
    q.multiply(new Quaternion().setFromAxisAngle(up, r() * TAU));
    if (top.shape !== 'heart') q.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), (r() - 0.5) * (top.shape === 'berry' ? 1.2 : 2.5)));
    items.push({ p, q, s: top.size * (0.65 + 0.7 * r()), d: r() });
    mesh.setColorAt(i, c.set(top.colors[Math.floor(r() * top.colors.length)]));
  }
  const m = new Matrix4(), sc = new Vector3(), v = new Vector3();
  const set = (t: number) => {
    for (let i = 0; i < count; i++) {
      const it = items[i], k = clamp((t - it.d * 0.55) / 0.45);
      const fall = 1 - k * k;
      v.copy(it.p); v.y += fall * 1.6;
      sc.setScalar(k <= 0 ? 0 : it.s);
      mesh.setMatrixAt(i, m.compose(v, it.q, sc));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  set(1);
  mesh.frustumCulled = false;
  return { mesh, set };
}

/** chocolate lines swung over the top */
export function drizzleGeometry(layer: Layer, seed = 3, steps = 260) {
  const pts: Vector3[] = [], n = 78;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = -0.86 + 1.72 * t, z = 0.84 * Math.sin(t * Math.PI * 7.5) * Math.sqrt(Math.max(0.05, 1 - x * x * 0.95));
    const a = Math.atan2(z * Math.cos(0.5) + x * Math.sin(0.5), x * Math.cos(0.5) - z * Math.sin(0.5));
    pts.push(surface(layer, a, Math.min(1.12, Math.hypot(x, z) * 1.1), 0.012 + 0.004 * noise(i * 0.7, seed)).p);
  }
  return new TubeGeometry(new CatmullRomCurve3(pts), steps, 0.024, 7, false);
}

/* ---------- materials ---------- */
let grain: CanvasTexture | null = null;
export function grainTexture() {
  if (grain) return grain;
  const n = 128, c = document.createElement('canvas');
  c.width = c.height = n;
  const x = c.getContext('2d')!, d = x.createImageData(n, n), r = rng(5);
  const f = new Float32Array(n * n).map(() => r());
  for (let i = 0; i < n * n; i++) {
    // average with the neighbours so the crust has pores, not static
    const px = i % n, py = (i / n) | 0; let s = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) s += f[((py + a + n) % n) * n + ((px + b + n) % n)];
    const v = clamp((s / 9 - 0.5) * 3.4 + 0.5) * 255;
    d.data.set([v, v, v, 255], i * 4);
  }
  x.putImageData(d, 0, 0);
  grain = new CanvasTexture(c);
  grain.wrapS = grain.wrapT = RepeatWrapping;
  return grain;
}

export const doughMaterial = () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, bumpMap: grainTexture(), bumpScale: 0.45, envMapIntensity: 0.9 });
export const fillingMaterial = () => new MeshStandardMaterial({ color: '#2c1006', roughness: 0.3, side: DoubleSide });
export const creamMaterial = (color: string) => new MeshStandardMaterial({ color, roughness: 0.5, envMapIntensity: 1.1, emissive: color, emissiveIntensity: 0.03 });
export const glazeMaterial = (color: string, gloss = 0.9) => new MeshPhysicalMaterial({
  color, roughness: mix(0.42, 0.2, gloss), clearcoat: gloss, clearcoatRoughness: 0.14, envMapIntensity: 1.05,
  emissive: color, emissiveIntensity: 0.05,
});

/* ---------- a finished roll that does not move, for the box ---------- */
let sharedDough: BufferGeometry | null = null, sharedFilling: BufferGeometry | null = null;
const cache = new Map<string, Object3D>();
export function boxedRoll(f: Flavour, opts = { hearts: false }): Object3D {
  const key = f.id + (opts.hearts ? '+h' : '');
  const hit = cache.get(key);
  if (hit) return hit.clone();
  sharedDough ??= doughGeometry(190, 0.6);
  sharedFilling ??= fillingGeometry(140);
  const g = new Object3D();
  g.add(new Mesh(sharedDough, doughMaterial()), new Mesh(sharedFilling, fillingMaterial()));
  const seed = 1 + (key.length % 5);
  const cream = creamLayer(seed, !f.look.glaze);
  let top: Layer = cream;
  if (f.look.cream) g.add(new Mesh(drapeGeometry(cream, 72, 16).geometry, creamMaterial(f.look.cream)));
  if (f.look.glaze) {
    top = glazeLayer(cream, f.look.glaze.reach, f.look.glaze.drip, seed);
    g.add(new Mesh(drapeGeometry(top, 128, 22).geometry, glazeMaterial(f.look.glaze.color, f.look.glaze.gloss)));
  }
  if (f.look.drizzle) g.add(new Mesh(drizzleGeometry(top, 3, 150), glazeMaterial(f.look.drizzle.color)));
  const tops = [...(f.look.toppings ?? [])];
  if (opts.hearts) tops.push({ shape: 'heart', colors: ['#c4122f', '#e2354f'], count: 16, size: 0.12, spread: 0.75 });
  for (const t of tops) g.add(sprinkle(t, top, seed, 0.45).mesh);
  cache.set(key, g);
  return g.clone();
}
