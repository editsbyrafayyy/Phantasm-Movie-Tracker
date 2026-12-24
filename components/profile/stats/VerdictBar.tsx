import Link from 'next/link';
import { RECOMMEND_COLOR } from '@/lib/config';
import { vaultLink } from './vaultLink';

/** Stacked bar + legend of Peak / Yes / No / Garbage verdicts. Each opens those films in the Vault. */
export default function VerdictBar({ verdicts, of }: { verdicts: { label: string; count: number }[]; of?: string }) {
  const total = verdicts.reduce((s, v) => s + v.count, 0);
  if (!total) return null;
  return (
    <div className="profile-verdicts">
      {/* The bar is for pointing at; the legend below holds the same links for keyboards and screen readers. */}
      <div className="stat-stack-bar" aria-hidden="true">
        {verdicts.map(v => (
          <Link key={v.label} href={vaultLink({ verdict: v.label }, of)} tabIndex={-1} title={`${v.label}: ${v.count}`} style={{ width: `${(v.count / total) * 100}%`, background: RECOMMEND_COLOR[v.label] }} />
        ))}
      </div>
      <ul className="stat-legend">
        {verdicts.map(v => (
          <li key={v.label}>
            <Link href={vaultLink({ verdict: v.label }, of)} className="stat-legend-item is-link">
              <span className="stat-legend-dot" style={{ background: RECOMMEND_COLOR[v.label] }} />
              {v.label} <strong>{v.count}</strong>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
