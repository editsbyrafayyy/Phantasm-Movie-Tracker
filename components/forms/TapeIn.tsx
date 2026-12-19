'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';

/** Saved: the tape drops into the machine, the machine takes it, and the display reads the score. Tap to skip. */
export default function TapeIn({ children, reading, title, onDone }: { children: ReactNode; reading: string; title: string; onDone: () => void }) {
  const still = useReducedMotion();
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);
  useEffect(() => {
    const id = setTimeout(() => done.current(), still ? 1100 : 2300);
    return () => clearTimeout(id);
  }, [still]);

  return (
    <div className="tape-in" role="status" aria-label={`${title} added to your vault.`} onClick={() => done.current()}>
      <div className="tape-in-scene" aria-hidden="true">
        <div className="tape-in-drop">{children}</div>
        <div className="vcr">
          <span className="vcr-slot" />
          <span className="vcr-display">{reading}</span>
          <span className="vcr-buttons"><i /><i /><i /></span>
        </div>
      </div>
      <p className="tape-in-note" aria-hidden="true">Added to your vault</p>
    </div>
  );
}
