/**
 * The Dial — a film's score as a shape. Eight segments, one per category, each spanning an
 * angle proportional to what the category is worth (atmosphere and story get double).
 * A segment's depth is the score; the faint socket behind it is what was left on the table.
 * Atmosphere is always red, so you can orient any dial at a glance. A bonus point lights the centre.
 *
 * Pure geometry, shared by the card badge, the film page, the taste page and share images.
 */

import { SCORE_FIELDS } from './config';

export const DIAL_FIELDS = SCORE_FIELDS;
export const DIAL_UNITS = SCORE_FIELDS.reduce((n, f) => n + f.max, 0);   // 10

const f3 = (n: number) => +n.toFixed(3);

/** Point on a circle, angle in degrees clockwise from 12 o'clock. */
export function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const t = (deg * Math.PI) / 180;
  // Rounded: server and browser can disagree on the last digits, which React reports as a mismatch.
  return [+(cx + r * Math.sin(t)).toFixed(3), +(cy - r * Math.cos(t)).toFixed(3)];
}

/** Annular segment with straight, constant-width gaps between neighbours. */
export function segmentPath(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, gap: number): string {
  const d = (r: number) => (Math.asin(Math.min(1, gap / 2 / r)) * 180) / Math.PI;
  const [x1, y1] = polar(cx, cy, r1, a0 + d(r1)), [x2, y2] = polar(cx, cy, r1, a1 - d(r1));
  const [x3, y3] = polar(cx, cy, r0, a1 - d(r0)), [x4, y4] = polar(cx, cy, r0, a0 + d(r0));
  const L = a1 - a0 > 180 ? 1 : 0;
  return `M${f3(x1)},${f3(y1)} A${r1},${r1} 0 ${L} 1 ${f3(x2)},${f3(y2)} L${f3(x3)},${f3(y3)} A${r0},${r0} 0 ${L} 0 ${f3(x4)},${f3(y4)} Z`;
}

export interface DialSegment {
  key:   string;
  label: string;
  max:   number;
  /** Score, or null when the category wasn't rated. */
  value: number | null;
  frac:  number;
  a0:    number;
  a1:    number;
  mid:   number;
  /** Unit vector from the centre through the segment's middle (for exploding it outwards). */
  ox:    number;
  oy:    number;
  accent: boolean;
}

/** Inner radius, outer radius, gap — in a 120 × 120 box centred on 60,60. */
export const DIAL = { R0: 25, R1: 48, GAP: 5, MIN: 5 } as const;

export function dialSegments(scores: (number | null)[]): DialSegment[] {
  let a = 0;
  return DIAL_FIELDS.map((f, i) => {
    const a0 = a, a1 = (a += (f.max / DIAL_UNITS) * 360), mid = (a0 + a1) / 2, rad = (mid * Math.PI) / 180;
    const value = scores[i] ?? null;
    return {
      key: f.key, label: f.label, max: f.max, value,
      frac: value === null ? 0 : Math.max(0, Math.min(1, value / f.max)),
      a0, a1, mid, ox: f3(Math.sin(rad)), oy: f3(-Math.cos(rad)), accent: i === 0,
    };
  });
}

/** Outer radius of a filled segment: a zero still shows a thin stub of nothing, so only >0 draws. */
export const fillRadius = (frac: number) => DIAL.R0 + DIAL.MIN + (DIAL.R1 - DIAL.R0 - DIAL.MIN) * frac;

/** Shapes for a static dial: sockets, fills and the bonus dot. */
export function dialShapes(scores: (number | null)[] | null, bonus: boolean, cx = 60, cy = 60) {
  const segs = dialSegments(scores ?? []);
  return {
    sockets: segs.map(s => ({ key: s.key, accent: s.accent, d: segmentPath(cx, cy, DIAL.R0, DIAL.R1, s.a0, s.a1, DIAL.GAP) })),
    fills: scores
      ? segs.filter(s => s.frac > 0).map(s => ({ key: s.key, accent: s.accent, d: segmentPath(cx, cy, DIAL.R0, fillRadius(s.frac), s.a0, s.a1, DIAL.GAP) }))
      : [],
    bonus: !!scores && bonus,
  };
}

type ScoreSource = Partial<Record<typeof SCORE_FIELDS[number]['key'], number | null>> & { total?: number | null };

/** The eight scores in dial order, or null for an unscored entry (total 0 or missing). */
export function scoresOf(e: ScoreSource): (number | null)[] | null {
  if (!e.total || e.total <= 0) return null;
  const s = DIAL_FIELDS.map(f => (e[f.key] ?? null) as number | null);
  return s.every(v => v === null) ? null : s;
}

/** "Atmosphere 1.5 of 2, Story 1 of 2, …" for screen readers. */
export function dialLabel(scores: (number | null)[], bonus: boolean): string {
  return DIAL_FIELDS.map((f, i) => `${f.label} ${scores[i] ?? 'not rated'} of ${f.max}`).join(', ') + (bonus ? ', plus a bonus point' : '');
}

/** Static dial as a standalone SVG document (share images). */
export function dialSvg(scores: (number | null)[] | null, bonus: boolean, size: number, ink = '#f2f2f2', accent = '#e63232'): string {
  const s = dialShapes(scores, bonus);
  const col = (a: boolean) => (a ? accent : ink);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 120 120">`
    + s.sockets.map(p => `<path d="${p.d}" fill="${col(p.accent)}" fill-opacity=".09"/>`).join('')
    + s.fills.map(p => `<path d="${p.d}" fill="${col(p.accent)}"/>`).join('')
    + (s.bonus ? `<circle cx="60" cy="60" r="8" fill="${accent}"/>` : '')
    + '</svg>';
}
