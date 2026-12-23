'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { DIAL, dialLabel, dialSegments, fillRadius, polar, segmentPath } from '@/lib/dial';

interface DialFullProps {
  scores:   (number | null)[];
  bonus:    boolean;
  total:    number;
  /** Centre caption at rest: "Score", "Average"… */
  label?:   string;
  /** A second set of scores drawn as an outline over this one (e.g. the viewer's own rating). */
  compare?: (number | null)[] | null;
  /** Whose the outline is: a name, or the viewer's own when left out. */
  compareName?: string | null;
  /** Parts where the two ratings are furthest apart: their outline and label are marked. */
  split?:   number[];
  /** When the sweep plays: when scrolled into view, as soon as it mounts, or never (drawn complete). */
  play?:    'view' | 'mount' | 'none';
  /** Hover/tap a segment to pull it out and read it in the centre. */
  interactive?: boolean;
  /** Pieces sit well away from each other, with long leaders to their labels (the film page). */
  apart?:   boolean;
  className?: string;
}

const { R0, R1, GAP } = DIAL;
const PULL = 4;         // a selected segment slides out this much further
const T = 1050;         // one turn of the sweep, ms
const f3 = (n: number) => +n.toFixed(3);
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const easeInOut = (t: number) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const fmt = (n: number | null) => (n === null ? '–' : String(+n.toFixed(2)));

/**
 * The full dial: every category labelled around the ring. A red sweep turns once like a
 * combination lock; each segment slides out, fills and is named as the sweep passes, and the
 * total counts up. Works with a mouse (hover) and on touch (tap a segment; tap elsewhere to reset).
 */
export default function DialFull({
  scores, bonus, total, label = 'Score', compare = null, compareName = null, split = [], play = 'view', interactive = true, apart = false, className,
}: DialFullProps) {
  const OUT = apart ? 13 : 5;        // sockets sit exploded this far out from the centre
  const LEAD = apart ? 74 : 61;      // where the leader to each label ends
  const svgRef = useRef<SVGSVGElement>(null);
  const pointerType = useRef('mouse');
  const [p, setP] = useState(play === 'none' ? 1 : 0);
  const [sel, setSel] = useState<number | null>(null);
  const segs = dialSegments(scores);

  // Play the sweep once: on mount, or the first time the whole dial is on screen.
  useEffect(() => {
    if (play === 'none') return;
    const svg = svgRef.current;
    if (!svg || matchMedia('(prefers-reduced-motion: reduce)').matches) { setP(1); return; }
    let raf = 0;
    const run = () => {
      const t0 = performance.now();
      const frame = (now: number) => {
        const q = clamp((now - t0) / T);
        setP(q);
        if (q < 1) raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    };
    if (play === 'mount') { run(); return () => cancelAnimationFrame(raf); }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { io.disconnect(); run(); }
    }, { threshold: apart ? .45 : .9, rootMargin: '0px 0px -72px 0px' });   // on screen, clear of the mobile tab bar (the film page's is wider than a phone)
    io.observe(svg);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [play, apart]);

  // Tap anywhere else to put the segment back.
  useEffect(() => {
    if (sel === null) return;
    const away = (e: PointerEvent) => {
      if (!svgRef.current?.contains(e.target as Node)) setSel(null);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [sel]);

  const ang = easeInOut(p) * 360;
  const done = p >= 1;
  const shown = done ? total : Math.round(total * easeOut(p) * 4) / 4;
  const s = sel === null ? null : segs[sel];
  const compareVal = s && compare ? compare[sel!] ?? null : null;

  const aria = `${label} ${total} out of 10. ${dialLabel(scores, bonus)}.`
    + (compare ? ` Outline: ${compareName ? `${compareName}’s` : 'your'} rating, ${dialLabel(compare, false)}.` : '');

  return (
    <svg
      ref={svgRef}
      className={`dialx${sel !== null ? ' has-sel' : ''}${compare ? ' has-compare' : ''}${interactive ? ' is-interactive' : ''}${apart ? ' is-apart' : ''}${className ? ` ${className}` : ''}`}
      viewBox={apart ? '-58 -36 236 190' : '-46 -24 212 166'}
      role="img"
      aria-label={aria}
      onPointerDown={e => { pointerType.current = e.pointerType; }}
      onPointerLeave={e => { if (interactive && e.pointerType === 'mouse') setSel(null); }}
    >
      <circle cx="60" cy="60" r={R1 + OUT + 3} className="dialx-ring" />

      {segs.map((m, i) => {
        // Each segment's window opens as the sweep reaches it and closes by the end of the turn.
        const q = done ? 1 : easeOut(clamp((ang - m.a0) / Math.min(m.a1 - m.a0 + 50, 360 - m.a0)));
        const lq = done ? 1 : clamp((ang - m.mid) / Math.min(50, 360 - m.mid));
        const off = OUT * q;
        const fill = q > 0 && m.frac > 0
          ? segmentPath(60 + m.ox * off, 60 + m.oy * off, R0, R0 + (fillRadius(m.frac) - R0) * q + .01, m.a0, m.a1, GAP)
          : null;
        const cmp = compare ? compare[i] : null;
        const cmpFrac = cmp === null || cmp === undefined ? 0 : clamp(cmp / m.max);

        const [lx1, ly1] = polar(60, 60, R1 + OUT + 1.5, m.mid), [lx2, ly2] = polar(60, 60, LEAD, m.mid);
        const side = Math.abs(m.ox) < .2 ? 'middle' : m.ox > 0 ? 'start' : 'end';
        const tx = lx2 + (side === 'start' ? 2.5 : side === 'end' ? -2.5 : 0);
        const ty = m.oy < -.35 ? ly2 - 10 : m.oy > .35 ? ly2 + 7 : ly2 - 2;
        const len = Math.hypot(lx2 - lx1, ly2 - ly1);

        return (
          <g
            key={m.key}
            className={`dialx-seg${m.accent ? ' is-accent' : ''}${sel === i ? ' is-on' : ''}${split.includes(i) ? ' is-split' : ''}`}
            style={{ '--ox': m.ox, '--oy': m.oy, '--pull': `${PULL}px` } as CSSProperties}
            onPointerEnter={interactive ? e => { if (e.pointerType === 'mouse') setSel(i); } : undefined}
            onClick={interactive ? () => { if (pointerType.current !== 'mouse') setSel(v => (v === i ? null : i)); } : undefined}
          >
            <path
              className="dialx-socket"
              transform={`translate(${f3(m.ox * OUT)} ${f3(m.oy * OUT)})`}
              d={segmentPath(60, 60, R0, R1, m.a0, m.a1, GAP)}
            />
            {fill && <path className="dialx-fill" d={fill} />}
            {compare && cmpFrac > 0 && (
              <path
                className="dialx-compare"
                opacity={done ? 1 : 0}
                d={segmentPath(60 + m.ox * OUT, 60 + m.oy * OUT, R0, fillRadius(cmpFrac), m.a0, m.a1, GAP)}
              />
            )}
            <g className="dialx-label" opacity={f3(lq)}>
              <line
                x1={f3(lx1)} y1={f3(ly1)} x2={f3(lx2)} y2={f3(ly2)}
                strokeDasharray={f3(len)}
                strokeDashoffset={f3(len * (1 - lq))}
              />
              <text x={f3(tx)} y={f3(ty)} textAnchor={side} className="dialx-name">{m.label.toUpperCase()}</text>
              <text x={f3(tx)} y={f3(ty + 10)} textAnchor={side} className="dialx-val">
                {fmt(m.value)}<tspan className="dialx-max">/{m.max}</tspan>
                {split.includes(i) && <tspan className="dialx-vs"> vs {fmt(cmp ?? null)}</tspan>}
              </text>
            </g>
            {interactive && (
              <path className="dialx-hit" d={segmentPath(60, 60, R0 - 4, R1 + OUT + 15, m.a0, m.a1, .01)} />
            )}
          </g>
        );
      })}

      {bonus && (
        <circle className="dialx-bonus" cx="60" cy="60" r={R0 - 3.2} opacity={f3(clamp((p - .85) / .15))} />
      )}

      {!done && (
        <g className="dialx-sweep" transform={`rotate(${f3(ang)} 60 60)`} opacity={p < .92 ? 1 : f3((1 - p) / .08)}>
          <line x1="60" y1={60 - R0 + 1} x2="60" y2={60 - R1 - OUT - 5} />
          <circle cx="60" cy={60 - R1 - OUT - 5} r="1.3" />
        </g>
      )}

      <g className="dialx-centre">
        {s ? (
          <>
            <text x="60" y="51.5" textAnchor="middle" className={`dialx-c1${s.accent ? ' is-accent' : ''}`}>{s.label.toUpperCase()}</text>
            <text x="60" y="67" textAnchor="middle" className="dialx-c2">{fmt(s.value)}</text>
            <text x="60" y="74.5" textAnchor="middle" className="dialx-c3">
              {compare ? `${(compareName ?? 'Yours').toUpperCase()} ${fmt(compareVal)} · OF ${s.max}` : `OUT OF ${s.max}`}
            </text>
          </>
        ) : (
          <>
            <text x="60" y="51.5" textAnchor="middle" className="dialx-c1">
              {label.toUpperCase()}
              {bonus && <tspan className="is-accent"> · +1</tspan>}
            </text>
            <text x="60" y="67" textAnchor="middle" className="dialx-c2">{fmt(shown)}</text>
            <text x="60" y="74.5" textAnchor="middle" className="dialx-c3">OUT OF 10</text>
          </>
        )}
      </g>
    </svg>
  );
}
