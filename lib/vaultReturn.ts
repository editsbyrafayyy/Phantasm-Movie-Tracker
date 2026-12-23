/**
 * Puts you back where you were in the vault. Opening a film notes the filters, how far the
 * list had loaded and the scroll position; coming back (the browser's Back or the page's own
 * back button) restores them. Arriving any other way starts at the top.
 */
const KEY = 'vault_return';

export interface VaultPlace { query: string; limit: number; y: number }

let returningAt = -Infinity;
/** Call before the page's own back button goes to the vault. */
export const markReturn = () => { returningAt = performance.now(); };

export function savePlace(place: VaultPlace) {
  // On this history entry too: the browser's Back brings it straight back, whereas a popstate
  // listener hears about it only after the page has been drawn again.
  window.history.replaceState({ ...window.history.state, [KEY]: place }, '');
  try { sessionStorage.setItem(KEY, JSON.stringify(place)); } catch { /* storage blocked */ }
}
export function readPlace(): VaultPlace | null {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as VaultPlace | null; } catch { return null; }
}
/** The saved place, only when this visit is a return to that same filtered list. */
export function returnPlace(query: string): VaultPlace | null {
  const place = (window.history.state?.[KEY] as VaultPlace | undefined)
    ?? (performance.now() - returningAt < 8000 ? readPlace() : null);
  return place?.query === query ? place : null;
}
export const vaultHref = (query: string) => (query ? `/vault?${query}` : '/vault');

/**
 * The films in the order the vault showed them, noted as one is opened, so the film page can
 * step to the next or previous one in that same list ("12 of 33").
 */
const SEQ_KEY = 'vault_sequence';
export interface VaultSequence { query: string; films: { id: string; title: string }[] }

export function saveSequence(seq: VaultSequence) {
  try { sessionStorage.setItem(SEQ_KEY, JSON.stringify(seq)); } catch { /* storage blocked */ }
}
/** Raw, so it can be a stable snapshot for useSyncExternalStore. */
export function readSequenceRaw(): string | null {
  try { return sessionStorage.getItem(SEQ_KEY); } catch { return null; }
}
