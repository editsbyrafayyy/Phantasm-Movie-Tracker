/**
 * What this browser showed last time, so loading screens can match the page that's coming: guests,
 * friends and the owner don't get the same boxes. Only ever used to pick a placeholder.
 * Marks <html> with data-member / data-friend / data-shelf / data-empty / data-recent (see .for-* in globals.css).
 */
export const SESSION_HINT_KEY = 'vault_has_session';

const KEYS = { member: SESSION_HINT_KEY, friend: 'vault_friend', shelf: 'vault_shelf', empty: 'vault_empty' } as const;

export function setHint(hint: keyof typeof KEYS, on: boolean) {
  document.documentElement.toggleAttribute(`data-${hint}`, on);
  try { localStorage.setItem(KEYS[hint], String(on)); } catch { /* storage blocked */ }
}

/** Runs in <head>, before anything is painted. */
export const HINT_SCRIPT = `try{var d=document.documentElement,k=${JSON.stringify(KEYS)};for(var h in k)if(localStorage.getItem(k[h])==='true')d.setAttribute('data-'+h,'');if(/(^|; )ph_recent=1/.test(document.cookie))d.setAttribute('data-recent','')}catch(e){}`;
