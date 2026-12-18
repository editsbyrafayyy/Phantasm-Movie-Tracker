'use client';

import { useEffect, useId, useRef } from 'react';
import { DOOR, LIGHT_CLIP, MARK_GAP, lightPath, type MarkCut } from '@/lib/ajar';
import { registerDoor } from '@/lib/ajarMotion';

interface AjarMarkProps {
  /** Rendered width and height in px. */
  size:       number;
  /** Defaults to `small` under 48px, `full` from 48px. */
  cut?:       MarkCut;
  /** Open as the cursor nears, and on hover or tap of the mark's parent. */
  live?:      boolean;
  className?: string;
}

/** Phantasm's mark. Decorative: label the link or heading around it, not the mark. */
export default function AjarMark({ size, cut = size < 48 ? 'small' : 'full', live = false, className }: AjarMarkProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gap = MARK_GAP[cut];
  const light = lightPath(cut);

  useEffect(() => {
    const svg = svgRef.current;
    if (!live || !svg) return;
    return registerDoor(svg, cut, svg.parentElement);
  }, [live, cut]);

  return (
    <svg
      ref={svgRef}
      className={`ajar-mark${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
    >
      <clipPath id={`${uid}c`}><path d={LIGHT_CLIP} /></clipPath>
      {gap > 0 && (
        <mask id={`${uid}m`} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120">
          <rect width="120" height="120" fill="#fff" />
          <path data-light d={light} fill="#000" stroke="#000" strokeWidth={gap * 2} />
        </mask>
      )}
      <path className="ajar-door" d={DOOR} mask={gap > 0 ? `url(#${uid}m)` : undefined} />
      <path className="ajar-light" data-light d={light} clipPath={`url(#${uid}c)`} />
    </svg>
  );
}
