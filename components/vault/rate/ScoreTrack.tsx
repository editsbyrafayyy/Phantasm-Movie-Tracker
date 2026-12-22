'use client';

import { useRef } from 'react';

interface ScoreTrackProps {
  label:    string;
  max:      number;
  value:    number | null;
  onChange: (value: number) => void;
}

/** Scores move in quarter points, like the full form's dial. */
const STEP = 0.25;

export const formatScore = (v: number) => String(v);

/**
 * One category as a track you tap or drag along. A tap sets the score where you touched;
 * a sideways drag follows your finger. A vertical swipe that starts on a track still scrolls
 * the page and changes nothing, since nothing is set until the touch is clearly a tap or a drag.
 */
export default function ScoreTrack({ label, max, value, onChange }: ScoreTrackProps) {
  const rail = useRef<HTMLSpanElement>(null);
  const press = useRef<{ x: number; y: number; dragging: boolean } | null>(null);
  const steps = Math.round(max / STEP);

  const valueAt = (clientX: number) => {
    const r = rail.current!.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    return Math.round(f * steps) * STEP;
  };
  const set = (v: number) => {
    if (v === value) return;
    onChange(v);
    navigator.vibrate?.(4);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const now = value ?? 0;
    const next = {
      ArrowRight: now + STEP, ArrowUp: now + STEP, ArrowLeft: now - STEP, ArrowDown: now - STEP,
      Home: 0, End: max, PageUp: now + 1, PageDown: now - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    set(Math.max(0, Math.min(max, next)));
  };

  return (
    <div className={`qr-row${value === null ? '' : ' is-set'}`}>
      <span className="qr-row-label" id={`qr-${label}`}>
        {label}<small>/{max}</small>
      </span>
      <div
        className="qr-track"
        role="slider"
        tabIndex={0}
        aria-labelledby={`qr-${label}`}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value ?? undefined}
        aria-valuetext={value === null ? 'Not scored yet' : `${value} out of ${max}`}
        onKeyDown={onKeyDown}
        onPointerDown={e => {
          if (e.button !== 0) return;
          press.current = { x: e.clientX, y: e.clientY, dragging: e.pointerType === 'mouse' };
          if (e.pointerType === 'mouse') {
            e.currentTarget.setPointerCapture(e.pointerId);
            set(valueAt(e.clientX));
          }
        }}
        onPointerMove={e => {
          const p = press.current;
          if (!p) return;
          if (!p.dragging) {
            const dx = Math.abs(e.clientX - p.x);
            if (dx < 6 || dx < Math.abs(e.clientY - p.y)) return;
            p.dragging = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          set(valueAt(e.clientX));
        }}
        onPointerUp={e => {
          const p = press.current;
          press.current = null;
          if (p && !p.dragging) set(valueAt(e.clientX));
        }}
        onPointerCancel={() => { press.current = null; }}
        style={{ '--f': value === null ? 0 : value / max } as React.CSSProperties}
      >
        <span ref={rail} className="qr-rail">
          <span className="qr-fill" />
          {Array.from({ length: steps + 1 }, (_, i) => (
            <span
              key={i}
              className={`qr-tick${i % 4 === 0 ? ' is-whole' : ''}${value !== null && i * STEP <= value ? ' is-on' : ''}`}
              style={{ left: `${(i / steps) * 100}%` }}
            />
          ))}
          <span className="qr-knob" />
        </span>
      </div>
      <span className="qr-row-value" aria-hidden="true">{value === null ? '—' : formatScore(value)}</span>
    </div>
  );
}
