'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { inFlight } from '@/lib/flight';

// The first paint never animates (a fade-in would delay LCP); only in-app navigations do.
let hasNavigated = false;

/** Player pages get no transition — the video iframe should appear untouched. */
function isPlayerRoute(pathname: string) {
  if (pathname.startsWith('/stream/tmdb/')) return true;
  return /^\/stream\/[^/]+\/?$/.test(pathname);
}

/**
 * Re-keyed on every pathname change, so each new page (or its loading skeleton)
 * fades in. Search-param changes (filters, tabs) keep the same key and don't animate.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  useEffect(() => { hasNavigated = true; }, []);
  // Next keeps this template mounted between /vault and a film, so the choice is made per page, below.
  return <Page key={pathname} pathname={pathname}>{children}</Page>;
}

function Page({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  // A poster in the air is the transition; fading the page in would fade the poster too.
  const [animate] = useState(() => hasNavigated && inFlight() === null && !isPlayerRoute(pathname));
  return <div className={animate ? 'page-transition' : undefined}>{children}</div>;
}
