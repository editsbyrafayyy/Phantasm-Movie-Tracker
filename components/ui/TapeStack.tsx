'use client';

import { useState, type ReactNode } from 'react';
import type { HomeCard } from '@/lib/types';
import Tape from '@/components/ui/Tape';
import { VERDICT_SHORT, verdictColor } from '@/components/vault/verdict';

/** Phones show this many before the button; matches the nth-child rule in globals.css. */
const PHONE_CUT = 14;

interface TapeStackProps {
  films:      HomeCard[];
  from?:      string;
  currentId?: string;
  /** Films that exist but aren't in the vault, shown as one empty slot. */
  missing?:   number;
  /** Show this many at first, with a button for the rest. */
  cut?:       number;
  /** Wide screens: the cover of the tape you're pointing at, beside the stack. */
  preview?:   boolean;
  /** A link set beside the "Show all" button. */
  foot?:      ReactNode;
}

/** Tapes stacked flat, in as many columns as fit. Titles read left to right. */
export default function TapeStack({ films, from, currentId, missing = 0, cut, preview = false, foot }: TapeStackProps) {
  const [open, setOpen] = useState(false);
  const [pointed, setPointed] = useState<string | null>(null);
  const cutting = !!cut && !open && films.length > PHONE_CUT;
  const shown = cutting ? films.slice(0, cut) : films;
  const film = preview ? films.find(f => f.id === pointed) ?? films[0] : null;

  return (
    <div className={`tape-shelf${preview ? ' has-preview' : ''}`}>
      <div className="tape-shelf-main">
        <ul
          className={`tape-stack${cutting ? ' is-cut' : ''}`}
          onPointerOver={preview ? e => {
            const id = (e.target as Element).closest<HTMLElement>('[data-film]')?.dataset.film;
            if (id && e.pointerType === 'mouse') setPointed(id);
          } : undefined}
        >
          {shown.map(f => <li key={f.id}><Tape film={f} from={from} current={f.id === currentId} /></li>)}
          {missing > 0 && <li className="tape-slot">{missing} more not logged yet</li>}
        </ul>
        {(cutting || foot) && (
          <div className="tape-more-row">
            {cutting && (
              <button type="button" className={`btn-secondary tape-more${films.length <= cut! ? ' is-phone' : ''}`} onClick={() => setOpen(true)}>
                Show all {films.length}
              </button>
            )}
            {foot}
          </div>
        )}
      </div>
      {film && (
        <aside className="tape-preview" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- already sized by gridPosterUrl */}
          {film.poster && <img src={film.poster} alt="" loading="lazy" draggable={false} />}
          <p className="tape-preview-title">{film.title}</p>
          <p className="tape-preview-meta">{[film.year, film.runtime ? `${film.runtime} min` : null].filter(Boolean).join(' · ')}</p>
          {film.recommend && (
            <p className="tape-preview-verdict" style={{ color: verdictColor(film.recommend) }}>
              {film.total ? `${film.total} · ` : ''}{VERDICT_SHORT[film.recommend]}
            </p>
          )}
        </aside>
      )}
    </div>
  );
}
