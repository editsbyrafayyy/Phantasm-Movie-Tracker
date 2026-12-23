import Link from 'next/link';
import DialFull from '@/components/dial/DialFull';
import { DIAL_FIELDS, scoresOf } from '@/lib/dial';
import type { Entry } from '@/lib/types';
import ScoreGuide from './ScoreGuide';

const ADDED_FMT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const num = (n: number) => String(+n.toFixed(2));
const OWNER = process.env.NEXT_PUBLIC_OWNER_USERNAME ?? 'Rafayyy';

/** The other rating of the same film: the viewer's own, or Rafayyy's on a friend's own page. */
export interface Versus { id: string; total: number | null; scores: (number | null)[] }

/**
 * Where the two ratings part ways: the part (or parts) with the biggest gap, as a share of what
 * the part is out of, and a line saying so. `you` is always the viewer's rating.
 */
function splitOf(you: (number | null)[], them: (number | null)[]): { split: number[]; line: string } {
  const gaps = DIAL_FIELDS.flatMap((f, i) => (you[i] === null || them[i] === null ? [] : [{ i, f, gap: Math.abs(you[i]! - them[i]!) / f.max }]));
  if (gaps.length === 0) return { split: [], line: '' };
  const most = Math.max(...gaps.map(g => g.gap));
  if (most < 1e-6) return { split: [], line: `You and ${OWNER} scored it the same, part for part.` };
  const split = gaps.filter(g => most - g.gap < 1e-6);
  const names = list(split.map(g => g.f.label.toLowerCase()));
  const one = split.length === 1 ? split[0] : null;
  const detail = one ? `: you gave it ${num(you[one.i]!)}, ${OWNER} ${num(them[one.i]!)}, out of ${one.f.max}` : '';
  if (split.length > 3) return { split: [], line: most <= .25 ? 'Close all the way through.' : `You and ${OWNER} differ on most of it.` };
  return {
    split: split.map(g => g.i),
    line: most <= .25 ? `Close all the way through. The biggest gap is ${names}${detail}.` : `You split most on ${names}${detail}.`,
  };
}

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
 * `versus`: the same film's other rating (the viewer's own on Rafayyy's page, Rafayyy's on a
 * friend's own), drawn as an outline, set beside this score, with where the two split most.
 */
export default function Autopsy({ entry, mine, versus = null }: { entry: Entry; mine: boolean; versus?: Versus | null }) {
  const scores = scoresOf(entry)!;
  const total = entry.total ?? 0;
  const imdb = entry.movie.imdb_rating ? Number(entry.movie.imdb_rating) : null;
  const line = findings(scores);
  // Whose is whose: on your own page this one is yours and the outline is Rafayyy's.
  const them = versus ? (mine ? OWNER : 'You') : null;
  const gap = versus ? splitOf(mine ? scores : versus.scores, mine ? versus.scores : scores) : { split: [], line: '' };

  return (
    <section className="autopsy" aria-labelledby="autopsy-heading">
      <div className="autopsy-dial">
        <DialFull
          apart
          scores={scores}
          bonus={entry.bonus === 1}
          total={total}
          compare={versus?.scores ?? null}
          compareName={mine ? OWNER : null}
          split={gap.split}
        />
      </div>

      <div className="autopsy-report">
        <h2 id="autopsy-heading" className="autopsy-title">The <em>autopsy</em></h2>
        {line && <p className="autopsy-line">{line}</p>}

        {/* Phones: the labels, as a list under the dial. Screen readers get them from the dial itself. */}
        <ul className="autopsy-parts" aria-hidden="true">
          {DIAL_FIELDS.map((f, i) => (
            <li key={f.key} className={`${i === 0 ? 'is-accent' : ''}${gap.split.includes(i) ? ' is-split' : ''}`.trim() || undefined}>
              <span>{f.label}</span>
              <b>{scores[i] ?? '–'}<small>/{f.max}</small></b>
              {versus && gap.split.includes(i) && <i className="autopsy-parts-vs">{them} {versus.scores[i] ?? '–'}</i>}
            </li>
          ))}
        </ul>

        <dl className={`autopsy-scores${versus ? ' is-versus' : ''}`}>
          <div className="is-mine">
            <dt>{versus ? (mine ? 'You' : OWNER) : mine ? 'Your score' : 'My score'}</dt>
            <dd>{total}</dd>
          </div>
          {versus && (
            <div className="autopsy-vs">
              <dt>{them}</dt>
              <dd><Link href={`/vault/${versus.id}`} aria-label={`${mine ? `${OWNER}’s` : 'Your'} rating, ${versus.total ?? '–'}: open it`}>{versus.total ?? '–'}</Link></dd>
            </div>
          )}
          {imdb ? <div><dt>IMDb</dt><dd>{imdb.toFixed(1)}</dd></div> : null}
          <div><dt>Bonus point</dt><dd>{entry.bonus ? '+1' : 'None'}</dd></div>
        </dl>

        {gap.line && <p className="autopsy-split">{gap.line}</p>}

        <p className="autopsy-foot">
          {versus && <span>The outline on the dial is {mine ? `${OWNER}’s` : 'your'} rating.</span>}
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
