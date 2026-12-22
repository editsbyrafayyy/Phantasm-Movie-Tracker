import { Fragment } from 'react';
import Link from 'next/link';
import { ArrowRight, Star } from 'lucide-react';
import VerdictMark from '@/components/vault/VerdictMark';
import CastRow from '@/components/vault/detail/CastRow';
import { formatRuntime } from '@/components/vault/format';
import type { Movie } from '@/lib/types';
import { scored, type LoggedBy } from './types';

/** Statuses worth a mention: anything that isn't simply out. */
const SETTLED = new Set(['Released', 'Ended', 'Returning Series']);

/** Title, one line of facts, and the verdict when the film is in a vault. */
export function WatchHead({ title, type, year, runtime, director, rating, status, aired, logged }: {
  title: string;
  type: 'movie' | 'tv';
  year?: number | null;
  runtime?: number | null;
  director?: string | null;
  rating?: number | null;
  status?: string;
  aired?: string;
  logged?: LoggedBy;
}) {
  const firstAired = type === 'tv' && aired
    ? `From ${new Date(aired).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`
    : null;
  const facts = [type === 'tv' ? firstAired ?? year : year, type === 'tv' ? 'Series' : formatRuntime(runtime), director].filter(Boolean);
  return (
    <header className="watch-head">
      <div className="watch-titles">
        <h1 className="watch-title">{title}</h1>
        <p className="watch-facts">
          {facts.map((f, i) => (
            <Fragment key={i}>{i > 0 && <span className="vdetail-sep" aria-hidden="true">·</span>}<span>{f}</span></Fragment>
          ))}
          {rating ? (
            <>
              {facts.length > 0 && <span className="vdetail-sep" aria-hidden="true">·</span>}
              <span className="watch-rating"><Star size={13} aria-hidden="true" /> {Number(rating).toFixed(1)}</span>
            </>
          ) : null}
          {status && !SETTLED.has(status) && <span className="watch-status">{status}</span>}
        </p>
      </div>
      {logged && <WatchVerdict {...logged} />}
    </header>
  );
}

/** The owner's score and verdict, with yours beside it if you've logged it too. */
function WatchVerdict({ owner, mine, ownerName, isOwner }: LoggedBy) {
  const main = owner ?? mine;
  if (!main || (!scored(main.total) && !main.recommend)) return null;
  const yours = !owner || isOwner;
  const diff = owner && mine && !isOwner && scored(owner.total) && scored(mine.total)
    ? Math.round((mine.total - owner.total) * 100) / 100
    : null;
  return (
    <section className="watch-verdict" aria-label={yours ? 'Your verdict' : `${ownerName}’s verdict`}>
      <p className="watch-verdict-who">{yours ? 'Your verdict' : `${ownerName}’s verdict`}</p>
      <div className="watch-verdict-row">
        {scored(main.total) && (
          <p className="watch-verdict-score" aria-label={`Score ${main.total} out of 10`}>
            <span>{main.total}</span><small>/ 10</small>
          </p>
        )}
        {main.recommend && <VerdictMark verdict={main.recommend} label={null} />}
      </div>
      {diff !== null && (
        <p className="watch-verdict-yours">
          You gave it <strong>{mine!.total}</strong>
          {diff === 0 ? ', the same.' : `, ${Math.abs(diff)} ${diff > 0 ? 'higher' : 'lower'}.`}
        </p>
      )}
      <Link href={`/vault/${main.id}`} className="watch-verdict-link">
        {yours ? 'Open your entry' : 'Read the full take'} <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </section>
  );
}

/** The plot, genres and cast. */
export function WatchRest({ plot, genres, cast }: { plot?: string | null; genres?: string[] | null; cast?: Movie['cast_list'] }) {
  return (
    <div className="watch-rest">
      {plot && <p className="watch-plot">{plot}</p>}
      {genres && genres.length > 0 && (
        <div className="vdetail-genre-row watch-genres">
          {genres.map(g => <span key={g} className="vdetail-genre is-static">{g}</span>)}
        </div>
      )}
      <CastRow cast={cast ?? null} />
    </div>
  );
}
