'use client';

import DialFull from '@/components/dial/DialFull';
import { scoresOf } from '@/lib/dial';
import ScoreGuide from './ScoreGuide';
import type { Entry } from '@/lib/types';

/**
 * The entry's score as a dial: every category labelled around the ring, the sweep plays when it
 * scrolls into view, and hovering or tapping a segment reads it out in the centre.
 * `compare` (the viewer's own rating of the same film) is drawn as an outline on top.
 */
export default function ScoreBreakdown({ entry, compare = null }: { entry: Entry; compare?: (number | null)[] | null }) {
  const scores = scoresOf(entry);

  return (
    <section className="vdetail-breakdown" aria-labelledby="vdetail-breakdown-heading">
      <h2 id="vdetail-breakdown-heading" className="vdetail-side-title">Score breakdown</h2>

      {scores ? (
        <>
          <DialFull
            scores={scores}
            bonus={entry.bonus === 1}
            total={entry.total ?? 0}
            compare={compare}
            className="vdetail-dial"
          />
          <p className="vdetail-dial-note">
            {compare
              ? <>Solid is this rating, the outline is yours. <span className="vdetail-dial-hint">Tap or hover a segment to compare.</span></>
              : <>Each segment is a category, sized by what it&rsquo;s worth. <span className="vdetail-dial-hint">Tap or hover one to read it.</span></>}
          </p>
          <p className="vdetail-dial-bonus">
            <span>Bonus point</span>
            <strong className={entry.bonus ? 'is-on' : undefined}>{entry.bonus ? '+1' : 'None'}</strong>
          </p>
        </>
      ) : (
        <p className="vdetail-side-empty">
          Not scored yet. The breakdown appears once this film is rated.
        </p>
      )}

      <details className="vdetail-howto">
        <summary>How the scoring works</summary>
        <ScoreGuide />
      </details>
    </section>
  );
}
