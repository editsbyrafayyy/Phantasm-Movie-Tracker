'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';
import type { HomeCard } from '@/lib/types';
import Tape from '@/components/ui/Tape';
import { useNear } from '@/components/ui/useNear';
import { RowArrows, rowFades, useRowScroll } from '@/components/browse/useRowScroll';

interface TapeRailProps {
  films:      HomeCard[];
  /** Names the row for its scroll buttons. */
  label:      string;
  heading:    ReactNode;
  count?:     ReactNode;
  from?:      string;
  currentId?: string;
  /** Empty slots after the tapes: films that exist but aren't in the vault. */
  missing?:   number;
  className?: string;
  style?:     CSSProperties;
}

/** A row of tapes on a plank. Spines only, until you pull one out. */
export default function TapeRail({ films, label, heading, count, from, currentId, missing = 0, className = '', style }: TapeRailProps) {
  const [nearRef, near] = useNear<HTMLElement>('600px');
  const { ref: trackRef, trackProps, dragging, ...row } = useRowScroll(`${films.length}${near}`);
  const [out, setOut] = useState<string | null>(null);

  return (
    <section ref={nearRef} className={`tape-shelf ${className}`} style={style}>
      <div className="category-header">
        <div className="category-header-title-group">{heading}{count}</div>
        {(row.canLeft || row.canRight) && <RowArrows row={row} label={label} />}
      </div>
      <div className={`category-carousel-wrapper${rowFades(row)}`}>
        <div className={`tape-track${dragging ? ' is-dragging' : ''}`} data-tapes ref={trackRef} {...trackProps}>
          {near && films.map(film => (
            <Tape key={film.id} film={film} from={from} current={film.id === currentId} out={out === film.id && !dragging} onOut={setOut} />
          ))}
          {near && Array.from({ length: missing }, (_, i) => <span key={i} className="tape-slot" aria-hidden="true" />)}
        </div>
        <div className="tape-plank" aria-hidden="true" />
      </div>
    </section>
  );
}
