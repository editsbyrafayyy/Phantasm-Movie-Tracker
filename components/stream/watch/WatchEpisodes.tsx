'use client';

import Link from 'next/link';
import { Check, Play } from 'lucide-react';
import Spinner from '@/components/ui/Spinner';

type Season = { id: number; name: string; season_number: number };
type Episode = { id: number; episode_number: number; name?: string; runtime?: number | null };

/** A show's seasons and episodes. Picking a season only browses it; the video changes when you pick an episode. */
export default function WatchEpisodes({
  seasons, season, onSeason, episodes, loading, watched, onToggle, allWatched, onToggleAll,
  playing, episodeHref, resume,
}: {
  seasons: Season[];
  season: number;
  onSeason: (n: number) => void;
  episodes: Episode[];
  loading: boolean;
  watched: Record<string, boolean>;
  onToggle: (season: number, episode: number) => void;
  allWatched: boolean;
  onToggleAll: () => void;
  playing: { season: number; episode: number };
  episodeHref: (season: number, episode: number) => string;
  /** Where you'd pick up, from the episodes you've ticked. */
  resume?: { href: string; label: string } | null;
}) {
  const list = seasons.filter(s => s.season_number > 0);
  const numbers = list.length ? list.map(s => ({ n: s.season_number, name: s.name || `Season ${s.season_number}` }))
    : [1, 2, 3, 4, 5].map(n => ({ n, name: `Season ${n}` }));
  const seen = episodes.filter(ep => watched[`${season}:${ep.episode_number}`]).length;

  return (
    <section className="watch-episodes" aria-labelledby="watch-episodes-heading">
      <div className="watch-section-head">
        <h2 id="watch-episodes-heading" className="watch-h2">Episodes</h2>
        {resume && (
          <Link href={resume.href} className="btn-secondary watch-continue" scroll={false}>
            <Play size={14} fill="currentColor" aria-hidden="true" /> Continue {resume.label}
          </Link>
        )}
        {episodes.length > 0 && (
          <button type="button" className="watch-text-btn" onClick={onToggleAll}>
            {allWatched ? 'Unmark this season' : 'Mark season watched'}
          </button>
        )}
      </div>

      <div className="watch-seasons" role="group" aria-label="Season">
        {numbers.map(s => (
          <button key={s.n} type="button" className="chip" aria-pressed={season === s.n} onClick={() => onSeason(s.n)}>
            {s.name}
          </button>
        ))}
      </div>

      {episodes.length > 0 && (
        <div className="watch-episodes-progress">
          <span>{seen} of {episodes.length} watched</span>
          <span className="watch-episodes-bar" aria-hidden="true"><i style={{ transform: `scaleX(${seen / episodes.length})` }} /></span>
        </div>
      )}

      {loading ? (
        <p className="watch-episodes-note"><Spinner size={16} /> Loading episodes…</p>
      ) : episodes.length === 0 ? (
        <p className="watch-episodes-note">No episodes listed for this season.</p>
      ) : (
        <ol className="watch-episode-list">
          {episodes.map(ep => {
            const isWatched = !!watched[`${season}:${ep.episode_number}`];
            const isPlaying = playing.season === season && playing.episode === ep.episode_number;
            return (
              <li key={ep.id} className={`watch-episode${isPlaying ? ' is-playing' : ''}${isWatched ? ' is-watched' : ''}`}>
                <button
                  type="button"
                  className="watch-episode-tick"
                  aria-pressed={isWatched}
                  aria-label={`Episode ${ep.episode_number} watched`}
                  onClick={() => onToggle(season, ep.episode_number)}
                >
                  <Check size={14} strokeWidth={3} aria-hidden="true" />
                </button>
                <Link
                  href={episodeHref(season, ep.episode_number)}
                  className="watch-episode-link"
                  aria-current={isPlaying ? 'true' : undefined}
                  scroll={false}
                >
                  <span className="watch-episode-num">E{String(ep.episode_number).padStart(2, '0')}</span>
                  <span className="watch-episode-name">{ep.name || `Episode ${ep.episode_number}`}</span>
                  {ep.runtime ? <span className="watch-episode-time">{ep.runtime}m</span> : null}
                  <Play size={14} fill="currentColor" aria-hidden="true" className="watch-episode-play" />
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
