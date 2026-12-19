'use client';

import { useLayoutEffect, useEffect, useRef, useState } from 'react';
import { inFlight, land } from '@/lib/flight';

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * The film's poster beside its title. If you tapped this film's poster to get here, it arrives
 * from where you tapped it. Without props (the loading screen) it's whichever poster is in the air.
 */
export default function HeroPoster({ id, src }: { id?: string; src?: string | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const [flying] = useState(() => (typeof window === 'undefined' ? null : inFlight(id)));
  useBrowserLayoutEffect(() => { if (flying) land(ref.current, flying.id, true); }, [flying]);

  const url = src ?? flying?.src;
  if (id && !url) return null;
  return (
    <div
      ref={ref}
      className={`vdetail-poster${url ? '' : ' skeleton'}`}
      // The tapped picture sits underneath until the full one has loaded.
      style={flying ? { backgroundImage: `url("${flying.src}")` } : undefined}
      aria-hidden="true"
      suppressHydrationWarning
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized by gridPosterUrl */}
      {url && <img src={url} alt="" draggable={false} />}
    </div>
  );
}
