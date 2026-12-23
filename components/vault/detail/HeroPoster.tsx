'use client';

import { useCallback, useLayoutEffect, useEffect, useRef, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { inFlight, land, openTapped, tappedFilm } from '@/lib/flight';
import PosterViewer from './PosterViewer';

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * The film's poster beside its title. If you tapped this film's poster to get here, it arrives
 * from where you tapped it. Without props (the loading screen) it's whichever poster was tapped.
 * Given `full`, tapping it opens the poster full size.
 */
export default function HeroPoster({ id, src, full, title }: {
  id?: string; src?: string | null; full?: string | null; title?: string;
}) {
  // The poster element, while it's open full size.
  const [viewing, setViewing] = useState<HTMLElement | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const [film] = useState(() => (typeof window === 'undefined' ? null : tappedFilm(path)));
  const [flying] = useState(() => (film ? inFlight(film.id) : null));
  useBrowserLayoutEffect(() => {
    openTapped(path);
    if (flying) land(ref.current, flying.id);
  }, [flying, path]);

  const closeViewer = useCallback(() => setViewing(null), []);
  const url = src ?? film?.src;
  if (id && !url) return null;
  return (
    <div
      ref={ref}
      className={`vdetail-poster${url ? '' : ' skeleton'}`}
      // The tapped picture sits underneath until the full one has loaded.
      style={film?.src ? { backgroundImage: `url("${film.src}")` } : undefined}
      aria-hidden={full ? undefined : true}
      suppressHydrationWarning
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized by gridPosterUrl */}
      {url && <img src={url} alt="" draggable={false} />}
      {full && (
        <button type="button" className="vdetail-poster-open" onClick={e => setViewing(e.currentTarget.parentElement)} aria-label={`View the ${title ?? ''} poster full size`}>
          <Maximize2 size={16} aria-hidden="true" />
        </button>
      )}
      {viewing && full && (
        <PosterViewer src={full} preview={url ?? null} title={title ?? 'Film'} from={viewing} onClose={closeViewer} />
      )}
    </div>
  );
}
