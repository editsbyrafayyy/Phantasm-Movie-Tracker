'use client';

import type { HomeCard } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import IntentLink from '@/components/ui/IntentLink';
import { useNear } from '@/components/ui/useNear';
import { RowArrows, rowFades, useRowScroll } from '@/components/browse/useRowScroll';

/** "Hall of shame": every film rated Garbage gets a headstone. */
export default function Graveyard({ films }: { films: HomeCard[] }) {
  const [nearRef, near] = useNear<HTMLElement>('700px');
  const { ref: trackRef, trackProps, dragging, ...row } = useRowScroll(`${films.length}${near}`);

  return (
    <section ref={nearRef} className="graveyard">
      <div className="home-section-head">
        <PageHeader
          as="section"
          title="Hall of"
          accent="shame"
          subtitle="Rated Garbage. I watched these so you don’t have to."
          actions={<RowArrows row={row} label="Hall of shame" />}
        />
      </div>
      <div className={`category-carousel-wrapper${rowFades(row)}`}>
        <div className={`grave-track${dragging ? ' is-dragging' : ''}`} ref={trackRef} data-row-place="graveyard" {...trackProps}>
          {near && films.map((film, i) => (
            <IntentLink key={film.id} href={`/vault/${film.id}?from=%2F`} className={`grave cut-${i % 3}`} draggable={false}>
              <span className="grave-stone">
                {film.poster && (
                  // eslint-disable-next-line @next/next/no-img-element -- already sized by gridPosterUrl
                  <img src={film.poster} alt="" className="grave-ghost" loading="lazy" draggable={false} />
                )}
                <span className="grave-rip">Here lies</span>
                <span className="grave-title">{film.title}</span>
                {film.year && <span className="grave-year">{film.year}</span>}
                {film.total ? <span className="grave-score">{film.total}<small>/10</small></span> : null}
              </span>
              {film.runtime && <span className="grave-epitaph">{film.runtime} minutes I won’t get back</span>}
            </IntentLink>
          ))}
        </div>
        <div className="grave-ground" aria-hidden="true" />
      </div>
    </section>
  );
}
