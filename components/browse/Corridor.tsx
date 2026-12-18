'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { HeroSlide } from '@/lib/types';

/** Wide screens hide the corridor; a blank picture keeps them from downloading the posters. */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const AUTOPLAY_MS = 6000;

interface CorridorProps {
  slides:  HeroSlide[];
  /** True on phones. */
  active:  boolean;
  onIndex: (index: number) => void;
}

/**
 * The phone hero: a corridor of numbered doors. Swipe along it and whichever door you're standing
 * in front of swings open on its film; the rest stay shut. Scrolling is the browser's own and the
 * doors are CSS transforms, so nothing runs while it's still.
 */
export default function Corridor({ slides, active, onIndex }: CorridorProps) {
  const trackRef = useRef<HTMLOListElement>(null);
  const [open, setOpen] = useState(-1);
  const at = useRef(0);
  const taken = useRef(false);   // you've taken over: stop walking on your own

  // A door opens as it crosses the middle of the screen and shuts as it leaves.
  useEffect(() => {
    const track = trackRef.current;
    if (!active || !track) return;
    const stops = [...track.children];
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        const i = stops.indexOf(e.target);
        if (e.isIntersecting) { at.current = i; setOpen(i); onIndex(i); }
        else setOpen(o => (o === i ? -1 : o));
      }
    }, { root: track, rootMargin: '0px -49.5% 0px -49.5%' });
    stops.forEach(s => io.observe(s));
    return () => io.disconnect();
  }, [active, onIndex]);

  useEffect(() => {
    if (!active || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => {
      const track = trackRef.current;
      const next = track?.children[at.current + 1] as HTMLElement | undefined;
      if (taken.current || !track || !next) { clearInterval(id); return; }
      if (document.hidden || track.getBoundingClientRect().bottom < 80) return;
      track.scrollTo({ left: next.offsetLeft - (track.clientWidth - next.clientWidth) / 2, behavior: 'smooth' });
    }, AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [active]);

  return (
    <ol ref={trackRef} className="corridor-track" aria-label="My top rated films" onPointerDown={() => { taken.current = true; }}>
      {slides.map((s, i) => (
        <li key={s.id} className={`corridor-stop${open === i ? ' is-open' : ''}`}>
          <Link href={`/vault/${s.id}`} prefetch={false} className="corridor-door" aria-label={s.title} draggable={false}>
            <span className="corridor-room">
              <picture>
                <source media="(max-width: 640px)" srcSet={s.portrait ?? s.backdrop} />
                <img src={BLANK} alt="" loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : 'auto'} draggable={false} />
              </picture>
            </span>
            <span className="corridor-leaf" aria-hidden="true"><b>{i + 1}</b><i /></span>
          </Link>
          <span className="corridor-spill" aria-hidden="true" />
        </li>
      ))}
    </ol>
  );
}
