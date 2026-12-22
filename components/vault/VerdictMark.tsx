import type { CSSProperties } from 'react';
import { VERDICTS, VERDICT_LABEL, VERDICT_WORD, verdictColor, type Verdict } from './verdict';

/**
 * A verdict as a word over a four-step gauge, Garbage to Peak, lit up to where this one sits.
 * Sits beside a score. `label` is the small caption above the word; pass null to leave it out.
 */
export default function VerdictMark({ verdict, label = 'Verdict', className }: {
  verdict: string;
  label?: string | null;
  className?: string;
}) {
  const at = VERDICTS.indexOf(verdict as Verdict);
  if (at < 0) return null;
  const rank = VERDICTS.length - at;   // Peak 4 … Garbage 1
  return (
    <p className={`verdict-mark${(VERDICT_WORD[verdict] ?? verdict).length > 8 ? ' is-long' : ''}${className ? ` ${className}` : ''}`} style={{ '--verdict': verdictColor(verdict) } as CSSProperties}>
      {label && <span className="verdict-mark-label" aria-hidden="true">{label}</span>}
      <span className="sr-only">Verdict: {VERDICT_LABEL[verdict] ?? verdict}</span>
      <span className="verdict-mark-word" aria-hidden="true">{VERDICT_WORD[verdict] ?? verdict}</span>
      <span className="verdict-mark-gauge" aria-hidden="true">
        {VERDICTS.map((v, i) => (
          <i key={v} className={i < rank ? 'is-on' : undefined} style={{ '--i': i } as CSSProperties} />
        ))}
      </span>
    </p>
  );
}
