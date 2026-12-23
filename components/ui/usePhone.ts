'use client';

import { useSyncExternalStore } from 'react';

/** The width at which menus, pickers and panels become bottom sheets (matches the CSS). */
const PHONE = '(max-width: 640px)';

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(PHONE);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

/** A phone-width screen. False on the server and during hydration, then the real answer. */
export function usePhone(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches, () => false);
}
