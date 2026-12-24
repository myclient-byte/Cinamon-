import { flavourById } from '../content/flavours';
import { price, t, type Key } from '../content/words';
import { openStatus } from './open';
import { $$, changed, onChange, state } from './store';

export function writeOpen() {
  const s = openStatus(state.lang);
  $$('[data-open]').forEach((e) => { e.textContent = s.text; e.classList.toggle('yes', s.open); });
}
function apply() {
  const l = state.lang;
  document.documentElement.lang = l;
  document.title = t(l, 'meta.title');
  $$('[data-t]').forEach((e) => { e.textContent = t(l, e.dataset.t as Key); });
  $$('[data-t-aria]').forEach((e) => e.setAttribute('aria-label', t(l, e.dataset.tAria as Key)));
  $$('[data-t-alt]').forEach((e) => e.setAttribute('alt', t(l, e.dataset.tAlt as Key)));
  $$('[data-fn]').forEach((e) => { e.textContent = flavourById(e.dataset.fn!).name[l]; });
  $$('[data-price]').forEach((e) => { e.textContent = price(l, +e.dataset.price!); });
  $$('[data-add]').forEach((e) => e.setAttribute('aria-label', t(l, 'box.putin', { x: flavourById(e.dataset.add!).name[l] })));
  $$<HTMLAnchorElement>('[data-menu]').forEach((e) => { e.href = l === 'sk' ? '/menu/' : '/en/menu/'; });
  $$<HTMLAnchorElement>('[data-lang-switch]').forEach((e) => { e.href = l === 'sk' ? '/en/' : '/'; });
  writeOpen();
}
/** Swaps the words in place, so the 3D roll and the filled box stay as they are. */
export function language() {
  writeOpen();
  setInterval(writeOpen, 60_000);
  $$<HTMLAnchorElement>('[data-lang-switch]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    state.lang = state.lang === 'sk' ? 'en' : 'sk';
    changed();
    if (/^\/(en\/)?$/.test(location.pathname)) history.replaceState(null, '', (state.lang === 'sk' ? '/' : '/en/') + location.hash);
  }));
  let last = state.lang;
  onChange(() => { if (state.lang !== last) { last = state.lang; apply(); } });
}
