'use client';

import { useLayoutEffect, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { inFlight, land, openTapped, tappedFilm } from '@/lib/flight';

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * The film's poster beside its title. If you tapped this film's poster to get here, it arrives
 * from where you tapped it. Without props (the loading screen) it's whichever poster was tapped.
 */
export default function HeroPoster({ id, src }: { id?: string; src?: string | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const [film] = useState(() => (typeof window === 'undefined' ? null : tappedFilm(path)));
  const [flying] = useState(() => (film ? inFlight(film.id) : null));
  useBrowserLayoutEffect(() => {
    openTapped(path);
    if (flying) land(ref.current, flying.id);
  }, [flying, path]);

  const url = src ?? film?.src;
  if (id && !url) return null;
  return (
    <div
      ref={ref}
      className={`vdetail-poster${url ? '' : ' skeleton'}`}
      // The tapped picture sits underneath until the full one has loaded.
      style={film?.src ? { backgroundImage: `url("${film.src}")` } : undefined}
      aria-hidden="true"
      suppressHydrationWarning
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized by gridPosterUrl */}
      {url && <img src={url} alt="" draggable={false} />}
    </div>
  );
}
