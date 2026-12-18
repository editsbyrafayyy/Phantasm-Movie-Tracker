import { memo } from 'react';
import { SUBGENRE_HEX } from '@/lib/config';
import { tapeArtUrl } from '@/components/vault/posterSrc';
import { VERDICT_SHORT } from '@/components/vault/verdict';
import type { HomeCard } from '@/lib/types';
import IntentLink from '@/components/ui/IntentLink';

/** Stacked by hand: each tape sits a few pixels off, always the same few for the same film. */
const nudge = (id: string) => parseInt(id.slice(-3), 16) % 10 || 0;

interface TapeProps {
  film:     HomeCard;
  /** Already URL-encoded path the film page's back button returns to. */
  from?:    string;
  /** The film this page is about. */
  current?: boolean;
}

/** A film as a VHS tape lying flat: genre stripe, a strip of the cover, the title, and what I made of it. */
const Tape = memo(function Tape({ film, from, current = false }: TapeProps) {
  const { id, title, year, total, recommend, subgenre, poster } = film;
  const scored = !!total && total > 0;
  const art = tapeArtUrl(poster);
  return (
    <IntentLink
      href={`/vault/${id}${from ? `?from=${from}` : ''}`}
      className={`tape${recommend ? ` is-${recommend.toLowerCase()}` : ''}${current ? ' is-current' : ''}`}
      style={{ '--genre': SUBGENRE_HEX[subgenre] ?? '#6b6b6b', '--nudge': `${nudge(id)}px` } as React.CSSProperties}
      draggable={false}
      data-film={id}
      aria-current={current ? 'page' : undefined}
      aria-label={[title, year, scored ? `${total} out of 10` : null, recommend ? VERDICT_SHORT[recommend] : null, current ? 'this film' : null].filter(Boolean).join(', ')}
    >
      <span className="tape-art">
        {/* eslint-disable-next-line @next/next/no-img-element -- already thumbnail-sized */}
        {art && <img src={art} alt="" loading="lazy" decoding="async" draggable={false} />}
      </span>
      <span className="tape-title">{title}</span>
      {year && <span className="tape-year">{year}</span>}
      {(scored || recommend) && (
        <span className={`tape-end${scored ? ' is-score' : ''}`}>{scored ? total : VERDICT_SHORT[recommend!]}</span>
      )}
    </IntentLink>
  );
});

export default Tape;
