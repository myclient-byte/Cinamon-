import { flavourById, flavours } from '../content/flavours';
import { price, t } from '../content/words';
import type { BoxView } from '../three/box';
import { $, $$, calm, changed, has3d, isStacked, onChange, small, state } from './store';

export function box() {
  let view: BoxView | null = null, shut = false, fallback = !has3d;
  const canvas = $<HTMLCanvasElement>('#box'), list = $('#box-list'), flat = $('#box-flat');
  const closeBtn = $<HTMLButtonElement>('#close-box'), slip = $('#slip'), build = $('#box-build');

  const order = () => {
    const l = state.lang, count = new Map<string, number>();
    for (const i of state.items) { const k = flavourById(i.id).name[l] + (i.hearts ? ' ' + t(l, 'box.hearts') : ''); count.set(k, (count.get(k) ?? 0) + 1); }
    const sum = state.items.reduce((s, i) => s + flavourById(i.id).price, 0);
    return { sum, text: [t(l, 'box.hello', { n: state.size }), ...[...count].map(([k, n]) => `${n}× ${k}`), `${t(l, 'box.total')} ${price(l, sum)}`].join('\n') };
  };
  const remove = (i: number) => { if (shut || !state.items[i]) return; state.items.splice(i, 1); changed(); };

  const render = () => {
    const l = state.lang, left = state.size - state.items.length, o = order();
    $('#total').textContent = price(l, o.sum);
    $('#order').textContent = o.text;
    closeBtn.disabled = left > 0;
    closeBtn.textContent = left > 0 ? t(l, 'box.left', { n: left }) : t(l, 'box.close');
    $<HTMLInputElement>(`input[name=size][value="${state.size}"]`).checked = true;
    list.replaceChildren(...(state.items.length ? state.items.map((it, i) => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.textContent = t(l, 'box.remove', { x: flavourById(it.id).name[l] }); b.onclick = () => remove(i); li.append(b); return li;
    }) : [Object.assign(document.createElement('li'), { textContent: t(l, 'box.nothing') })]));
    if (view) view.fill(Array.from({ length: state.size }, (_, i) => { const it = state.items[i]; return it ? { flavour: flavourById(it.id), hearts: it.hearts } : null; }));
    if (fallback) flat.replaceChildren(...Array.from({ length: state.size }, (_, i) => {
      const li = document.createElement('li'), it = state.items[i];
      if (it) { const im = new Image(); im.src = `/img/rolls/${it.id}-s.webp`; im.alt = ''; li.append(im); li.onclick = () => remove(i); }
      return li;
    }));
  };
  const reopen = () => { if (!shut) return; shut = false; slip.hidden = true; build.hidden = false; view?.open(); };

  $$('[data-add]').forEach((b) => b.addEventListener('click', () => { if (state.items.length < state.size) { state.items.push({ id: b.dataset.add!, hearts: false }); changed(); } }));
  $$<HTMLInputElement>('input[name=size]').forEach((r) => r.addEventListener('change', () => { state.size = +r.value; state.items = state.items.slice(0, state.size); view?.setSize(state.size); changed(); }));
  const shuffle = <T,>(a: T[]) => a.map((x) => [Math.random(), x] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const refill = (items: typeof state.items) => { state.items = items; view?.setSize(state.size); changed(); };
  $('#mix').addEventListener('click', () => refill(shuffle(flavours).slice(0, state.size).map((f) => ({ id: f.id, hearts: false }))));
  $('#love').addEventListener('click', () => refill(Array.from({ length: state.size }, (_, i) => ({ id: ['biela-cokolada-ovocie', 'cokolada'][(i + (state.size === 4 && i > 1 ? 1 : 0)) % 2], hearts: true }))));
  $('#empty').addEventListener('click', () => { state.items = []; changed(); });
  closeBtn.addEventListener('click', () => {
    shut = true;
    const done = () => { build.hidden = true; slip.hidden = false; slip.focus({ preventScroll: true }); if (isStacked()) $('.box-view').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); };
    if (view) { view.close(); setTimeout(done, calm ? 0 : 900); if (isStacked()) $('.box-view').scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); } else done();
  });
  $('#reopen').addEventListener('click', reopen);
  $('#copy').addEventListener('click', async () => {
    const b = $('#copy'), text = order().text;
    try { await navigator.clipboard.writeText(text); }
    catch { const a = Object.assign(document.createElement('textarea'), { value: text }); document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
    b.textContent = t(state.lang, 'box.copied'); setTimeout(() => { b.textContent = t(state.lang, 'box.copy'); }, 1800);
  });
  let count = state.items.length;
  onChange(() => { if (shut && state.items.length !== count) reopen(); count = state.items.length; render(); });
  render();

  const showFlat = () => { fallback = true; canvas.hidden = true; flat.hidden = false; render(); };
  if (fallback) { showFlat(); return; }
  const io = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    try {
      const { createBox } = await import('../three/box');
      await document.fonts?.load('800 78px "Gluten Variable"').catch(() => {});
      const logo = new Image(); logo.src = '/img/logo.webp';
      await logo.decode().catch(() => {});
      view = await createBox({ canvas, small, still: calm, stickerFont: '"Gluten Variable"', logo, onTap: remove });
      if (location.hostname === 'localhost') (window as unknown as { __box: BoxView }).__box = view; // for testing
      view.setSize(state.size); render();
    } catch (err) { console.error(err); showFlat(); }
  }, { rootMargin: '900px' });
  io.observe(canvas);
}
