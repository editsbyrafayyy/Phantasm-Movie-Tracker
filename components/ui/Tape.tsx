'use client';

import { memo, useState } from 'react';
import { SUBGENRE_HEX } from '@/lib/config';
import type { HomeCard } from '@/lib/types';
import IntentLink from '@/components/ui/IntentLink';

/** Longer films come on thicker tapes: 90 min ≈ 33px, 3 hours ≈ 45px. */
const spineWidth = (runtime: number | null) => Math.round(Math.min(48, Math.max(30, 21 + (runtime ?? 95) / 7.5)));
/** Three label designs, picked from the film's id so a tape always looks the same. */
const labelStyle = (id: string) => parseInt(id.slice(-2), 16) % 3 || 0;

interface TapeProps {
  film:     HomeCard;
  /** Already URL-encoded path the film page's back button returns to. */
  from?:    string;
  /** The film this page is about: already half out of the box. */
  current?: boolean;
  out:      boolean;
  onOut:    (id: string | null) => void;
}

/** A film as a VHS spine. Slides out to show its cover: hover, focus, or a first tap. Lives inside a [data-tapes] element. */
const Tape = memo(function Tape({ film, from, current = false, out, onOut }: TapeProps) {
  const [seen, setSeen] = useState(false);   // the cover image loads the first time the tape comes out
  const [flip, setFlip] = useState(false);   // no room on the right: open to the left

  function pull(el: HTMLElement) {
    const track = el.closest('[data-tapes]')?.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    setFlip(!!track && box.right + box.height * (2 / 3) > track.right - 8);
    setSeen(true);
    onOut(film.id);
  }

  const verdict = film.recommend ? ` is-${film.recommend.toLowerCase()}` : '';
  return (
    <IntentLink
      href={`/vault/${film.id}${from ? `?from=${from}` : ''}`}
      className={`tape label-${labelStyle(film.id)}${verdict}${out ? ' is-out' : ''}${flip ? ' is-flipped' : ''}${current ? ' is-current' : ''}`}
      style={{ '--w': `${spineWidth(film.runtime)}px`, '--genre': SUBGENRE_HEX[film.subgenre] ?? '#6b6b6b' } as React.CSSProperties}
      draggable={false}
      aria-current={current ? 'page' : undefined}
      aria-label={[film.title, film.year, film.total ? `${film.total} out of 10` : null, film.recommend, current ? 'this film' : null].filter(Boolean).join(', ')}
      onPointerEnter={e => { if (e.pointerType === 'mouse') pull(e.currentTarget); }}
      onPointerLeave={e => { if (e.pointerType === 'mouse') onOut(null); }}
      onFocus={e => { if (e.currentTarget.matches(':focus-visible')) pull(e.currentTarget); }}
      onBlur={() => onOut(null)}
      onClick={e => {
        // Also kept from the page-load bar, which starts on any click on a link.
        const stay = () => { e.preventDefault(); e.nativeEvent.stopImmediatePropagation(); };
        if (current) { stay(); return; }
        // Touch: the first tap slides the tape out, the second opens the film.
        if (out || (e.nativeEvent as PointerEvent).pointerType === 'mouse' || e.detail === 0) return;
        stay();
        pull(e.currentTarget);
      }}
    >
      <span className="tape-spine">
        <span className="tape-title">{film.title}</span>
        {film.year && <span className="tape-year">{String(film.year).slice(2)}</span>}
      </span>
      <span className="tape-cover" aria-hidden="true">
        {seen && film.poster && (
          // eslint-disable-next-line @next/next/no-img-element -- already sized by gridPosterUrl
          <img src={film.poster} alt="" draggable={false} />
        )}
        <span className="tape-cover-info">
          {film.total ? <span className="tape-cover-score">{film.total}</span> : null}
          <span className="tape-cover-verdict">{[film.tv ? 'Series' : null, film.recommend].filter(Boolean).join(' · ')}</span>
        </span>
      </span>
    </IntentLink>
  );
});

export default Tape;
