import { $, $$ } from './store';

const KEY = 'cinnamon-dream-sheet', PAPER = '#fffdf7';
export function colouring() {
  const svg = $<SVGSVGElement>('#sheet'), parts = $$<SVGElement>('#sheet [data-r]');
  const paint = (p: SVGElement, c: string) => { p.setAttribute('fill', c); if (c === PAPER) p.removeAttribute('filter'); else p.setAttribute('filter', 'url(#wax)'); };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(parts.map((p) => [p.dataset.r, p.getAttribute('fill')])))); } catch { /* not remembered */ } };
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? '{}'); parts.forEach((p) => { const c = s[p.dataset.r!]; if (c) paint(p, c); }); } catch { /* start blank */ }
  $$<HTMLInputElement>('input[name=pen]').forEach((p, _, all) => p.addEventListener('change', () => all.forEach((x) => x.parentElement!.classList.toggle('on', x.checked))));
  const pen = () => $<HTMLInputElement>('input[name=pen]:checked').value;
  parts.forEach((p) => p.addEventListener('click', () => {
    const c = pen(); // the same crayon twice rubs it out
    paint(p, p.getAttribute('fill') === c ? PAPER : c); save();
  }));
  $('#reset').addEventListener('click', () => { parts.forEach((p) => paint(p, PAPER)); save(); });
  $('#save').addEventListener('click', () => {
    const copy = svg.cloneNode(true) as SVGSVGElement; copy.setAttribute('width', '1280'); copy.setAttribute('height', '1520');
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = 1280; c.height = 1520;
      const x = c.getContext('2d')!; x.fillStyle = PAPER; x.fillRect(0, 0, 1280, 1520); x.drawImage(im, 0, 0, 1280, 1520);
      const a = Object.assign(document.createElement('a'), { download: 'osie-hniezdo.png', href: c.toDataURL('image/png') });
      document.body.append(a); a.click(); a.remove();
    };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy));
  });
}
