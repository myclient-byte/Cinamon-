import { flavours, type Lang } from '../content/flavours';

export type Item = { id: string; hearts: boolean };
type State = { lang: Lang; size: number; items: Item[] };
const KEY = 'cinnamon-dream-box';
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') as { size: number; items: Item[] } | null; } catch { return null; } })();
const validSize = saved && [4, 6, 9].includes(saved.size) ? saved.size : 6;
const known = new Set(flavours.map((f) => f.id));
export const state: State = {
  lang: document.documentElement.lang === 'en' ? 'en' : 'sk',
  size: validSize,
  items: Array.isArray(saved?.items)
    ? saved.items.filter((it): it is Item => !!it && typeof it.id === 'string' && known.has(it.id)).slice(0, validSize).map((it) => ({ id: it.id, hearts: Boolean(it.hearts) }))
    : [],
};
const subs = new Set<() => void>();
export const onChange = (f: () => void) => { subs.add(f); };
export const changed = () => {
  try { localStorage.setItem(KEY, JSON.stringify({ size: state.size, items: state.items })); } catch { /* private window: the box just will not be remembered */ }
  subs.forEach((f) => f());
};
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const small = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
// the same two rules as in site.css: one column on phones and upright tablets, side by side on a phone lying on its side
const upright = matchMedia('(max-width: 760px), (max-width: 1100px) and (max-aspect-ratio: 1/1)');
const sideways = matchMedia('(max-width: 960px) and (max-height: 620px) and (min-aspect-ratio: 11/10)');
export const isSideways = () => sideways.matches;
export const isStacked = () => upright.matches && !sideways.matches;
/** no 3D when the visitor asked to save data, or the phone has almost no memory */
const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
export const has3d = !nav.connection?.saveData && !(nav.deviceMemory && nav.deviceMemory < 1) && (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
export const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
export const $$ = <T extends Element = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
