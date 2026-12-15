import { dialShapes } from '@/lib/dial';

interface ScoreDialProps {
  scores:     (number | null)[] | null;
  bonus?:     boolean;
  size:       number;
  /** Faint full-depth sockets behind the fills (off for tiny badges, where they're noise). */
  sockets?:   boolean;
  className?: string;
}

/** Static dial. Decorative: the score it accompanies carries the accessible text. */
export default function ScoreDial({ scores, bonus = false, size, sockets = true, className }: ScoreDialProps) {
  const s = dialShapes(scores, bonus);
  return (
    <svg
      className={`score-dial${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
    >
      {(sockets || !scores) && s.sockets.map(p => (
        <path key={p.key} className={`score-dial-socket${p.accent ? ' is-accent' : ''}`} d={p.d} />
      ))}
      {s.fills.map(p => (
        <path key={p.key} className={`score-dial-fill${p.accent ? ' is-accent' : ''}`} d={p.d} />
      ))}
      {s.bonus && <circle className="score-dial-bonus" cx="60" cy="60" r="8" />}
    </svg>
  );
}
