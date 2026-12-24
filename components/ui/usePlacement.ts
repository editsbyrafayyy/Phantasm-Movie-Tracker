'use client';

import { useEffect, useLayoutEffect, type RefObject } from 'react';

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** Breathing room between a floating panel and the edges it must not cross. */
const GAP = 8;

/** The highest a panel may reach: under the top bar, and under the compact title bar when it shows. */
function ceiling(): number {
  let top = 56;
  const bar = document.querySelector<HTMLElement>('.title-bar.is-shown');
  if (bar) top = Math.max(top, bar.getBoundingClientRect().bottom);
  return top + GAP;
}

/** The lowest a panel may reach: above the phone keyboard, and above the tab bar and its red button. */
function floor(): number {
  let bottom = window.innerHeight;
  const vv = window.visualViewport;
  if (vv && vv.scale <= 1.01) bottom = Math.min(bottom, vv.height + vv.offsetTop);
  const nav = document.querySelector<HTMLElement>('.mobile-bottom-nav');
  if (nav && getComputedStyle(nav).display !== 'none' && !nav.classList.contains('is-tucked')) {
    bottom = Math.min(bottom, nav.getBoundingClientRect().top - 32);
  }
  return bottom - GAP;
}

/**
 * Puts a dropdown where it fits: below its button, or above when there's more room there;
 * no taller than the room it has (it scrolls inside); and nudged sideways to stay on screen.
 * The panel is positioned by CSS from its button; this only sets `data-side`, `--shift-x`
 * and a max-height on it.
 */
export function place(anchor: HTMLElement, panel: HTMLElement) {
  panel.style.removeProperty('--shift-x');
  panel.style.maxHeight = '';
  panel.dataset.side = 'below';
  const a = anchor.getBoundingClientRect();
  const height = panel.getBoundingClientRect().height;
  const below = floor() - a.bottom - 6;
  const above = a.top - ceiling() - 6;
  const side = height <= below || below >= above ? 'below' : 'above';
  panel.dataset.side = side;
  const room = side === 'below' ? below : above;
  if (height > room) panel.style.maxHeight = `${Math.max(120, Math.floor(room))}px`;

  const r = panel.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  let dx = 0;
  if (r.right > width - GAP) dx = width - GAP - r.right;
  if (r.left + dx < GAP) dx = GAP - r.left;
  if (dx) panel.style.setProperty('--shift-x', `${Math.round(dx)}px`);
}

/** `place()` while `open`, before paint, and again whenever the window changes size. */
export function usePlacement(open: boolean, anchor: RefObject<HTMLElement | null>, panel: RefObject<HTMLElement | null>) {
  useBrowserLayoutEffect(() => {
    if (!open) return;
    const run = () => { if (anchor.current && panel.current) place(anchor.current, panel.current); };
    run();
    window.addEventListener('resize', run);
    window.visualViewport?.addEventListener('resize', run);
    return () => {
      window.removeEventListener('resize', run);
      window.visualViewport?.removeEventListener('resize', run);
    };
  }, [open, anchor, panel]);
}
