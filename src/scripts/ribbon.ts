import { $, $$, calm } from './store';

type P = [number, number];

/** The strip of dough that runs from photo to photo and rolls itself up at the end. */
export function ribbon() {
  const svg = $<SVGSVGElement>('#ribbon'), line = $('#line'), nest = $('#nest');
  const strokes = ([['#b98246', 1], ['#efcd9c', 0.88], ['#7a3c14', 0.17]] as [string, number][]).map(([c, w]) => {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    for (const [k, v] of Object.entries({ fill: 'none', stroke: c, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) p.setAttribute(k, v);
    svg.append(p);
    return { p, w };
  });
  let length = 0, spiralFrom = 0, reach: { y: number; l: number }[] = [], nestY = 0, height = 0, shown = -1;

  const build = () => {
    const o = line.getBoundingClientRect(), W = o.width, wide = innerWidth <= 760 ? 30 : innerWidth <= 1100 ? 40 : 52;
    const photos = $$('.step img').map((im) => im.getBoundingClientRect()), n = nest.getBoundingClientRect();
    const stops: P[] = photos.map((r) => [r.left - o.left + r.width / 2, r.top - o.top + r.height / 2]);
    const cx = n.left - o.left + n.width / 2, cy = n.top - o.top + n.height / 2, R = n.width / 2 - wide / 2, turns = R / wide, a0 = -Math.PI / 2;
    nestY = cy; height = o.height;
    stops.push([cx + Math.cos(a0) * R, cy + Math.sin(a0) * R]);

    // the whole strip as short straight pieces, measured here so the browser does not have to
    const pts: P[] = [[stops[0][0], stops[0][1] - photos[0].height / 2 - wide * 0.9], stops[0]];
    for (let i = 0; i < stops.length - 1; i++) {
      // straight down out of one photo and straight down into the next, so it swings only in the gap between them
      const a = stops[i], d = stops[i + 1], dy = d[1] - a[1], last = i === stops.length - 2;
      const b: P = [a[0], a[1] + dy * 0.6], c: P = last ? [d[0] + W * 0.24, d[1]] : [d[0], d[1] - dy * 0.6]; // the last stretch arrives flat, ready to wind up
      for (let k = 1; k <= 22; k++) {
        const t = k / 22, u = 1 - t, f = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
        pts.push([f[0] * a[0] + f[1] * b[0] + f[2] * c[0] + f[3] * d[0], f[0] * a[1] + f[1] * b[1] + f[2] * c[1] + f[3] * d[1]]);
      }
    }
    const flat = pts.length;
    for (let i = 1, N = Math.ceil(turns * 30); i <= N; i++) {
      const t = i / N, a = a0 - t * turns * Math.PI * 2, r = R * (1 - t) + wide * 0.12 * Math.min(1, t * 6);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    reach = []; length = 0;
    let low = -1e9;
    pts.forEach((p, i) => {
      if (i) length += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      if (i < flat) { low = Math.max(low, p[1]); reach.push({ y: low, l: length }); spiralFrom = length; }
    });
    const d = 'M' + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L');
    svg.setAttribute('viewBox', `0 0 ${W} ${o.height}`);
    for (const s of strokes) {
      s.p.setAttribute('d', d); s.p.setAttribute('pathLength', length.toFixed(1)); s.p.setAttribute('stroke-width', String(wide * s.w));
      s.p.setAttribute('stroke-dasharray', `${length.toFixed(1)} ${(length + 90).toFixed(1)}`);
    }
    shown = -1; draw();
  };

  const draw = () => {
    const top = line.getBoundingClientRect().top;
    if (shown >= 0 && (top > innerHeight * 1.2 || top + height < -innerHeight * 0.2)) return; // not on screen
    const eye = innerHeight * 0.74 - top;
    let l = 0;
    if (calm) l = length;
    else {
      const i = reach.findIndex((r) => r.y > eye);
      if (i > 0) { const p = reach[i - 1], q = reach[i]; l = p.l + (q.l - p.l) * Math.min(1, (eye - p.y) / (q.y - p.y || 1)); }
      if (i < 0) l = spiralFrom + (length - spiralFrom) * Math.min(1, Math.max(0, (innerHeight * 0.86 - (top + nestY)) / (innerHeight * 0.42)));
    }
    if (Math.abs(l - shown) < 1) return;
    shown = l;
    for (const s of strokes) { s.p.setAttribute('stroke-dashoffset', (length - l).toFixed(1)); s.p.style.visibility = l < 1 ? 'hidden' : ''; }
  };
  let queued = false;
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } }, { passive: true });
  new ResizeObserver(build).observe(line); // also runs once right away
}
