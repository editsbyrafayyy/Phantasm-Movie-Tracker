'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Horizontal row behaviour shared by the poster rows, tape shelves and the graveyard:
 * arrow buttons, mouse drag, edge fades. Touch uses native scrolling.
 * `contentKey` should change whenever the row's contents do.
 */
export function useRowScroll(contentKey: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(false);
  const [right, setRight] = useState(false);
  const [dragging, setDragging] = useState(false);
  const drag = useRef({ x: 0, from: 0, moved: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setLeft(el.scrollLeft > 4);
    setRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  // ResizeObserver fires once on observe and again whenever the track resizes.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [contentKey, update]);

  const page = (dir: -1 | 1) => {
    const el = ref.current;
    el?.scrollBy({ left: dir * el.clientWidth * 0.75, behavior: 'smooth' });
  };
  const end = () => setDragging(false);

  return {
    ref,
    canLeft: left,
    canRight: right,
    dragging,
    page,
    /** Spread on the scrolling element. */
    trackProps: {
      onScroll: update,
      onMouseDown: (e: React.MouseEvent) => {
        const el = ref.current;
        if (!el || e.button !== 0) return;
        drag.current = { x: e.pageX, from: el.scrollLeft, moved: false };
        setDragging(true);
      },
      onMouseMove: (e: React.MouseEvent) => {
        const el = ref.current;
        if (!dragging || !el) return;
        e.preventDefault();
        const walk = (e.pageX - drag.current.x) * 1.4;
        if (Math.abs(walk) > 4) drag.current.moved = true;
        el.scrollLeft = drag.current.from - walk;
      },
      onMouseUp: end,
      onMouseLeave: end,
      // A drag that ends on a card must not open it.
      onClickCapture: (e: React.MouseEvent) => {
        if (!drag.current.moved) return;
        drag.current.moved = false;
        e.preventDefault();
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();   // or the page-load bar starts and never ends
      },
    },
  };
}

type RowScroll = Pick<ReturnType<typeof useRowScroll>, 'canLeft' | 'canRight' | 'page'>;

export function RowArrows({ row, label }: { row: RowScroll; label: string }) {
  return (
    <div className="category-nav-btns">
      <button type="button" className="category-nav-btn" onClick={() => row.page(-1)} disabled={!row.canLeft} aria-label={`Scroll ${label} left`}>
        <ChevronLeft size={16} aria-hidden="true" />
      </button>
      <button type="button" className="category-nav-btn" onClick={() => row.page(1)} disabled={!row.canRight} aria-label={`Scroll ${label} right`}>
        <ChevronRight size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export const rowFades = (row: Omit<RowScroll, 'page'>) => `${row.canLeft ? ' has-left-fade' : ''}${row.canRight ? ' has-right-fade' : ''}`;
