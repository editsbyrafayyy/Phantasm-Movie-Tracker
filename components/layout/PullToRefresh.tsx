'use client';

import { useEffect, useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { RotateCw } from 'lucide-react';

/** How far (after resistance) a pull has to go before letting go refreshes. */
const TRIGGER = 64;
const MAX = 96;

/**
 * Pull down at the top of a page to refresh it, in the home-screen app only: installed, the
 * browser's own pull-to-refresh is gone. Refreshing re-fetches the page's data without reloading
 * the app, so where you are and what you've typed stay put.
 */
export default function PullToRefresh() {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const wasRefreshing = useRef(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const el = ref.current;
    if (!standalone || !el) return;
    const root = document.documentElement;
    root.classList.add('is-standalone');

    let start: { x: number; y: number } | null = null;
    let decided = false;
    let dist = 0;
    const show = (d: number) => {
      el.style.setProperty('--pull', `${d}px`);
      el.classList.toggle('is-armed', d >= TRIGGER);
    };
    const onStart = (e: TouchEvent) => {
      const busy = window.scrollY > 0 || e.touches.length !== 1 || root.classList.contains('lights-out')
        || document.querySelector('[role="dialog"]') || el.classList.contains('is-refreshing');
      start = busy ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY };
      decided = false;
      dist = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (!start) return;
      const dx = e.touches[0].clientX - start.x, dy = e.touches[0].clientY - start.y;
      // A sideways swipe (a row of posters, the dial) is not a pull.
      if (!decided && Math.abs(dx) + Math.abs(dy) > 8) {
        decided = true;
        if (Math.abs(dx) > Math.abs(dy) || dy < 0) { start = null; return; }
      }
      if (!decided) return;
      dist = window.scrollY > 0 ? 0 : Math.min(MAX, Math.max(0, dy) * 0.5);
      el.classList.add('is-pulling');
      show(dist);
    };
    const onEnd = () => {
      if (!start) return;
      start = null;
      el.classList.remove('is-pulling');
      if (dist >= TRIGGER) {
        navigator.vibrate?.(8);
        el.classList.add('is-refreshing');
        show(TRIGGER);
        startRefresh(() => router.refresh());
      } else {
        show(0);
      }
      dist = 0;
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd, { passive: true });
    window.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      root.classList.remove('is-standalone');
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, [router]);

  // Done refreshing: the spinner tucks itself away.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (refreshing) { wasRefreshing.current = true; return; }
    if (!wasRefreshing.current) return;
    wasRefreshing.current = false;
    el.classList.remove('is-refreshing', 'is-armed');
    el.style.setProperty('--pull', '0px');
  }, [refreshing]);

  return (
    <div ref={ref} className="pull-refresh" aria-hidden="true">
      <span className="pull-refresh-dot"><RotateCw size={18} /></span>
    </div>
  );
}
