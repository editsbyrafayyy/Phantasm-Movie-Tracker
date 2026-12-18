import type { Entry } from '@/lib/types';
import type { VerdictContext } from '@/lib/related';
import { scoresOf } from '@/lib/dial';
import ScoreBreakdown from './ScoreBreakdown';
import VerdictPanel from './VerdictPanel';
import { VERDICT_SHORT, verdictColor, type Verdict } from '../verdict';

const ADDED_FMT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

interface DetailSidebarProps {
  entry:    Entry;
  context:  VerdictContext | null;
  /** The viewer owns this rating. */
  mine:     boolean;
  compare?: (number | null)[] | null;
}

/** The rating in detail: the Dial when there's a score, where the verdict sits when there isn't. Then IMDb's view. */
export default function DetailSidebar({ entry, context, mine, compare = null }: DetailSidebarProps) {
  const { movie } = entry;
  const scored = !!scoresOf(entry);
  const imdb = movie.imdb_rating ? Number(movie.imdb_rating) : null;
  const who = mine ? 'Your' : 'My';
  const added = entry.created_at ? ADDED_FMT.format(new Date(entry.created_at)) : null;
  const hasTotal = (entry.total ?? 0) > 0;

  return (
    <aside className="vdetail-side" aria-label="Rating">
      {scored ? <ScoreBreakdown entry={entry} compare={compare} />
        : context && entry.recommend ? <VerdictPanel verdict={entry.recommend as Verdict} subgenre={entry.subgenre} context={context} />
        : <ScoreBreakdown entry={entry} />}

      {imdb && (hasTotal || entry.recommend) && (
        <dl className="vdetail-versus">
          <div style={{ '--verdict': hasTotal ? 'var(--red)' : verdictColor(entry.recommend) } as React.CSSProperties}>
            <dt>{who} {hasTotal ? 'score' : 'verdict'}</dt>
            <dd className="is-mine">{hasTotal ? entry.total : VERDICT_SHORT[entry.recommend!]}</dd>
          </div>
          <div>
            <dt>IMDb</dt>
            <dd>{imdb.toFixed(1)}</dd>
          </div>
        </dl>
      )}

      {added && <p className="vdetail-added">Logged {added}</p>}
    </aside>
  );
}
