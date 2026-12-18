'use client';

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { CRACK_AT, type DoorEngine } from './doorEngine';

export interface DoorStageHandle { goTo: (index: number) => void; warm: (index: number) => void }

interface DoorStageProps {
  backdrops: string[];
  /** False on phones, which get the corridor instead: this one is hidden and does nothing. */
  active:    boolean;
  index:     number;
  onIndex:   (index: number) => void;
  controlRef?: Ref<DoorStageHandle>;
}

/** Phones hide this picture; a blank one keeps them from downloading it. */
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const AUTOPLAY_MS = 6000;
const SWING_MS = 1500;

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** crossorigin must match the <img> below so the browser reuses one download for both. */
function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
  return img.decode().then(() => img);
}
/** The same doorway for browsers without WebGL. `w` is the half-width at the floor, in %. */
const doorway = (w: number) => {
  const c = CRACK_AT * 100, t = w * 0.72;
  return `polygon(${c - t}% 0, ${c + t}% 0, ${c + w}% 100%, ${c - w}% 100%)`;
};

export default function DoorStage({ backdrops, active, index, onIndex, controlRef }: DoorStageProps) {
  const stageRef  = useRef<HTMLDivElement>(null);
  const stillRef  = useRef<HTMLImageElement>(null);
  const engineRef = useRef<DoorEngine | null>(null);
  const images    = useRef(new Map<string, Promise<HTMLImageElement>>());
  const busy      = useRef(false);
  const [shown, setShown]   = useState(index);   // the still on screen; trails `index` by one transition
  const [awake, setAwake]   = useState(true);    // on screen, tab visible
  const n = backdrops.length;

  const load = useCallback((i: number) => {
    const src = backdrops[i];
    let p = images.current.get(src);
    if (!p) {
      p = loadImage(src);
      p.catch(() => images.current.delete(src));
      images.current.set(src, p);
    }
    return p;
  }, [backdrops]);

  // Start WebGL once the page has settled; nothing needs it for the first few seconds.
  useEffect(() => {
    if (!active || n < 2 || reduced()) return;
    let dead = false;
    const start = async () => {
      try {
        const { DoorEngine } = await import('./doorEngine');
        if (dead || !stageRef.current) return;
        engineRef.current = new DoorEngine(stageRef.current);
      } catch (err) {
        console.warn('Hero: WebGL unavailable, using the CSS door.', err);
        stageRef.current?.querySelectorAll('canvas').forEach(c => c.remove());
      }
    };
    const ric = window.requestIdleCallback as typeof window.requestIdleCallback | undefined;
    const id = ric ? ric(start, { timeout: 3500 }) : window.setTimeout(start, 1500);
    return () => {
      dead = true;
      if (ric) window.cancelIdleCallback(id); else clearTimeout(id);
      engineRef.current?.destroy();
      engineRef.current = null;
    };
  }, [active, n]);

  // Fetch only the film that's up next, once the current one has arrived.
  useEffect(() => {
    if (!active || n < 2) return;
    let stale = false;
    load(shown)
      .then(() => load((shown + 1) % n))
      .then(img => { if (!stale && !busy.current) engineRef.current?.prime(img); })
      .catch(() => { /* retried when it's asked for */ });
    return () => { stale = true; };
  }, [active, shown, n, load]);

  /** Swap the still underneath, then uncover it once it can paint. */
  const settle = useCallback(async (target: number) => {
    setShown(target);
    await new Promise(r => requestAnimationFrame(r));
    await stillRef.current?.decode().catch(() => {});
    engineRef.current?.hide();
    busy.current = false;
  }, []);

  const zoomNow = () => {
    const t = stillRef.current && getComputedStyle(stillRef.current).transform;
    return t && t !== 'none' ? new DOMMatrixReadOnly(t).a : 1;
  };

  const goTo = useCallback(async (target: number) => {
    if (busy.current || target === shown) return;
    busy.current = true;
    let from: HTMLImageElement, to: HTMLImageElement;
    try {
      [from, to] = await Promise.all([load(shown), load(target)]);
    } catch {
      busy.current = false;
      return;
    }
    onIndex(target);
    const engine = engineRef.current;
    if (reduced()) return settle(target);
    if (engine) {
      engine.begin(from, to, zoomNow());
      await engine.swing(1, SWING_MS);
    } else if (stageRef.current) {
      const img = to.cloneNode() as HTMLImageElement;
      img.className = 'door-still door-fallback';
      stageRef.current.appendChild(img);
      await img.animate(
        [{ clipPath: doorway(0) }, { clipPath: doorway(1.2), offset: 0.25 }, { clipPath: doorway(112) }],
        { duration: SWING_MS, easing: 'ease-in-out', fill: 'forwards' },
      ).finished.catch(() => {});
      await settle(target);
      img.remove();
      return;
    }
    await settle(target);
  }, [shown, load, onIndex, settle]);

  useImperativeHandle(controlRef, () => ({
    goTo,
    warm: i => { load(i).then(img => { if (!busy.current) engineRef.current?.prime(img); }).catch(() => {}); },
  }), [goTo, load]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let onScreen = true;
    const sync = () => setAwake(onScreen && !document.hidden);
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }, { threshold: 0.05 });
    io.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', sync); };
  }, []);

  useEffect(() => {
    if (!active || !awake || n < 2 || reduced()) return;
    // An interval: a turn that lands mid-drag is skipped, and the next one still comes.
    const id = setInterval(() => goTo((shown + 1) % n), AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [active, awake, n, shown, goTo]);

  // Drag sideways to pull the doors open yourself. Let go early and they shut.
  const pull = useRef<{ x: number; w: number; target: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || busy.current || n < 2) return;
    pull.current = { x: e.clientX, w: e.currentTarget.clientWidth || 1, target: -1 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = async (e: React.PointerEvent) => {
    const g = pull.current, engine = engineRef.current;
    if (!g) return;
    const dx = (e.clientX - g.x) / g.w;
    if (!engine) {   // nothing to swing by hand: a swipe just asks for the next film
      if (Math.abs(dx) < 0.12) return;
      pull.current = null;
      goTo((shown + (dx < 0 ? 1 : n - 1)) % n);
      return;
    }
    if (g.target < 0) {
      if (Math.abs(dx) < 0.01) return;
      g.target = (shown + (dx < 0 ? 1 : n - 1)) % n;
      busy.current = true;
      try {
        const [from, to] = await Promise.all([load(shown), load(g.target)]);
        if (pull.current === g) engine.begin(from, to, zoomNow());
        else busy.current = false;   // let go before the image arrived
      } catch { busy.current = false; pull.current = null; }
      return;
    }
    if (engine.canvas.classList.contains('is-on')) engine.set(Math.min(Math.abs(dx) * 1.1, 1));
  };
  const onPointerUp = async () => {
    const g = pull.current, engine = engineRef.current;
    pull.current = null;
    if (!g || g.target < 0 || !engine || !engine.canvas.classList.contains('is-on')) return;
    if (engine.progress > 0.3) {
      onIndex(g.target);
      await engine.swing(1, 700);
      await settle(g.target);
    } else {
      await engine.swing(0, 350);
      engine.hide();
      busy.current = false;
    }
  };

  return (
    <div
      ref={stageRef}
      className="door-stage"
      role="group"
      aria-roledescription="carousel"
      aria-label="Featured films"
      tabIndex={0}
      onKeyDown={e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        goTo((shown + (e.key === 'ArrowRight' ? 1 : n - 1)) % n);
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <picture key={shown}>
        <source media="(max-width: 640px)" srcSet={BLANK} />
        <img
          ref={stillRef}
          src={backdrops[shown]}
          alt=""
          className="door-still"
          crossOrigin="anonymous"
          fetchPriority="high"
          draggable={false}
        />
      </picture>
    </div>
  );
}
