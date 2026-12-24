import { box } from './box';
import { colouring } from './colouring';
import { language } from './language';
import { picker } from './picker';
import { ribbon } from './ribbon';

/**
 * Runs a job when the browser has a quiet moment, so the first screen always comes first.
 * A visitor who is quicker than that never waits: the first touch or key press runs it at once.
 */
const early = ['pointerdown', 'keydown', 'focusin'] as const;
const later = (job: () => void) => {
  let done = false;
  const once = () => { if (done) return; done = true; early.forEach((e) => removeEventListener(e, once, true)); job(); };
  early.forEach((e) => addEventListener(e, once, true));
  if ('requestIdleCallback' in window) requestIdleCallback(once, { timeout: 1200 }); else setTimeout(once, 60);
};

language();
picker();
later(box);
later(ribbon);
later(colouring);
