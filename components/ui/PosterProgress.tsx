'use client';

import type { CSSProperties } from 'react';
import { entryFor, resumeAt, useWatchHistory } from '@/lib/watchHistory';

/** A thin line along the bottom of a poster: how far into the film you got. Nothing when unstarted or finished. */
export default function PosterProgress({ ids }: { ids: (string | number | null | undefined)[] }) {
  const at = resumeAt(entryFor(useWatchHistory(), ids));
  if (at === null) return null;
  return (
    <span className="poster-progress" role="img" aria-label={`${at}% watched`}>
      <i style={{ '--p': at / 100 } as CSSProperties} />
    </span>
  );
}
