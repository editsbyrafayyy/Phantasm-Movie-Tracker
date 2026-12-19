import DialFull from '@/components/dial/DialFull';
import { DIAL_FIELDS, scoresOf } from '@/lib/dial';
import type { Entry } from '@/lib/types';
import ScoreGuide from './ScoreGuide';

const ADDED_FMT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What carried the film and what hurt it, read off the eight scores. */
function findings(scores: (number | null)[]): string {
  const parts = DIAL_FIELDS.flatMap((f, i) => (scores[i] === null ? [] : [{ name: f.label.toLowerCase(), frac: scores[i]! / f.max }]));
  if (parts.length < 2) return '';
  const top = Math.max(...parts.map(p => p.frac)), low = Math.min(...parts.map(p => p.frac));
  if (top === low) return top === 1 ? 'Full marks on everything.' : 'Even all the way through.';
  const best = parts.filter(p => p.frac === top).map(p => p.name), worst = parts.filter(p => p.frac === low).map(p => p.name);
  const up = best.length > 3 ? `${best.length} of the ${parts.length} parts${top === 1 ? ' got full marks' : ' tied for best'}` : `${list(best)} ${top === 1 ? 'got full marks' : top < .5 ? 'did the least damage' : 'carried it'}`;
  const down = worst.length > 3 ? '' : low >= .75 ? `. Weakest part: ${list(worst)}` : `. It lost the most on ${list(worst)}`;
  return `${sentence(up)}${down}.`;
}

/**
 * The film page's own thing: the score dial taken apart, every piece labelled with what it earned.
 * `compare`: the viewer's own rating, drawn as an outline and listed beside this one.
 */
export default function Autopsy({ entry, mine, compare = null, viewerTotal = null }: {
  entry: Entry; mine: boolean; compare?: (number | null)[] | null; viewerTotal?: number | null;
}) {
  const scores = scoresOf(entry)!;
  const total = entry.total ?? 0;
  const imdb = entry.movie.imdb_rating ? Number(entry.movie.imdb_rating) : null;
  const line = findings(scores);

  return (
    <section className="autopsy" aria-labelledby="autopsy-heading">
      <div className="autopsy-dial">
        <DialFull apart scores={scores} bonus={entry.bonus === 1} total={total} compare={compare} />
      </div>

      <div className="autopsy-report">
        <h2 id="autopsy-heading" className="autopsy-title">The <em>autopsy</em></h2>
        {line && <p className="autopsy-line">{line}</p>}

        {/* Phones: the labels, as a list under the dial. Screen readers get them from the dial itself. */}
        <ul className="autopsy-parts" aria-hidden="true">
          {DIAL_FIELDS.map((f, i) => (
            <li key={f.key} className={i === 0 ? 'is-accent' : undefined}>
              <span>{f.label}</span>
              <b>{scores[i] ?? '–'}<small>/{f.max}</small></b>
            </li>
          ))}
        </ul>

        <dl className="autopsy-scores">
          <div className="is-mine"><dt>{mine ? 'Your score' : 'My score'}</dt><dd>{total}</dd></div>
          {viewerTotal ? <div><dt>Yours</dt><dd>{viewerTotal}</dd></div> : null}
          {imdb ? <div><dt>IMDb</dt><dd>{imdb.toFixed(1)}</dd></div> : null}
          <div><dt>Bonus point</dt><dd>{entry.bonus ? '+1' : 'None'}</dd></div>
        </dl>

        <p className="autopsy-foot">
          {compare && <span>The outline on the dial is your rating.</span>}
          {entry.created_at && <span>Logged {ADDED_FMT.format(new Date(entry.created_at))}.</span>}
        </p>
        <details className="vdetail-howto">
          <summary>How the scoring works</summary>
          <ScoreGuide />
        </details>
      </div>
    </section>
  );
}
