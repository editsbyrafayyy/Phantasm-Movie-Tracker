'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Play, X } from 'lucide-react';
import { useWatchHistory } from '@/lib/watchHistory';
import type { Logged } from './types';

const DONE_AT = 90;

/**
 * A slim bar under the video once you've finished. A film asks for your score; a show offers the
 * next episode and ticks off the one you just watched. Reads the progress the page already records.
 */
export default function WatchNudge({ historyId, type, title, mine, addHref, season, episode, next, onEpisodeDone }: {
  historyId: string;
  type: 'movie' | 'tv';
  title: string;
  mine: Logged | null;
  addHref: string;
  season: number;
  episode: number;
  next: { href: string; label: string } | null;
  onEpisodeDone: () => void;
}) {
  const entry = useWatchHistory(true).get(historyId);
  const key = type === 'tv' ? `${historyId}:${season}:${episode}` : historyId;
  const [dismissed, setDismissed] = useState<string | null>(null);

  const done = !!entry && (type === 'tv'
    ? entry.season === season && entry.episode === episode && (entry.progress ?? 0) >= DONE_AT
    : !!entry.completed || (entry.progress ?? 0) >= DONE_AT);

  // A finished episode gets its tick, once.
  useEffect(() => { if (done && type === 'tv') onEpisodeDone(); }, [done, type, onEpisodeDone]);

  if (!done || dismissed === key) return null;
  return (
    <div className="watch-nudge" role="status">
      {type === 'tv' ? (
        <>
          <p className="watch-nudge-text">Episode {episode} done.{next ? '' : ' That was the last one.'}</p>
          {next && (
            <Link href={next.href} className="btn-primary watch-nudge-action" scroll={false}>
              <Play size={14} fill="currentColor" aria-hidden="true" /> Play {next.label}
            </Link>
          )}
        </>
      ) : (
        <>
          <p className="watch-nudge-text">Finished <strong>{title}</strong>?</p>
          <Link href={mine ? `/update?id=${mine.id}` : addHref} className="btn-primary watch-nudge-action">
            {mine ? 'Update your score' : 'Log your score'}
          </Link>
        </>
      )}
      <button type="button" className="icon-btn watch-nudge-close" aria-label="Dismiss" onClick={() => setDismissed(key)}>
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
