'use client';

import { useCallback, useEffect, useState, useRef, useMemo, useSyncExternalStore } from 'react';
import Link  from 'next/link';
import { Play } from 'lucide-react';
import type { HeroSlide } from '@/lib/types';
import ScoreDial from '@/components/dial/ScoreDial';
import DoorStage, { type DoorStageHandle } from './DoorStage';
import Corridor from './Corridor';
import { extractDominantColor, vivid } from '@/lib/posterColor';
import { tapeArtUrl } from '@/components/vault/posterSrc';

interface HeroCarouselProps {
  slides:      HeroSlide[];
  canStream:   boolean;
  totalFilms:  number;
}

const MOBILE_QUERY = '(max-width: 640px)';

function subscribeMobile(cb: () => void) {
  const mq = window.matchMedia(MOBILE_QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}
const getMobile = () => window.matchMedia(MOBILE_QUERY).matches;
/** Unknown on the server: both heroes are sent, and CSS and <picture> decide which one shows and loads. */
const getMobileServer = () => null;

function HeroText({ film, eyebrow, canStream }: { film: HeroSlide; eyebrow: string; canStream: boolean }) {
  return (
    <>
      <p className="hero-eyebrow">{eyebrow}</p>
      <h1 className="hero-title">{film.title}</h1>
      {film.total !== null && film.total > 0 && (
        <div className="hero-score-row">
          {film.scores && <ScoreDial scores={film.scores} bonus={film.bonus} size={62} className="hero-dial" />}
          <span className="hero-score">{film.total}</span>
          <span className="hero-score-denom">/ 10</span>
        </div>
      )}
      {film.year && (
        <p className="hero-meta">
          {film.year}
          {film.director && <> &middot; {film.director}</>}
          {film.runtime && <> &middot; {film.runtime} min</>}
        </p>
      )}
      <div className="hero-actions">
        {/* Streaming is members-only, so guests don't see the button at all. */}
        {canStream && (
          <Link href={`/stream/${film.streamId ?? film.id}`} prefetch={false} className="btn-watch">
            <Play size={16} fill="currentColor" aria-hidden="true" />
            Watch now
          </Link>
        )}
        <Link href={`/vault/${film.id}`} className="btn-edit">
          View details
        </Link>
      </div>
    </>
  );
}

/** Light from the open door, in the film's own colour, spilling out from under the hero onto the page. */
function DoorLight({ film }: { film: HeroSlide }) {
  const [lights, setLights] = useState<{ id: string; color: string }[]>([]);
  const art = tapeArtUrl(film.poster);
  useEffect(() => {
    let alive = true;
    (art ? extractDominantColor(art) : Promise.resolve(null)).then(rgb => {
      if (alive) setLights(l => [...l.filter(x => x.id !== film.id).slice(-1), { id: film.id, color: vivid(rgb) }]);
    });
    return () => { alive = false; };
  }, [art, film.id]);
  return (
    <div className="door-light" aria-hidden="true">
      {lights.map(l => <span key={l.id} style={{ '--light': l.color } as React.CSSProperties} />)}
    </div>
  );
}

export default function HeroCarousel({
  slides,
  canStream,
  totalFilms,
}: HeroCarouselProps) {
  const [current, setCurrent] = useState(0);
  // The text animates in on slide changes, never on first paint.
  const [moved, setMoved] = useState(false);
  const doorRef = useRef<DoorStageHandle | null>(null);
  const isMobile = useSyncExternalStore(subscribeMobile, getMobile, getMobileServer);

  const toDoor = useCallback((i: number) => { if (i) setMoved(true); setCurrent(i); }, []);
  const backdrops = useMemo(() => slides.map(s => s.backdrop), [slides]);

  if (!slides.length) return null;

  const film = slides[Math.min(current, slides.length - 1)];

  return (
    <div className="hero-carousel">
      <DoorLight film={film} />
      <div className="corridor">
        <Corridor slides={slides} active={isMobile === true} onIndex={toDoor} />
        <div className={`corridor-text${moved ? ' is-moved' : ''}`} key={current}>
          <HeroText film={film} eyebrow={`My top rated · door ${current + 1} of ${slides.length}`} canStream={canStream} />
        </div>
      </div>

      <div className="hero-morph-wrapper">
        <DoorStage
          controlRef={doorRef}
          backdrops={backdrops}
          active={isMobile === false}
          index={current}
          onIndex={i => { setMoved(true); setCurrent(i); }}
        />
        <div className="hero-vignette" />
        <div className="hero-gradient-left" />
        <div className="hero-gradient-bottom" />

        <div className={`hero-content${moved ? ' hero-content-anim' : ''}`} key={current}>
          <HeroText film={film} eyebrow={`My top rated · ${totalFilms} films logged`} canStream={canStream} />
        </div>

        {slides.length > 1 && (
          <div className="hero-dots" role="group" aria-label="Choose featured film">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                className={`hero-dot${i === current ? ' active' : ''}`}
                onClick={() => doorRef.current?.goTo(i)}
                onPointerEnter={() => doorRef.current?.warm(i)}
                aria-label={`Show ${s.title}`}
                aria-current={i === current ? 'true' : undefined}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
