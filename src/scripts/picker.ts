import { flavourById, FIRST_FLAVOUR, type Flavour } from '../content/flavours';
import { price, t } from '../content/words';
import type { Stage } from '../three/stage';
import { $, $$, calm, changed, has3d, isSideways, isStacked, onChange, small, state } from './store';

export async function picker() {
  let now = flavourById(FIRST_FLAVOUR), stage: Stage | null = null;
  const wrap = $('#stage'), canvas = $<HTMLCanvasElement>('#roll'), still = $<HTMLImageElement>('#still');
  const hero = $('.hero'), pick = $('.picker'), a = $('#spot-hero'), b = $('#spot-pick'), info = $('.pick-info');
  const papers = $$('.paper');

  /* ---- words ---- */
  const write = () => {
    const l = state.lang;
    $('#pick-name').textContent = now.name[l];
    $('#pick-price').textContent = price(l, now.price);
    $('#pick-tag').textContent = now.popular ? t(l, 'pick.popular') : now.winter ? t(l, 'pick.winter') : '';
    $('#pick-text').textContent = now.text[l];
    const n = state.items.length, full = n >= state.size;
    $('#pick-count').hidden = !n;
    $('#pick-count').textContent = !n ? '' : full ? t(l, 'pick.full') : t(l, 'pick.added', { n, m: state.size });
    ($('#add') as HTMLButtonElement).hidden = full;
    $('#bar-count').textContent = n ? `${n}/${state.size}` : '';
  };
  onChange(write); write();

  /* ---- colour of the page spreads from under the roll ---- */
  let wipe: Animation | null = null;
  const recolour = (f: Flavour) => {
    const [flat, next] = papers, r = pick.getBoundingClientRect(), s = b.getBoundingClientRect();
    const x = s.left - r.left + s.width / 2, y = s.top - r.top + s.height * 0.62;
    const done = () => { flat.style.background = f.paper; next.style.visibility = 'hidden'; };
    wrap.style.setProperty('--ink', f.ink); wrap.style.setProperty('--paper', f.paper);
    document.documentElement.style.setProperty('--paper', f.paper);
    if (calm) return done();
    wipe?.finish();
    next.style.background = f.paper; next.style.visibility = 'visible';
    const far = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
    const run = (wipe = next.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 750, easing: 'cubic-bezier(.5,0,.3,1)' }));
    run.onfinish = () => { if (wipe === run) done(); else flat.style.background = f.paper; };
  };
  papers[0].style.background = now.paper;

  const picture = () => `/img/rolls/${now.id}.webp`;
  const choose = (id: string) => {
    const f = flavourById(id);
    if (f === now) return;
    now = f; write();
    if (stage) stage.show(f, () => recolour(f)); else { if (!still.hidden) still.src = picture(); recolour(f); }
  };
  const mark = () => $$<HTMLInputElement>('input[name=glaze]').forEach((i) => i.parentElement!.classList.toggle('on', i.checked));
  mark();
  $$<HTMLInputElement>('input[name=glaze]').forEach((i) => i.addEventListener('change', () => {
    choose(i.value); mark();
    const l = i.closest('label')!, row = l.parentElement!;
    row.scrollTo({ left: l.offsetLeft - (row.clientWidth - l.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' });
  }));
  { const l = $('input[name=glaze]:checked').closest('label')!, row = l.parentElement!; row.scrollLeft = l.offsetLeft - (row.clientWidth - l.offsetWidth) / 2; }
  $('#add').addEventListener('click', () => { if (state.items.length < state.size) { state.items.push({ id: now.id, hearts: false }); changed(); } });

  /* ---- where the roll stands: it stays on screen while the blackboard scrolls away and the glaze arrives ---- */
  const at = { hx: 0, hy: 0, hs: 0, px: 0, py: 0, ps: 0, heroH: 1, top: 0 };
  const measure = () => {
    const w = wrap.getBoundingClientRect(), h = hero.getBoundingClientRect(), p = pick.getBoundingClientRect();
    const r1 = a.getBoundingClientRect(), r2 = b.getBoundingClientRect(), phone = isStacked(), side = isSideways(), rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    // room for the steam above and the chalk table below
    at.hs = Math.min(r1.width * (phone ? 0.74 : 0.86), (r1.height * (phone ? 0.94 : 0.82)) / 1.02, 47 * rem);
    at.hx = r1.left + r1.width / 2; at.hy = r1.top - h.top + r1.height * (phone ? 0.58 : 0.54);
    at.ps = Math.min(r2.width * (phone ? 0.86 : 0.94), r2.height * (phone ? 1.12 : side ? 1.08 : 0.96), 44 * rem);
    at.px = r2.left + r2.width / 2; at.py = r2.top - p.top + r2.height * 0.53;
    at.heroH = h.height; at.top = w.top + scrollY;
  };
  // on one column the words would slide over the roll on the way in, so they fade in once it has made room
  const fade = () => { const k = (scrollY - at.top) / at.heroH; if (k < 1.3) info.style.opacity = isStacked() ? String(Math.min(1, Math.max(0, (k - 0.62) * 3.2))) : ''; };
  addEventListener('scroll', fade, { passive: true });
  const ease = (x: number) => x * x * (3 - 2 * x);
  const spot = () => {
    const y = scrollY - at.top, k = Math.min(1, Math.max(0, y / at.heroH)), e = ease(k);
    const pinned = canvas.getBoundingClientRect().top;
    const before = at.hy + (at.py - at.hy) * e - (y < 0 ? y : 0);
    const yy = k < 1 ? before : at.py - (y - at.heroH);
    return { x: at.hx + (at.px - at.hx) * e, y: yy - (y < 0 ? pinned : k < 1 ? 0 : pinned), size: at.hs + (at.ps - at.hs) * e, chalk: Math.max(0, 1 - k * 1.7) };
  };

  // the painted picture stands in wherever 3D is not possible
  const showStill = () => {
    still.src = picture(); still.hidden = false;
    const copy = still.cloneNode() as HTMLImageElement; copy.id = ''; copy.alt = ''; b.append(copy);
    new MutationObserver(() => { copy.src = still.src; }).observe(still, { attributes: true, attributeFilter: ['src'] });
  };
  if (!has3d) return showStill();
  measure(); fade();
  new ResizeObserver(() => { measure(); fade(); stage?.wake(); }).observe(wrap);
  new ResizeObserver(() => { measure(); stage?.wake(); }).observe(info);
  document.fonts?.ready.then(() => { measure(); stage?.wake(); });
  // the words and buttons are on screen first, then the heavy part
  await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0)));
  try {
    const { createStage } = await import('../three/stage'), first = now;
    stage = await createStage({ canvas, first, spot, small, still: calm, onReady: () => canvas.classList.add('on') });
    if (now !== first) { const f = now, st = stage; st.show(f, () => recolour(f)); } // someone was quicker than the 3D
    if (location.hostname === 'localhost') (window as unknown as { __stage: Stage }).__stage = stage; // for testing
  } catch (e) { console.error(e); showStill(); return; }

  let last: PointerEvent | null = null;
  b.addEventListener('pointerdown', (e) => { last = e; stage!.grab(); b.setPointerCapture(e.pointerId); });
  b.addEventListener('pointermove', (e) => { if (last) { stage!.turn(e.clientX - last.clientX, e.pointerType === 'mouse' ? e.clientY - last.clientY : 0); last = e; } });
  const drop = () => { if (last) { last = null; stage!.release(); } };
  b.addEventListener('pointerup', drop); b.addEventListener('pointercancel', drop);
}
