'use client';

import { useEffect, useRef, useState } from 'react';

const HOLD_MS = 900;

/**
 * A destructive button you hold down while the earth fills in. Works with mouse, touch and
 * a held Enter/Space. Assistive tech that "clicks" without pressing goes straight through.
 */
export default function HoldButton({ label, onDone, disabled }: { label: string; onDone: () => void; disabled?: boolean }) {
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ref = useRef<HTMLButtonElement>(null);
  const pressed = useRef(false);   // this click came from a real press, so it isn't a synthetic one

  const stop = () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; setHint(true); }
    setHolding(false);
  };
  const start = () => {
    if (disabled || timer.current) return;
    setHolding(true);
    setHint(false);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHolding(false);
      navigator.vibrate?.(30);
      onDone();
    }, HOLD_MS);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // The dialog closes while the finger is still down. Without this, letting go would
  // "click" whatever is now underneath.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const claim = (e: TouchEvent) => e.preventDefault();
    el.addEventListener('touchstart', claim, { passive: false });
    return () => el.removeEventListener('touchstart', claim);
  }, []);

  const isPress = (e: React.KeyboardEvent) => e.key === 'Enter' || e.key === ' ';
  return (
    <button
      ref={ref}
      type="button"
      className={`btn-danger hold-btn${holding ? ' is-holding' : ''}`}
      style={{ '--hold': `${HOLD_MS}ms` } as React.CSSProperties}
      disabled={disabled}
      onPointerDown={e => { if (e.button === 0) { pressed.current = e.pointerType === 'mouse'; start(); } }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={e => { if (isPress(e)) { e.preventDefault(); if (!e.repeat) start(); } }}
      onKeyUp={e => { if (isPress(e)) { e.preventDefault(); stop(); } }}
      onBlur={stop}
      onContextMenu={e => e.preventDefault()}
      onClick={() => { if (!pressed.current) onDone(); pressed.current = false; }}
    >
      <span className="hold-btn-earth" aria-hidden="true" />
      <span className="hold-btn-label">{hint && !holding ? 'Keep holding' : label}</span>
    </button>
  );
}
