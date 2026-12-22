'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/** history.state key for the rows' sideways positions on that page. */
const KEY = 'row_places';
/** Rows mark themselves with `data-row-place="<name unique on the page>"`. */
const ROWS = '[data-row-place]';

/**
 * Sideways rows keep their place when you come back. Following a link notes how far each
 * marked row was scrolled, on that history entry; Back brings the page up again and this puts
 * the rows where they were. Arriving any other way starts them at the beginning, as before.
 */
export default function RowPlaces() {
  const pathname = usePathname();

  useEffect(() => {
    const note = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.('a[href]');
      if (!a || (a as HTMLAnchorElement).target === '_blank') return;
      const places: Record<string, number> = {};
      document.querySelectorAll<HTMLElement>(ROWS).forEach(el => {
        if (el.scrollLeft > 0) places[el.dataset.rowPlace!] = Math.round(el.scrollLeft);
      });
      window.history.replaceState({ ...window.history.state, [KEY]: places }, '');
    };
    document.addEventListener('click', note, true);
    return () => document.removeEventListener('click', note, true);
  }, []);

  useEffect(() => {
    const places = window.history.state?.[KEY] as Record<string, number> | undefined;
    if (!places || !Object.keys(places).length) return;
    // Rows can arrive a moment after the page (fetched or streamed in): keep trying briefly.
    const left = new Map(Object.entries(places));
    let frame = 0;
    let tries = 0;
    const apply = () => {
      for (const [name, x] of left) {
        const el = document.querySelector<HTMLElement>(`[data-row-place="${CSS.escape(name)}"]`);
        if (!el || el.scrollWidth - el.clientWidth < x) continue;
        el.scrollTo({ left: x, behavior: 'instant' });
        left.delete(name);
      }
      if (left.size && ++tries < 90) frame = requestAnimationFrame(apply);
    };
    apply();
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return null;
}
