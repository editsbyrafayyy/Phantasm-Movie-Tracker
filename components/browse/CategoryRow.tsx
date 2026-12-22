'use client';

import Image from '@/components/ui/FadeImage';
import { usePathname } from 'next/navigation';
import { Film } from 'lucide-react';
import { motion } from 'framer-motion';
import { SUBGENRE_HEX } from '@/lib/config';
import type { HomeCard } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import IntentLink from '@/components/ui/IntentLink';
import { useNear } from '@/components/ui/useNear';
import { RowArrows, rowFades, useRowScroll } from './useRowScroll';

const BLUR = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88f8fAAXBAvwf/q4+AAAAAElRU5ErkJggg==';

interface CategoryRowProps {
  label:   string;
  entries: HomeCard[];
  /** Curated rows get a full section header (Bebas title + Playfair accent) instead of the small label. */
  heading?:  { title: string; accent?: string; subtitle?: string };
  /** Below-the-fold rows: hold the space and draw the cards as you approach. */
  lazy?:     boolean;
}

export default function CategoryRow({ label, entries, heading, lazy = false }: CategoryRowProps) {
  const from = encodeURIComponent(usePathname());
  const [nearRef, near] = useNear<HTMLElement>('700px', lazy);
  const { ref: trackRef, trackProps, dragging, ...row } = useRowScroll(`${entries.length}${near}`);

  if (entries.length === 0) return null;

  const nav = entries.length > 3 && <RowArrows row={row} label={label || 'row'} />;

  return (
    <section className="category-section" ref={nearRef}>
      {heading ? (
        <div className="home-section-head">
          <PageHeader as="section" title={heading.title} accent={heading.accent} subtitle={heading.subtitle} actions={nav} />
        </div>
      ) : (
        <div className="category-header">
          <div className="category-header-title-group">
            {label && <h2 className="category-heading">{label}</h2>}
            <span className="category-count">{entries.length} film{entries.length > 1 ? 's' : ''}</span>
          </div>
          {nav}
        </div>
      )}

      {/* Carousel Wrapper with Dynamic Edge Gradient Masks */}
      <div className={`category-carousel-wrapper${rowFades(row)}`}>
        <div className={`category-scroll-track${dragging ? ' is-dragging' : ''}${near ? '' : ' is-reserved'}`} ref={trackRef} data-row-place={`row:${label}`} {...trackProps}>
          {near && entries.map(film => (
            <motion.div
              key={film.id}
              className="stream-card"
              whileHover={{ scale: 1.03, y: -4 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 280, damping: 22 }}
            >
              <IntentLink href={`/vault/${film.id}?from=${from}`} className="stream-card-link" draggable={false}>
                <div className="stream-card-poster">
                  {film.poster ? (
                    <Image
                      src={film.poster}
                      alt=""
                      fill
                      className="stream-card-poster-img"
                      sizes="(max-width: 640px) 33vw, 160px"
                      placeholder="blur"
                      blurDataURL={BLUR}
                      draggable={false}
                    />
                  ) : (
                    <div
                      className="category-card-fallback"
                      style={{ background: `linear-gradient(160deg, #111 0%, ${SUBGENRE_HEX[film.subgenre] ?? '#333333'}22 100%)` }}
                    >
                      <Film size={32} aria-hidden="true" />
                    </div>
                  )}

                  <div className="stream-card-overlay" />

                  {film.tv && <span className="category-card-series">Series</span>}

                  {film.total !== null && film.total > 0 && (
                    <span className="movie-card-score" aria-label={`Score ${film.total} out of 10`}>
                      {film.total}
                    </span>
                  )}
                </div>

                <p className="stream-card-title category-card-title">{film.title}</p>
                {film.year && (
                  <p className="stream-card-year category-card-meta">
                    {film.year}{film.runtime ? ` · ${film.runtime} min` : ''}
                  </p>
                )}
              </IntentLink>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
