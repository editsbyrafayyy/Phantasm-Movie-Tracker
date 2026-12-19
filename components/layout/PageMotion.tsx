'use client';

import { useEffect, useLayoutEffect } from 'react';
import { usePathname } from 'next/navigation';
import { filmOf, ground, noteHop, takeOff, tap } from '@/lib/flight';

/** What a link to a film says about it: a card, or the film on Home's door. */
const cardOf = (a: HTMLAnchorElement) => ({
  title: a.closest('.hero-carousel')?.querySelector('.hero-title')?.textContent
    ?? a.querySelector('.movie-card-title, .stream-card-title, .browse-card-title, .exhibit-title')?.textContent
    ?? (a.matches('.watchlist-card-poster-link') ? a.getAttribute('aria-label') : null) ?? undefined,
  scored: a.closest('.hero-carousel')?.querySelector('.hero-score') || a.querySelector('.movie-card-score, .exhibit-meta') ? true : a.querySelector('.movie-card-poster, .stream-card-poster') ? false : undefined,
});
const root = () => document.documentElement;

let lastPath: string | null = null;
let leaving: ReturnType<typeof setTimeout> | undefined;
let popped = false;

/**
 * Makes the app answer straight away. A tap on a link dims the page you're leaving at once, and
 * if it was a film's poster, remembers where that was so the next page can start from it.
 * Also marks <html> while the page is scrolling, so hover effects and grain can hold still.
 */
export default function PageMotion() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    clearTimeout(leaving);
    root().classList.remove('is-leaving');
    if (lastPath !== pathname) noteHop(popped ? null : lastPath, pathname);
    popped = false;
    lastPath = pathname;
  }, [pathname]);

  useEffect(() => {
    const posterOf = (path: string) => {
      const id = filmOf(path);
      if (id) takeOff(id, document.querySelector<HTMLImageElement>('.vdetail-poster img'));
    };
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.origin !== location.origin || a.hasAttribute('download') || a.pathname === location.pathname) return;
      ground();
      const film = filmOf(a.pathname);
      if (film) tap(film, a.querySelector('img'), cardOf(a));
      else if (a.pathname === '/vault') posterOf(location.pathname);
      root().classList.add('is-leaving');
      clearTimeout(leaving);
      leaving = setTimeout(() => root().classList.remove('is-leaving'), 4000);   // the page never came
    };
    const onPop = (e: PopStateEvent) => {
      popped = true;
      ground();
      // A swipe back on iOS has already shown the page moving.
      if (lastPath && location.pathname === '/vault' && !(e as { hasUAVisualTransition?: boolean }).hasUAVisualTransition) posterOf(lastPath);
    };

    let still: ReturnType<typeof setTimeout> | undefined, moving = false;
    const onScroll = () => {
      if (!moving) { moving = true; root().classList.add('is-scrolling'); }
      clearTimeout(still);
      still = setTimeout(() => { moving = false; root().classList.remove('is-scrolling'); }, 140);
    };
    const touch = () => {};   // iOS only applies :active to pages that listen for touches

    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPop, true);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('touchstart', touch, { passive: true });
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPop, true);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('touchstart', touch);
      clearTimeout(still);
    };
  }, []);

  return null;
}
