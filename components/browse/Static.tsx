'use client';

import { useEffect, useRef, useState } from 'react';

const LEAST = 300, CLOSE = 300;

/**
 * Retuning an old TV. Changing `channel` fills the box with static until the new picture is
 * ready (unless `quiet`: typing a search clears the genre), then the static collapses to a bright line and is gone. Only transforms and opacity move.
 */
export default function Static({ channel, busy, quiet = false }: { channel: string; busy: boolean; quiet?: boolean }) {
  const [tuned, setTuned] = useState(channel);
  const [phase, setPhase] = useState<'off' | 'on' | 'closing'>('off');
  const since = useRef(0);

  // In the cache before the first change needs it.
  useEffect(() => { new Image().src = '/static.png'; }, []);

  if (tuned !== channel) { setTuned(channel); if (!quiet) setPhase('on'); }

  useEffect(() => {
    if (phase === 'on') since.current = performance.now();
  }, [phase, tuned]);

  useEffect(() => {
    if (phase === 'off' || (phase === 'on' && busy)) return;
    const wait = phase === 'closing' ? CLOSE : Math.max(0, LEAST - (performance.now() - since.current));
    const id = setTimeout(() => setPhase(phase === 'on' ? 'closing' : 'off'), wait);
    return () => clearTimeout(id);
  }, [phase, busy, tuned]);

  if (phase === 'off') return null;
  return (
    <div className={`tv-static is-${phase}`} aria-hidden="true">
      <span className="tv-static-noise"><i /></span>
      <span className="tv-static-line" />
    </div>
  );
}
