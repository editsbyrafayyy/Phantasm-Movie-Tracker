'use client';

import { usePathname } from 'next/navigation';
import { SUBGENRE_HEX } from '@/lib/config';
import type { HomeCard } from '@/lib/types';
import TapeRail from '@/components/ui/TapeRail';

/** One subgenre as a shelf of VHS tapes. */
export default function TapeShelf({ genre, films }: { genre: string; films: HomeCard[] }) {
  const from = encodeURIComponent(usePathname());
  return (
    <TapeRail
      films={films}
      from={from}
      label={genre}
      heading={<h3 className="tape-shelf-label">{genre}</h3>}
      count={<span className="category-count">{films.length} film{films.length > 1 ? 's' : ''}</span>}
      style={{ '--genre': SUBGENRE_HEX[genre] ?? '#6b6b6b' } as React.CSSProperties}
    />
  );
}
