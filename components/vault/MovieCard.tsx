'use client';

import PosterProgress from '@/components/ui/PosterProgress';
import { memo, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from '@/components/ui/FadeImage';
import { tinyPosterStyle } from '@/components/vault/posterSrc';
import IntentLink from '@/components/ui/IntentLink';
import { usePathname } from 'next/navigation';
import { Check, Film } from 'lucide-react';
import { SCORE_FIELDS, SUBGENRE_HEX } from '@/lib/config';
import type { VaultGridEntry } from '@/lib/types';
import { useAuth } from '@/components/layout/AuthProvider';
import WatchlistButton from '@/components/watchlist/WatchlistButton';
import ScoreDial from '@/components/dial/ScoreDial';
import { useDialInspector } from '@/components/dial/DialInspector';
import { VERDICT_LABEL, VERDICT_SHORT, verdictColor } from './verdict';
import { formatRuntime } from './format';

const CardActions = dynamic(() => import('./CardActions'), { ssr: false });
const HOLD_MS = 450;

/** Cards on the first screen rise into place; later ones are just there. */
const RISING = 20;

interface MovieCardProps {
  entry:            VaultGridEntry;
  /** Position in the rendered list — drives the first-screen stagger. */
  index:            number;
  /** Eager-load + high fetch priority (first row only). */
  priority?:        boolean;
  selectMode?:      boolean;
  selected?:        boolean;
  onToggleSelect?:  (id: string) => void;
  onSubgenreClick?: (subgenre: string) => void;
  /** Added since this visitor last looked at the vault. */
  fresh?:           boolean;
  /** Show Watch Later: only on someone else's vault, since you've seen the films in yours. */
  canSave?:         boolean;
}

const BLUR = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88f8fAAXBAvwf/q4+AAAAAElRU5ErkJggg==';

function MovieCard({ entry, index, priority = false, selectMode = false, selected = false, onToggleSelect, onSubgenreClick, fresh = false, canSave = false }: MovieCardProps) {
  const { user, profile } = useAuth();
  const pathname = usePathname();
  // Touch: a long press on the poster offers quick actions (a tap still opens the film).
  // Counts presses, so a press while the last one's message is still up opens a fresh sheet.
  const [actions, setActions] = useState(0);
  const hold = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const held = useRef(false);
  const stopHold = () => { if (hold.current) clearTimeout(hold.current.timer); hold.current = null; };
  useEffect(() => stopHold, []);
  const press = selectMode ? {} : {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      held.current = false;
      stopHold();
      hold.current = { x: e.clientX, y: e.clientY, timer: setTimeout(() => { held.current = true; navigator.vibrate?.(8); setActions(n => n + 1); }, HOLD_MS) };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const h = hold.current;
      if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > 10) stopHold();
    },
    onPointerUp: stopHold,
    onPointerCancel: stopHold,
    onContextMenu: (e: React.MouseEvent) => { if (held.current || hold.current) e.preventDefault(); },
    // The press that opened the actions doesn't also open the film.
    onClickCapture: (e: React.MouseEvent) => { if (held.current) { e.preventDefault(); e.stopPropagation(); held.current = false; } },
  };
  const inspector = useDialInspector();
  const { movie, total, recommend, subgenre } = entry;

  const title    = movie.title ?? 'Unknown';
  const year     = movie.year ?? null;
  const imgSrc   = movie.poster_url ?? movie.backdrop_url ?? null;
  const genreHex = SUBGENRE_HEX[subgenre] ?? '#333333';
  const hasScore = total !== null && total > 0;
  const runtime  = formatRuntime(movie.runtime_min);
  const metaText = [year, runtime].filter(Boolean).join(' · ');
  const recColor = verdictColor(recommend);
  const recLabel = recommend ? VERDICT_LABEL[recommend] : null;

  const accessibleName = [
    title,
    metaText || null,
    hasScore ? `score ${total} out of 10` : null,
    recLabel ? `verdict ${recLabel}` : null,
  ].filter(Boolean).join(', ');

  const poster = (
    <div className="movie-card-poster" style={tinyPosterStyle(imgSrc)}>
      {imgSrc ? (
        <Image
          src={imgSrc}
          alt=""
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px"
          className="movie-card-img"
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          placeholder="blur"
          blurDataURL={BLUR}
        />
      ) : (
        <div
          className="movie-card-no-poster"
          style={{ background: `linear-gradient(160deg, var(--surface) 0%, ${genreHex}33 100%)` }}
        >
          <Film size={32} aria-hidden="true" />
        </div>
      )}

      {hasScore && (
        <span
          className={`movie-card-score${entry.scores ? ' has-dial' : ''}`}
          aria-hidden="true"
          onPointerEnter={entry.scores ? e => {
            if (e.pointerType !== 'mouse' || !inspector) return;
            inspector.open({
              id: entry.id,
              title,
              meta: [year, subgenre].filter(Boolean).join(' · '),
              verdict: recLabel,
              verdictColor: recColor,
              scores: entry.scores!,
              bonus: entry.bonus,
              total: total!,
            }, e.currentTarget);
          } : undefined}
          onPointerLeave={entry.scores ? () => inspector?.close(entry.id) : undefined}
        >
          {entry.scores && <ScoreDial scores={entry.scores} bonus={entry.bonus} size={16} sockets={false} />}
          {total}
        </span>
      )}

      {selectMode && (
        <span className={`movie-card-check${selected ? ' is-checked' : ''}`} aria-hidden="true">
          {selected && <Check size={16} />}
        </span>
      )}

      {fresh && !selectMode && <span className="movie-card-new">New</span>}
      <PosterProgress ids={[movie.tmdb_id]} />
      {/* Mouse only: rest on a poster and it reminds you what the film was, and how it scored. */}
      {!selectMode && (movie.plot_line || entry.scores) && (
        <span className="movie-card-preview" aria-hidden="true">
          {movie.plot_line && <span className="movie-card-preview-plot">{movie.plot_line}</span>}
          {entry.scores && (
            <span className="movie-card-preview-bars">
              {SCORE_FIELDS.map((f, i) => (
                <span key={f.key} className="movie-card-preview-bar" title={f.label}>
                  <span style={{ '--fill': Math.max(0, Math.min(1, (entry.scores![i] ?? 0) / f.max)) } as React.CSSProperties} />
                  <em>{f.label.slice(0, 3)}</em>
                </span>
              ))}
            </span>
          )}
        </span>
      )}
    </div>
  );

  const face = (
    <>
      {poster}
      <span className="movie-card-caption">
        <span className="movie-card-title">{title}</span>
        <span className="movie-card-meta">
          {metaText && <span className="movie-card-year">{year}{runtime && <span className="movie-card-runtime">{year ? ' · ' : ''}{runtime}</span>}</span>}
          {recommend && recColor && (
            <span className="movie-card-verdict" style={{ '--verdict': recColor } as React.CSSProperties}>
              <span className="vault-dot" />
              {VERDICT_SHORT[recommend]}
            </span>
          )}
        </span>
      </span>
    </>
  );

  return (
    <li
      className={`movie-card-item${recommend ? ` is-${recommend.toLowerCase()}` : ''}${selected ? ' is-selected' : ''}${index < RISING ? ' is-rising' : ''}${actions ? ' is-held' : ''}`}
      style={index < RISING ? { '--i': index } as React.CSSProperties : undefined}
      {...press}
    >
      {actions > 0 && (
        <CardActions
          key={actions}
          entry={entry}
          own={!!user && !canSave}
          siteOwner={profile?.role === 'owner'}
          onDone={() => setActions(0)}
        />
      )}
      {selectMode ? (
        <button
          type="button"
          className="movie-card movie-card-selectable"
          aria-pressed={selected}
          aria-label={`Select ${accessibleName}`}
          onClick={() => onToggleSelect?.(entry.id)}
        >
          {face}
        </button>
      ) : (
        <IntentLink
          href={`/vault/${entry.id}?from=${encodeURIComponent(pathname)}`}
          className="movie-card"
          aria-label={accessibleName}
        >
          {face}
        </IntentLink>
      )}

      {/* Overlay controls are siblings of the link — never nested inside it. */}
      {!selectMode && canSave && user && movie.tmdb_id && (
        <WatchlistButton
          tmdbId={movie.tmdb_id}
          mediaType="movie"
          title={title}
          posterUrl={imgSrc}
          year={year}
          showLabel={false}
          className="watchlist-card-overlay-btn"
        />
      )}

      {!selectMode && subgenre && onSubgenreClick && (
        <button
          type="button"
          className="movie-card-genre-chip"
          onClick={() => onSubgenreClick(subgenre)}
          aria-label={`Show only ${subgenre} films`}
        >
          {subgenre.replace(' Horror', '').replace(' (Non-Horror)', '')}
        </button>
      )}
    </li>
  );
}

export default memo(MovieCard);
