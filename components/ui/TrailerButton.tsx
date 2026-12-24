'use client';

import { useEffect, useState } from 'react';
import { Clapperboard } from 'lucide-react';
import Modal from '@/components/ui/Modal';

/** Trailers already looked up this visit, by "type:id" (null: there isn't one). */
const found = new Map<string, string | null>();

interface TrailerButtonProps {
  title:       string;
  /** Known already (the title page has TMDB's videos): shown at once. */
  trailerKey?: string | null;
  /** Otherwise looked up quietly once the page is idle; the button appears only if there is one. */
  tmdbId?:     number | null;
  type?:       'movie' | 'tv';
  className?:  string;
}

/** "Trailer": plays the title's YouTube trailer in a pop-up, without leaving the page. */
export default function TrailerButton({ title, trailerKey, tmdbId, type = 'movie', className = 'btn-secondary' }: TrailerButtonProps) {
  const cacheKey = `${type}:${tmdbId}`;
  const [looked, setLooked] = useState<string | null>(() => (tmdbId ? found.get(cacheKey) ?? null : null));
  const [open, setOpen] = useState(false);
  const key = trailerKey ?? looked;

  useEffect(() => {
    if (trailerKey !== undefined || !tmdbId || found.has(cacheKey)) return;
    const ctrl = new AbortController();
    const run = () => {
      fetch(`/api/tmdb/trailer?id=${tmdbId}&type=${type}`, { signal: ctrl.signal })
        .then(r => (r.ok ? r.json() : { key: null }))
        .then((d: { key?: string | null }) => { found.set(cacheKey, d.key ?? null); setLooked(d.key ?? null); })
        .catch(() => { /* offline or aborted: no button */ });
    };
    // After the page has settled: the trailer is never what you came for first.
    // Safari has no requestIdleCallback.
    const canIdle = typeof window.requestIdleCallback === 'function';
    const idle = canIdle ? window.requestIdleCallback(run, { timeout: 2500 }) : setTimeout(run, 1200);
    return () => {
      ctrl.abort();
      if (canIdle) window.cancelIdleCallback(idle as number); else clearTimeout(idle);
    };
  }, [trailerKey, tmdbId, type, cacheKey]);

  if (!key) return null;
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <Clapperboard size={16} aria-hidden="true" />
        Trailer
      </button>
      {open && (
        <Modal onClose={() => setOpen(false)} title={<>{title} <em className="trailer-title-accent">trailer</em></>} size="lg" className="trailer-modal">
          <div className="trailer-frame">
            <iframe
              src={`https://www.youtube.com/embed/${key}?autoplay=1&rel=0&playsinline=1`}
              title={`${title} trailer`}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        </Modal>
      )}
    </>
  );
}
