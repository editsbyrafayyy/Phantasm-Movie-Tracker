'use client';

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import DialFull from './DialFull';

export interface InspectedFilm {
  id:        string;
  title:     string;
  meta:      string;
  verdict:   string | null;
  verdictColor?: string;
  scores:    (number | null)[];
  bonus:     boolean;
  total:     number;
}

interface InspectorApi {
  open:  (film: InspectedFilm, anchor: Element) => void;
  close: (id: string) => void;
}

const Ctx = createContext<InspectorApi | null>(null);

/** Badge handlers: open on mouse hover only. Touch taps fall through to the card link. */
export function useDialInspector() {
  return useContext(Ctx);
}

const W = 330, M = 12;

/**
 * Glass panel that opens beside a card's score badge on mouse hover and plays the sweep.
 * Mounted once per grid. Does nothing on touch-only devices.
 */
export function DialInspectorProvider({ children }: { children: ReactNode }) {
  const [film, setFilm] = useState<InspectedFilm | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const anchorRef = useRef<Element | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const fine = useRef(false);

  useEffect(() => {
    const mq = matchMedia('(hover: hover) and (pointer: fine)');
    fine.current = mq.matches;
    const onChange = () => { fine.current = mq.matches; };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const open = useCallback((f: InspectedFilm, anchor: Element) => {
    if (!fine.current) return;
    anchorRef.current = anchor;
    setPos(null);
    setFilm(prev => (prev?.id === f.id ? prev : f));
  }, []);
  const close = useCallback((id: string) => {
    setFilm(prev => (prev?.id === id ? null : prev));
  }, []);

  // Place beside the badge: right if it fits, else left, else centred; always on screen.
  useLayoutEffect(() => {
    if (!film || !anchorRef.current || !panelRef.current) return;
    const r = anchorRef.current.getBoundingClientRect(), h = panelRef.current.offsetHeight;
    let x = r.right + M;
    if (x + W > innerWidth - M) x = r.left - M - W;
    if (x < M) x = Math.max(M, Math.min(innerWidth - W - M, r.left + r.width / 2 - W / 2));
    const y = Math.max(M, Math.min(innerHeight - h - M, r.top + r.height / 2 - h / 2));
    setPos({ x, y });
  }, [film]);

  useEffect(() => {
    if (!film) return;
    const shut = () => setFilm(null);
    addEventListener('scroll', shut, { passive: true });
    addEventListener('resize', shut);
    return () => { removeEventListener('scroll', shut); removeEventListener('resize', shut); };
  }, [film]);

  const api = useMemo(() => ({ open, close }), [open, close]);

  return (
    <Ctx.Provider value={api}>
      {children}
      {film && createPortal(
        <div
          ref={panelRef}
          className={`dial-inspector${pos ? ' is-on' : ''}`}
          style={pos ? { left: pos.x, top: pos.y } : undefined}
          aria-hidden="true"
        >
          <div className="dial-inspector-head">
            <div>
              <p className="dial-inspector-title">{film.title}</p>
              {film.meta && <p className="dial-inspector-meta">{film.meta}</p>}
            </div>
            {film.verdict && (
              <span className="dial-inspector-verdict" style={{ '--verdict': film.verdictColor } as React.CSSProperties}>
                <span className="vault-dot" />
                {film.verdict}
              </span>
            )}
          </div>
          <DialFull key={film.id} scores={film.scores} bonus={film.bonus} total={film.total} play="mount" interactive={false} />
        </div>,
        document.body,
      )}
    </Ctx.Provider>
  );
}
