import type { VerdictContext } from '@/lib/related';
import { VERDICTS, VERDICT_SHORT, verdictColor, type Verdict } from '../verdict';

const LINE: Record<Verdict, (n: number) => string> = {
  Peak:    n => (n === 1 ? 'The only Peak film in here.' : `One of ${n} Peak films.`),
  Yes:     n => (n === 1 ? 'The only recommended film in here.' : `One of ${n} films worth recommending.`),
  No:      n => (n === 1 ? 'The only film in here to skip.' : `One of ${n} films to skip.`),
  Garbage: n => (n === 1 ? 'The only film in here marked Garbage.' : `One of ${n} films marked Garbage.`),
};

/** Where the verdict sits among every other one in the vault. Stands in for the Dial on films without a score. */
export default function VerdictPanel({ verdict, subgenre, context }: { verdict: Verdict; subgenre: string; context: VerdictContext }) {
  const { counts, inSubgenre } = context;
  const genre = subgenre.replace(' (Non-Horror)', '');
  return (
    <section className="vdetail-standing" aria-labelledby="vdetail-standing-heading">
      <h2 id="vdetail-standing-heading" className="vdetail-standing-line">{LINE[verdict](counts[verdict])}</h2>
      <p className="vdetail-standing-sub">
        {inSubgenre > 1 ? `${inSubgenre} of them are ${genre}, this one included.` : `The only ${genre} among them.`}
      </p>
      <ul className="vdetail-standing-bars">
        {VERDICTS.filter(v => counts[v] > 0).map(v => (
          <li key={v} className={v === verdict ? 'is-this' : undefined} style={{ '--verdict': verdictColor(v), flexGrow: counts[v] } as React.CSSProperties}>
            <span className="vdetail-standing-bar" aria-hidden="true" />
            <span className="vdetail-standing-label">{VERDICT_SHORT[v]}</span>
            <span className="vdetail-standing-count">{counts[v]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
