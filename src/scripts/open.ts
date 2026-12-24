import type { Lang } from '../content/flavours';
import { site } from '../content/site';
import { t } from '../content/words';

const partsIn = (d: Date) => {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bratislava', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  const day = `${p.year}-${p.month}-${p.day}`;
  return { day, time: `${p.hour}:${p.minute}`, dow: new Date(day + 'T12:00:00Z').getUTCDay() };
};
const shut = (day: string) => site.closed.some((c) => day >= c.from && day <= c.to);
const say = (time: string, lang: Lang) => (lang === 'sk' ? time.replace(':', '.') : time);

/** What to tell visitors about today, always in Košice time. */
export function openStatus(lang: Lang, now = new Date()): { open: boolean; text: string } {
  const a = partsIn(now);
  if (shut(a.day)) return { open: false, text: t(lang, 'open.holiday') };
  const h = site.hours[a.dow];
  if (h && a.time < h[0]) return { open: false, text: t(lang, 'open.later', { t: say(h[0], lang) }) };
  if (h && a.time < h[1]) return { open: true, text: t(lang, 'open.now', { t: say(h[1], lang) }) };
  const b = partsIn(new Date(now.getTime() + 864e5)), n = site.hours[b.dow];
  if (n && !shut(b.day)) return { open: false, text: t(lang, 'open.done', { t: say(n[0], lang) }) };
  return { open: false, text: t(lang, 'open.doneOnly') };
}
