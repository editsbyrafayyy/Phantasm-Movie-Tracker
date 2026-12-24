'use client';

import { useEffect, useState } from 'react';

/**
 * Keeps something on screen for `ms` after it's told to go, so it can animate out.
 * `mounted`: render it. `closing`: it's on its way out (add the class that plays the exit).
 */
export function usePresence(open: boolean, ms = 150): { mounted: boolean; closing: boolean } {
  const [shown, setShown] = useState(open);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setShown(true);
  }
  useEffect(() => {
    if (open || !shown) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = setTimeout(() => setShown(false), reduce ? 0 : ms);
    return () => clearTimeout(t);
  }, [open, shown, ms]);
  return { mounted: open || shown, closing: !open && shown };
}
