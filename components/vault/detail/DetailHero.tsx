'use client';

import { Fragment, useRef, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import ScoreDial from '@/components/dial/ScoreDial';
import { scoresOf } from '@/lib/dial';
import { markReturn, readPlace, vaultHref } from '@/lib/vaultReturn';
import { SUBGENRE_HEX } from '@/lib/config';
import type { Entry } from '@/lib/types';
import { VERDICT_LABEL, VERDICT_STAMP, verdictColor } from '../verdict';
import Doors, { openDoors } from './Doors';
import { formatRuntime } from '../format';

const BLUR = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN88f8fAAXBAvwf/q4+AAAAAElRU5ErkJggg==';

interface DetailHeroProps {
  entry:     Entry;
  backHref:  string;
  backLabel: string;
  /** Other films in the vault by this director; 0 when there's nothing to link to. */
  byDirector: number;
  /** Action buttons rendered under the score row. */
  actions:   ReactNode;
}

/** The film's room: doors part over the backdrop, then title, meta, the verdict stamp with any score, and actions. */
export default function DetailHero({ entry, backHref, backLabel, byDirector, actions }: DetailHeroProps) {
  const router = useRouter();
  const doorsRef = useRef<HTMLDivElement>(null);
  const { movie } = entry;
  const title = movie.title ?? 'Unknown';
  const bgImg = movie.backdrop_url ?? movie.poster_url ?? null;
  const hasScore = entry.total !== null && entry.total > 0;
  const recColor = verdictColor(entry.recommend);
  const tags = (entry.secondary_tag ?? '').split(',').map(t => t.trim()).filter(Boolean);
  const scores = scoresOf(entry);
  const meta: ReactNode[] = [
    movie.year,
    movie.director && byDirector > 0
      ? (
        <Link key="director" href={`/vault?q=${encodeURIComponent(movie.director)}`} prefetch={false} className="vdetail-tag vdetail-director" title={`${byDirector} more by ${movie.director}`}>
          {movie.director} <span className="vdetail-director-more">+{byDirector} more</span>
        </Link>
      )
      : movie.director,
    formatRuntime(movie.runtime_min),
  ].filter(Boolean);

  /** Back to the vault means back to your place in it: same filters, same scroll position. */
  function goBack(e: React.MouseEvent) {
    if (backHref !== '/vault' || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const place = readPlace();
    if (!place) return;
    e.preventDefault();
    markReturn();
    router.push(vaultHref(place.query), { scroll: false });
  }

  return (
    <header className="vdetail-hero">
      {bgImg ? (
        <div className="vdetail-hero-media">
          <Image
            src={bgImg}
            alt=""
            fill
            className="vdetail-hero-img"
            sizes="100vw"
            priority
            placeholder="blur"
            blurDataURL={BLUR}
            onLoad={() => openDoors(doorsRef.current)}
          />
        </div>
      ) : (
        <div className="vdetail-hero-media vdetail-hero-fallback" />
      )}
      <Doors ref={doorsRef} />
      <div className="vdetail-hero-shade" aria-hidden="true" />

      <div className="vdetail-hero-inner">
        <Link href={backHref} className="vdetail-back" onClick={goBack}>
          <ArrowLeft size={16} aria-hidden="true" />
          {backLabel}
        </Link>

        <div className="vdetail-hero-body is-arriving">
          <h1 className="vdetail-title">{title}</h1>

          {meta.length > 0 && (
            <p className="vdetail-meta">
              {meta.map((m, i) => (
                <Fragment key={i}>
                  {i > 0 && <span className="vdetail-sep" aria-hidden="true">·</span>}
                  <span>{m}</span>
                </Fragment>
              ))}
            </p>
          )}

          {(entry.subgenre || tags.length > 0) && (
            <div className="vdetail-genre-row">
              {entry.subgenre && (
                <Link
                  href={`/vault?subgenre=${encodeURIComponent(entry.subgenre)}`}
                  className="vdetail-genre"
                  title={`All ${entry.subgenre} films`}
                >
                  <span className="vault-dot" style={{ background: SUBGENRE_HEX[entry.subgenre] ?? 'var(--red)' }} aria-hidden="true" />
                  {entry.subgenre}
                </Link>
              )}
              {tags.map(tag => (
                <Link
                  key={tag}
                  href={`/vault?tag=${encodeURIComponent(tag)}`}
                  className="vdetail-tag"
                  title={`All films tagged ${tag}`}
                >
                  {tag}
                </Link>
              ))}
            </div>
          )}

          <div className="vdetail-score-row">
            {hasScore && (
              <p className="vdetail-score" aria-label={`Score ${entry.total} out of 10`}>
                {scores && <ScoreDial scores={scores} bonus={entry.bonus === 1} size={92} className="vdetail-score-dial" />}
                <span className="vdetail-score-value">{entry.total}</span>
                <span className="vdetail-score-denom">/ 10</span>
              </p>
            )}
            {entry.recommend && recColor && (
              <p className="vdetail-stamp" style={{ '--verdict': recColor } as React.CSSProperties}>
                <span className="sr-only">Verdict: {VERDICT_LABEL[entry.recommend] ?? entry.recommend}</span>
                <span aria-hidden="true">{VERDICT_STAMP[entry.recommend] ?? entry.recommend}</span>
              </p>
            )}
            {!hasScore && !entry.recommend && <p className="vdetail-unscored">Not rated yet</p>}
          </div>

          <div className="vdetail-actions">{actions}</div>
        </div>
      </div>
    </header>
  );
}
