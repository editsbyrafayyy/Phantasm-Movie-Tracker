'use client';

import { useEffect, useId, useRef } from 'react';
import { markGeometry, plateWithHole, MARK_BLOOD, type MarkCut } from '@/lib/visitor';
import { registerEye } from '@/lib/eyes';

export interface VisitorParts {
  /** Upper lid resting position, 0 (open) … 1 (shut). Omit for no lid. */
  lid?:   number;
  /** A void pupil that leads the eye and narrows when you hover. */
  pupil?: boolean;
  /** Two fading copies left behind when the eye moves fast. */
  trail?: boolean;
}

interface VisitorMarkProps {
  /** Rendered width and height in px. */
  size:       number;
  /** Defaults to `small` under 48px, `full` from 48px. */
  cut?:       MarkCut;
  /** Follow the pointer, blink, glance on tap. */
  live?:      boolean;
  parts?:     VisitorParts;
  /** Hovering this element (by default the mark's parent) centres the eye. */
  hoverParent?: boolean;
  className?: string;
}

const f3 = (n: number) => +n.toFixed(3);

/** Phantasm's mark. Decorative: label the link or heading around it, not the mark. */
export default function VisitorMark({ size, cut, live = false, parts = {}, hoverParent = true, className }: VisitorMarkProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const g = markGeometry(cut ?? (size < 48 ? 'small' : 'full'));
  const { ex, ey, er } = g;

  // The small cut can't afford a heavy lid: keep the red readable.
  const lid = parts.lid === undefined ? undefined : Math.min(parts.lid, g.lidMax);
  const hasMask = lid !== undefined || !!parts.pupil;
  const RL = er * 1.7;
  const clipId = `${uid}k`, maskId = `${uid}m`;

  useEffect(() => {
    const svg = svgRef.current;
    if (!live || !svg) return;
    return registerEye(svg, hoverParent ? svg.parentElement : null);
  }, [live, hoverParent]);

  return (
    <svg
      ref={svgRef}
      className={`visitor-mark${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
    >
      <path className="visitor-plate" fillRule="evenodd" d={plateWithHole(g)} />
      <clipPath id={clipId}><path d={g.hole} /></clipPath>
      {hasMask && (
        <mask id={maskId} maskUnits="userSpaceOnUse" x="-40" y="-40" width="200" height="200">
          <rect x="-40" y="-40" width="200" height="200" fill="#fff" />
          {lid !== undefined && (
            <circle
              className="visitor-lid"
              cx={ex}
              cy={f3(ey - er - RL - .6)}
              r={f3(RL)}
              fill="#000"
              style={{ transform: `translateY(${f3(2 * er * lid)}px)` }}
            />
          )}
          {parts.pupil && (
            <ellipse className="visitor-pupil" cx={f3(ex - er * .16)} cy={f3(ey + er * .08)} rx={f3(er * .3)} ry={f3(er * .42)} fill="#000" />
          )}
        </mask>
      )}
      <g clipPath={`url(#${clipId})`}>
        {parts.trail && live && (
          <>
            <circle className="visitor-trail" cx={ex} cy={ey} r={f3(er)} fill={MARK_BLOOD} opacity={0} />
            <circle className="visitor-trail visitor-trail-2" cx={ex} cy={ey} r={f3(er)} fill={MARK_BLOOD} opacity={0} />
          </>
        )}
        <g
          className="visitor-eye"
          data-rest={`${ex},${ey}`}
          data-er={f3(er)}
          data-hr={f3(g.hr)}
          data-hcy={f3(g.hcy)}
          data-lidmax={g.lidMax}
        >
          <circle
            cx={ex}
            cy={ey}
            r={f3(er)}
            fill={MARK_BLOOD}
            mask={hasMask ? `url(#${maskId})` : undefined}
          />
        </g>
      </g>
    </svg>
  );
}
