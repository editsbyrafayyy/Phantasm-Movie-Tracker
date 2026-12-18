'use client';

import { useState, type ComponentProps } from 'react';
import Link from 'next/link';

/**
 * A Link that fetches its page when you reach for it (hover, focus, touch) instead of when
 * it scrolls into view. Rows and grids put dozens of links on screen at once.
 */
export default function IntentLink({ onMouseEnter, onFocus, onTouchStart, ...props }: ComponentProps<typeof Link>) {
  const [wanted, setWanted] = useState(false);
  return (
    <Link
      {...props}
      prefetch={wanted ? null : false}
      onMouseEnter={e => { setWanted(true); onMouseEnter?.(e); }}
      onFocus={e => { setWanted(true); onFocus?.(e); }}
      onTouchStart={e => { setWanted(true); onTouchStart?.(e); }}
    />
  );
}
