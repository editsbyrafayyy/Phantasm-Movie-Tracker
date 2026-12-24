'use client';

import { HELD_EVENT } from './HoldHint';
import PosterProgress from '@/components/ui/PosterProgress';
import { useEffect, useRef, useState } from 'react';
import Image from '@/components/ui/FadeImage';
import { tinyPosterStyle } from '@/components/vault/posterSrc';
import IntentLink from '@/components/ui/IntentLink';
import { Plus } from 'lucide-react';
import WatchlistButton from '@/components/watchlist/WatchlistButton';
import type { TmdbDiscoverMovie } from '@/lib/tmdb';
import type { MediaType } from './useBrowseFeed';

const BLUR_PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88f8fAAXBAvwf/q4+AAAAAElRU5ErkJggg==';

interface BrowseCardProps {
  movie:     TmdbDiscoverMovie;
  mediaType: MediaType;
  /** Current pathname — passed to the detail page as the back target. */
  from:      string;
  canSave:   boolean;
}

const HOLD_MS = 450;

/**
 * Poster card for the discovery grid. The poster/title link and the quick
 * actions are siblings (no interactive elements nested inside the link).
 * Mouse: the actions show on hover. Touch: a long press shows them; a tap opens the title.
 */
export default function BrowseCard({ movie, mediaType, from, canSave }: BrowseCardProps) {
  const title  = movie.title || movie.name || 'Untitled';
  const date   = movie.release_date || movie.first_air_date;
  const year   = date?.slice(0, 4);
  const poster = movie.poster_path ? `https://image.tmdb.org/t/p/w342${movie.poster_path}` : null;

  const card = useRef<HTMLElement>(null);
  const [revealed, setRevealed] = useState(false);
  const hold = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const held = useRef(false);
  const stop = () => { if (hold.current) clearTimeout(hold.current.timer); hold.current = null; };

  // A tap anywhere else puts the buttons away again.
  useEffect(() => {
    if (!revealed) return;
    const away = (e: PointerEvent) => { if (!card.current?.contains(e.target as Node)) setRevealed(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [revealed]);
  useEffect(() => stop, []);

  const touch = canSave ? {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      held.current = false;
      stop();
      hold.current = { x: e.clientX, y: e.clientY, timer: setTimeout(() => { held.current = true; setRevealed(true); navigator.vibrate?.(8); window.dispatchEvent(new Event(HELD_EVENT)); }, HOLD_MS) };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const h = hold.current;
      if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 10) stop();
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onContextMenu: (e: React.MouseEvent) => { if (held.current || hold.current) e.preventDefault(); },
    // The press that showed the buttons doesn't also open the title.
    onClickCapture: (e: React.MouseEvent) => { if (held.current) { e.preventDefault(); e.stopPropagation(); held.current = false; } },
  } : {};

  return (
    <article ref={card} className={`browse-card${revealed ? ' is-revealed' : ''}`} {...touch}>
      <IntentLink
        href={`/stream/tmdb/${movie.id}?type=${mediaType}&from=${encodeURIComponent(from)}`}
        className="browse-card-link"
      >
        <div className="browse-card-poster" style={tinyPosterStyle(poster)}>
          {poster ? (
            <Image
              src={poster}
              alt=""
              fill
              className="browse-card-img"
              sizes="(max-width: 640px) 50vw, (max-width: 1280px) 25vw, 200px"
              placeholder="blur"
              blurDataURL={BLUR_PIXEL}
            />
          ) : (
            <div className="browse-card-fallback" aria-hidden="true">{title.charAt(0).toUpperCase()}</div>
          )}
          <PosterProgress ids={[movie.id]} />
          {/* Mouse only: rest on a poster and it tells you what the film is. */}
          {movie.overview && (
            <div className="browse-card-preview" aria-hidden="true">
              {movie.vote_average > 0 && <span className="browse-card-preview-score">★ {movie.vote_average.toFixed(1)}</span>}
              <p className="browse-card-preview-plot">{movie.overview}</p>
            </div>
          )}
        </div>
        <p className="browse-card-title">{title}</p>
        <p className="browse-card-meta">
          {year ? `${year} · ` : ''}{mediaType === 'movie' ? 'Movie' : 'Series'}
        </p>
      </IntentLink>

      {canSave && (
        <div className="browse-card-actions">
          <IntentLink
            href={`/add?tmdbId=${movie.id}&type=${mediaType}&title=${encodeURIComponent(title)}`}
            className="browse-card-action"
            aria-label={`Rate and add ${title} to your vault`}
            title="Rate & add to vault"
          >
            <Plus size={16} />
          </IntentLink>
          <WatchlistButton
            tmdbId={movie.id}
            mediaType={mediaType}
            title={title}
            posterUrl={poster}
            year={Number(year) || null}
            showLabel={false}
            className="browse-card-action"
          />
        </div>
      )}
    </article>
  );
}
