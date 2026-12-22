'use client';

import { useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { RATE_NUDGE_COOKIE } from './rateTypes';

/** How long "Hide" keeps the note away. */
const HIDE_DAYS = 3;

/**
 * The Vault's note about films logged without a score, with a way into the quick-rate screen.
 * Hiding it sets a cookie, so the page leaves it out on the server and nothing flashes.
 */
export default function RateNudge({ left, scored, total }: { left: number; scored: number; total: number }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  const hide = () => {
    document.cookie = `${RATE_NUDGE_COOKIE}=1; path=/; max-age=${HIDE_DAYS * 86400}; samesite=lax`;
    setHidden(true);
  };
  const r = 15, c = 2 * Math.PI * r;
  return (
    <div className="rate-nudge">
      <svg className="rate-nudge-ring" viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r={r} />
        <circle cx="18" cy="18" r={r} className="is-done" strokeDasharray={`${(scored / total) * c} ${c}`} />
      </svg>
      <p className="rate-nudge-text">
        <strong>{left} film{left === 1 ? '' : 's'}</strong> still need{left === 1 ? 's' : ''} a score
        <span>{scored} of {total} scored<span className="rate-nudge-more">. One at a time, a few taps each</span>.</span>
      </p>
      <Link href="/vault/rate" className="btn-primary rate-nudge-go">Start<span> scoring</span></Link>
      <button type="button" className="icon-btn rate-nudge-hide" aria-label={`Hide for ${HIDE_DAYS} days`} data-tip="Hide for now" onClick={hide}>
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
