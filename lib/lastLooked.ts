/**
 * "New since you last looked", for anyone browsing the owner's vault who isn't the owner.
 * The browser keeps when the vault was last opened. A visit starts after an hour away; within a
 * visit the line holds still, so a reload doesn't wipe the "new" marks you haven't read yet.
 */
const KEY = 'vault_last_looked';
const VISIT_GAP_MS = 60 * 60 * 1000;

interface Looked { last: number; prev: number }

function read(): Looked | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Looked | null;
    return v && typeof v.last === 'number' && typeof v.prev === 'number' ? v : null;
  } catch {
    return null;
  }
}

let cutoffThisLoad: number | null | undefined;

/** Films added after this are new to you. Null on a first visit (nothing to compare). Fixed per page load. */
export function freshCutoff(): number | null {
  if (cutoffThisLoad !== undefined) return cutoffThisLoad;
  const v = read();
  cutoffThisLoad = !v ? null : Date.now() - v.last > VISIT_GAP_MS ? v.last : v.prev;
  return cutoffThisLoad;
}

/** Note this look at the vault. */
export function noteLook() {
  const v = read(), now = Date.now();
  const next: Looked = !v ? { last: now, prev: now }
    : now - v.last > VISIT_GAP_MS ? { last: now, prev: v.last }
    : { last: now, prev: v.prev };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
}
