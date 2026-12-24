'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { flushSync } from 'react-dom';

const KEY = 'vault_grid_cols';
const MIN = 2, MAX = 4, PHONE_DEFAULT = 3;

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
const read = (): number | null => {
  try {
    const n = Number(localStorage.getItem(KEY));
    return n >= MIN && n <= MAX ? n : null;
  } catch { return null; }
};

/**
 * On a phone, pinch the Vault grid to fit more or fewer posters on a row (2, 3 or 4),
 * like a photo gallery; remembered on this device. Returns the chosen count (null until one
 * is chosen or before hydration: the CSS default applies) and a short-lived hint to show.
 */
export function useGridPinch(area: RefObject<HTMLElement | null>): { cols: number | null; hint: number | null } {
  const cols = useSyncExternalStore(subscribe, read, () => null);
  const [hint, setHint] = useState<number | null>(null);
  const hintTimer = useRef(0);

  const choose = useCallback((next: number, x: number, y: number) => {
    // The poster between your fingers stays where it was; everything else moves around it.
    // Found now: once a view transition has begun, the page can't be hit-tested reliably.
    const anchor = document.elementFromPoint(x, y)?.closest<HTMLElement>('.movie-card-item');
    const before = anchor?.getBoundingClientRect().top;
    const apply = () => {
      try { localStorage.setItem(KEY, String(next)); } catch { /* storage blocked */ }
      // Now, not on React's next tick: the view transition snapshots the page right after this.
      flushSync(() => listeners.forEach(fn => fn()));
      if (anchor?.isConnected && before !== undefined) window.scrollBy(0, anchor.getBoundingClientRect().top - before);
    };
    // The posters glide to their new places where the browser can animate it.
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (doc.startViewTransition && !reduce) doc.startViewTransition(apply); else apply();
    navigator.vibrate?.(6);
    setHint(next);
    clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => setHint(null), 900);
  }, []);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const phone = window.matchMedia('(max-width: 640px)');
    let start = 0, startCols = PHONE_DEFAULT, stepped = false;
    const gap = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const begin = (e: TouchEvent) => {
      if (!phone.matches || e.touches.length !== 2) return;
      start = gap(e.touches);
      startCols = read() ?? PHONE_DEFAULT;
      stepped = false;
    };
    const move = (e: TouchEvent) => {
      if (!start || e.touches.length !== 2) return;
      e.preventDefault();                     // the grid's pinch, not the page zoom
      if (stepped) return;
      const ratio = gap(e.touches) / start;
      // Spread the fingers: bigger posters, fewer to a row. Pinch them: more to a row.
      const next = ratio > 1.3 ? startCols - 1 : ratio < 0.75 ? startCols + 1 : startCols;
      if (next !== startCols && next >= MIN && next <= MAX) {
        stepped = true;
        const t = e.touches;
        choose(next, (t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2);
      }
    };
    const end = (e: TouchEvent) => { if (e.touches.length < 2) start = 0; };
    el.addEventListener('touchstart', begin, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    return () => {
      el.removeEventListener('touchstart', begin);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
      clearTimeout(hintTimer.current);
    };
  }, [area, choose]);

  return { cols, hint };
}
