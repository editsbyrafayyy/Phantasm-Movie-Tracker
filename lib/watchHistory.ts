'use client';

import { useSyncExternalStore } from 'react';

/**
 * Read side of the watch history the player page keeps in localStorage (`vault_watch_history`,
 * written by VideoPlayerClient and WatchProgressTracker). Entries are keyed by the film's TMDB id,
 * or its IMDb id when there's no TMDB id. Parsed once per change and shared by every reader.
 */
export type HistoryEntry = {
  id: string;
  /** Set by the player page when it knows the title. */
  title?: string;
  type?: string;
  progress?: number;   // 0–100; for a show, of the episode in `season`/`episode`
  completed?: boolean;
  season?: number;
  episode?: number;
  watchedAt?: number;
};

const KEY = 'vault_watch_history';
const EMPTY: ReadonlyMap<string, HistoryEntry> = new Map();
let raw: string | null | undefined;
let map: ReadonlyMap<string, HistoryEntry> = EMPTY;

function snapshot(): ReadonlyMap<string, HistoryEntry> {
  let next: string | null = null;
  try { next = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  if (next !== raw) {
    raw = next;
    const m = new Map<string, HistoryEntry>();
    try {
      const list = JSON.parse(next ?? '[]');
      if (Array.isArray(list)) for (const e of list) if (e && e.id != null) m.set(String(e.id), e);
    } catch { /* malformed — treat as empty */ }
    map = m;
  }
  return map;
}

// One shared timer for live readers (the player page), so progress shows up while you watch.
const live = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
function tick() { if (document.visibilityState === 'visible') live.forEach(cb => cb()); }

// One storage and one focus listener for every reader (a grid can hold dozens of posters).
const readers = new Set<() => void>();
const callAll = () => readers.forEach(cb => cb());
const onStorage = (e: StorageEvent) => { if (!e.key || e.key === KEY) callAll(); };

function subscriber(isLive: boolean) {
  return (cb: () => void) => {
    if (readers.size === 0) {
      window.addEventListener('storage', onStorage);
      window.addEventListener('focus', callAll);
    }
    readers.add(cb);
    if (isLive) {
      live.add(cb);
      timer ??= setInterval(tick, 3000);
    }
    return () => {
      readers.delete(cb);
      if (readers.size === 0) {
        window.removeEventListener('storage', onStorage);
        window.removeEventListener('focus', callAll);
      }
      if (live.delete(cb) && live.size === 0 && timer) { clearInterval(timer); timer = undefined; }
    };
  };
}
const quiet = subscriber(false);
const watching = subscriber(true);

/** Every history entry by id. `live` keeps checking while the page is open. */
export function useWatchHistory(isLive = false): ReadonlyMap<string, HistoryEntry> {
  return useSyncExternalStore(isLive ? watching : quiet, snapshot, () => EMPTY);
}

/** The entry for the first id that has one. */
export function entryFor(history: ReadonlyMap<string, HistoryEntry>, ids: (string | number | null | undefined)[]) {
  for (const id of ids) if (id != null && id !== '') { const e = history.get(String(id)); if (e) return e; }
  return undefined;
}

/** How far into a film you are, when it's worth offering to resume: started, not finished. */
export function resumeAt(e: HistoryEntry | undefined): number | null {
  if (!e || e.completed || typeof e.progress !== 'number') return null;
  return e.progress >= 3 && e.progress < 90 ? Math.round(e.progress) : null;
}
