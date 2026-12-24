'use client';

import { useEffect, useRef, type RefObject } from 'react';

/**
 * Touch screens: flick an item of a list sideways to send it away (Watch Later's posters).
 * The item follows the finger and fades; let go past 40% of its width (or flick it) and it
 * slides out and `onAway(id, side)` runs; short of that it springs back. While it's far enough
 * to count, the item carries `data-swipe="left|right"` so the page can say what letting go does.
 * Items are found by `[data-item]` inside `list`; a swipe never also counts as a tap on the link inside.
 */
export function useSwipeAway(list: RefObject<HTMLElement | null>, enabled: boolean, onAway: (id: string, side: 'left' | 'right') => void) {
  const onAwayRef = useRef(onAway);
  useEffect(() => { onAwayRef.current = onAway; }, [onAway]);

  useEffect(() => {
    const root = list.current;
    if (!root || !enabled) return;
    let item: HTMLElement | null = null;
    let x0 = 0, y0 = 0, t0 = 0, dx = 0, swiping = false, pointer = -1;

    const reset = (el: HTMLElement) => {
      el.style.transition = 'transform .35s cubic-bezier(.34,1.56,.64,1), opacity .2s';
      el.style.transform = '';
      el.style.opacity = '';
      el.classList.remove('is-swiping');
      delete el.dataset.swipe;
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || pointer !== -1) return;
      item = (e.target as Element).closest<HTMLElement>('[data-item]');
      if (!item || !root.contains(item)) { item = null; return; }
      pointer = e.pointerId; x0 = e.clientX; y0 = e.clientY; t0 = e.timeStamp; dx = 0; swiping = false;
    };
    const move = (e: PointerEvent) => {
      if (!item || e.pointerId !== pointer) return;
      dx = e.clientX - x0;
      const dy = e.clientY - y0;
      if (!swiping) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { item = null; pointer = -1; return; }   // scrolling
        if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        swiping = true;
        item.classList.add('is-swiping');
        item.style.transition = 'none';
      }
      const w = item.offsetWidth || 1;
      item.style.transform = `translateX(${dx}px) rotate(${(dx / w) * 6}deg)`;
      item.style.opacity = String(Math.max(0.55, 1 - (Math.abs(dx) / w) * 0.6));
      const side = Math.abs(dx) > w * 0.4 ? (dx > 0 ? 'right' : 'left') : '';
      if ((item.dataset.swipe ?? '') !== side) {
        if (side) { item.dataset.swipe = side; navigator.vibrate?.(4); } else delete item.dataset.swipe;
      }
    };
    const up = (e: PointerEvent) => {
      if (!item || e.pointerId !== pointer) return;
      const el = item, id = el.dataset.item;
      item = null; pointer = -1;
      if (!swiping) return;
      // The lift that ends a swipe isn't a tap on the poster's link.
      const eat = (ev: Event) => { ev.preventDefault(); ev.stopPropagation(); };
      root.addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => root.removeEventListener('click', eat, { capture: true }), 400);
      const w = el.offsetWidth || 1;
      const flick = Math.abs(dx) > 50 && Math.abs(dx) / Math.max(1, e.timeStamp - t0) > 0.7;
      if (e.type === 'pointerup' && id && (Math.abs(dx) > w * 0.4 || flick)) {
        el.style.transition = 'transform .22s ease-in, opacity .22s ease-in';
        el.style.transform = `translateX(${Math.sign(dx) * w * 1.3}px) rotate(${Math.sign(dx) * 10}deg)`;
        el.style.opacity = '0';
        navigator.vibrate?.(8);
        const side = dx > 0 ? 'right' : 'left';
        setTimeout(() => { onAwayRef.current(id, side); reset(el); }, 200);
      } else {
        reset(el);
      }
    };
    root.addEventListener('pointerdown', down);
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', up);
    return () => {
      root.removeEventListener('pointerdown', down);
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerup', up);
      root.removeEventListener('pointercancel', up);
    };
  }, [list, enabled]);
}
