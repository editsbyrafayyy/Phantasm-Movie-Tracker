'use client';

import { useEffect, useRef, useState } from 'react';
import { DIAL, dialSegments, fillRadius, polar, segmentPath, type DialSegment } from '@/lib/dial';

interface TurnDialProps {
  scores:   (number | null)[];
  bonus:    boolean;
  total:    number;
  onScore:  (index: number, value: number) => void;
  disabled?: boolean;
}

const C = 80;            // centre of the 160 box
const RING = 66;         // radius the knob rides on
const SWEEP = 300;       // degrees from empty to full; the gap sits at the bottom
const START = 210;
const STEP = 0.05;

const snap = (v: number, max: number) => Math.min(max, Math.max(0, Math.round(v / STEP) * STEP));
const tidy = (v: number) => +v.toFixed(2);

function arc(r: number, a0: number, a1: number) {
  const [x0, y0] = polar(C, C, r, a0), [x1, y1] = polar(C, C, r, a1);
  return `M${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)},${y1.toFixed(2)}`;
}

/**
 * Score by turning: pick a category on the dial, then drag the ring (or use the arrow keys).
 * The number boxes underneath stay in step and take exact values.
 */
export default function TurnDial({ scores, bonus, total, onScore, disabled }: TurnDialProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [sel, setSel] = useState(0);
  const last = useRef<number | null>(null);   // raw, unsnapped value while turning
  const prevAngle = useRef(0);

  // touch-action doesn't reach shapes inside an SVG, so a finger on the ring would scroll
  // the page. Only the ring claims the touch; the rest of the dial still scrolls.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const claim = (e: TouchEvent) => {
      if ((e.target as Element).closest('.turn-grab, .turn-knob')) e.preventDefault();
    };
    svg.addEventListener('touchstart', claim, { passive: false });
    return () => svg.removeEventListener('touchstart', claim);
  }, []);

  const segs = dialSegments(scores);
  const s = segs[sel];
  const value = s.value ?? 0;
  const knob = START + SWEEP * (value / s.max);
  const [kx, ky] = polar(C, C, RING, knob);

  function angleOf(e: React.PointerEvent) {
    const box = svgRef.current!.getBoundingClientRect();
    return (Math.atan2(e.clientX - box.left - box.width / 2, -(e.clientY - box.top - box.height / 2)) * 180) / Math.PI;
  }

  function commit(v: number) {
    const next = tidy(snap(v, s.max));
    if (next === s.value) return;
    onScore(sel, next);
    // A tick you can feel, where phones support it.
    if (Math.round(next / STEP) % 2 === 0) navigator.vibrate?.(4);
  }

  function down(e: React.PointerEvent<SVGElement>) {
    if (disabled || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    prevAngle.current = angleOf(e);
    last.current = value;
    // Pressing the ring away from the knob jumps there.
    const rel = ((prevAngle.current - START) % 360 + 360) % 360;
    const off = Math.abs(((prevAngle.current - knob + 540) % 360) - 180);
    if (off > 14 && rel <= SWEEP) { last.current = (rel / SWEEP) * s.max; commit(last.current); }
  }
  function move(e: React.PointerEvent) {
    if (last.current === null) return;
    const a = angleOf(e);
    const turn = ((a - prevAngle.current + 540) % 360) - 180;   // shortest way round
    prevAngle.current = a;
    last.current = Math.min(s.max, Math.max(0, last.current + (turn / SWEEP) * s.max));
    commit(last.current);
  }
  const up = () => { last.current = null; };

  function key(e: React.KeyboardEvent) {
    const step = { ArrowUp: STEP, ArrowRight: STEP, ArrowDown: -STEP, ArrowLeft: -STEP, PageUp: 0.25, PageDown: -0.25 }[e.key];
    if (step) { e.preventDefault(); commit(value + step); }
    else if (e.key === 'Home') { e.preventDefault(); commit(0); }
    else if (e.key === 'End') { e.preventDefault(); commit(s.max); }
  }

  const seg = (x: DialSegment, r1: number) => segmentPath(C, C, DIAL.R0, r1, x.a0, x.a1, DIAL.GAP);

  return (
    <div className={`turn-dial${disabled ? ' is-disabled' : ''}`}>
      <svg ref={svgRef} viewBox="0 0 160 160" className="turn-dial-svg">
        <path className="turn-ring" d={arc(RING, START, START + SWEEP)} />
        {value > 0 && <path className={`turn-ring-fill${s.accent ? ' is-accent' : ''}`} d={arc(RING, START, knob)} />}
        {Array.from({ length: 11 }, (_, i) => {
          const a = START + (SWEEP * i) / 10, [x0, y0] = polar(C, C, 71.5, a), [x1, y1] = polar(C, C, i % 5 ? 73.5 : 75.5, a);
          return <line key={i} className="turn-tick" x1={x0} y1={y0} x2={x1} y2={y1} />;
        })}

        {segs.map((x, i) => (
          <g
            key={x.key}
            className={`turn-seg${i === sel ? ' is-on' : ''}${x.accent ? ' is-accent' : ''}`}
            onClick={() => { if (!disabled) setSel(i); }}
          >
            <path className="turn-socket" d={seg(x, DIAL.R1)} />
            {x.frac > 0 && <path className="turn-fill" d={seg(x, fillRadius(x.frac))} />}
            <path className="turn-hit" d={segmentPath(C, C, 12, 55, x.a0, x.a1, 0)} />
          </g>
        ))}
        {bonus && <circle className="turn-bonus" cx={C} cy={C} r="22" />}
        <text className="turn-total" x={C} y={C + 6} textAnchor="middle">{total > 0 ? total : '—'}</text>

        {/* Wide invisible ring: the grab area. */}
        <path
          className="turn-grab"
          d={arc(RING, START - 12, START + SWEEP + 12)}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        />
        <circle
          className={`turn-knob${s.accent ? ' is-accent' : ''}`}
          cx={kx}
          cy={ky}
          r="6"
          tabIndex={disabled ? -1 : 0}
          role="slider"
          aria-label={`${s.label} score`}
          aria-valuemin={0}
          aria-valuemax={s.max}
          aria-valuenow={value}
          aria-valuetext={s.value === null ? 'Not scored' : `${s.value} out of ${s.max}`}
          onKeyDown={key}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        />
      </svg>

      <div className="turn-readout">
        <button type="button" className="icon-btn" onClick={() => setSel((sel + 7) % 8)} disabled={disabled} aria-label="Previous category">‹</button>
        <p aria-live="polite">
          <span className="turn-name">{s.label}</span>
          <span className="turn-value">{s.value ?? '—'}<small> / {s.max}</small></span>
        </p>
        <button type="button" className="icon-btn" onClick={() => setSel((sel + 1) % 8)} disabled={disabled} aria-label="Next category">›</button>
      </div>
    </div>
  );
}
