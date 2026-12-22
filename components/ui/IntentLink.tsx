'use client';

import { useRef, useState, type ComponentProps } from 'react';
import Link from 'next/link';

/**
 * A Link that fetches its page when you reach for it with a mouse or the keyboard, instead of
 * when it scrolls into view. Rows and grids put dozens of links on screen at once.
 *
 * Touch never fetches early. A tap follows its touchstart within a tenth of a second, and a
 * fetch still in flight then holds the next page back: the page came in about 400ms later and
 * its loading screen was skipped. A swipe that starts on a poster would fetch too.
 */
export default function IntentLink({ onMouseEnter, onFocus, onTouchStart, ...props }: ComponentProps<typeof Link>) {
  const [wanted, setWanted] = useState(false);
  // A tap also fires mouseenter and focus just before its click: those don't count.
  const touchedAt = useRef(-Infinity);
  const reach = (time: number) => { if (time - touchedAt.current > 1000) setWanted(true); };
  return (
    <Link
      {...props}
      prefetch={wanted ? null : false}
      onMouseEnter={e => { reach(e.timeStamp); onMouseEnter?.(e); }}
      onFocus={e => { reach(e.timeStamp); onFocus?.(e); }}
      onTouchStart={e => { touchedAt.current = e.timeStamp; onTouchStart?.(e); }}
    />
  );
}
