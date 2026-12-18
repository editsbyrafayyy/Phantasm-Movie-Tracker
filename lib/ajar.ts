/**
 * Ajar — Phantasm's mark. A door, barely open, with red light running down the crack and out
 * across the floor. The light is one unbroken outline: it bends at the sill, it never corners.
 *
 * Pure geometry (no DOM), so the same shapes render in React, in next/og share images and in
 * `scripts/generate-icons.ts`. Drawn inside a 120 × 120 box.
 */

export const MARK_BONE  = '#f2f2f2';
export const MARK_BLOOD = '#e63232';
export const MARK_VOID  = '#080808';

/**
 * `full` is the drawn mark, for anything 48px and up: a dark gap separates light from door.
 * `small` is the optical cut for 16–40px: wider light, no gap, so the red survives.
 */
export type MarkCut = 'full' | 'small';

export const DOOR = 'M32,92 V40 A28,28 0 0 1 88,40 V92 Z';
/** Where the light may show: inside the doorway, and anywhere near the floor. */
export const LIGHT_CLIP = `${DOOR} M-20,60 H140 V140 H-20 Z`;
/** Dark gap between the light and the door, per side. */
export const MARK_GAP: Record<MarkCut, number> = { full: 1.8, small: 0 };

interface Light {
  /** Half-width of the crack at the top, and where it starts to bend. */
  top: number; knee: number; kneeY: number;
  /** Ends of the pool on the floor, and the lowest point of its front edge (as a control). */
  left: number; right: number; tipY: number; front: number;
}

const CX = 70;
const SHUT: Record<MarkCut, Light> = {
  full:  { top: 2.4, knee: 4, kneeY: 70, left: 16, right: 106, tipY: 103, front: 111.5 },
  small: { top: 4.4, knee: 5.8, kneeY: 73, left: 13, right: 109, tipY: 102.5, front: 114 },
};
const OPEN: Record<MarkCut, Light> = {
  full:  { top: 7,   knee: 11, kneeY: 64, left: 2, right: 118, tipY: 104, front: 117 },
  small: { top: 9,   knee: 12, kneeY: 67, left: 1, right: 119, tipY: 103.5, front: 118 },
};

const f2 = (n: number) => +n.toFixed(2);

/** The light's outline. `open` runs 0 (at rest, ajar) … 1 (pulled open); a spring may overshoot. */
export function lightPath(cut: MarkCut, open = 0): string {
  const a = SHUT[cut], b = OPEN[cut];
  const at = (k: keyof Light) => a[k] + (b[k] - a[k]) * open;
  const top = at('top'), knee = at('knee'), ky = at('kneeY'), l = at('left'), r = at('right'), ty = at('tipY'), fr = at('front');
  const kr = CX + knee, kl = CX - knee, drop = ty - ky;
  // Each side leaves the crack heading straight down and arrives at the tip almost flat.
  return `M${f2(CX - top)},0 H${f2(CX + top)} L${f2(kr)},${f2(ky)}`
    + ` C${f2(kr + .5)},${f2(ky + drop * .52)} ${f2(kr + (r - kr) * .27)},${f2(ty - drop * .18)} ${f2(r)},${f2(ty)}`
    + ` C${f2(r - 17)},${f2(fr)} ${f2(l + 32)},${f2(fr)} ${f2(l)},${f2(ty)}`
    + ` C${f2(kl - (kl - l) * .32)},${f2(ty - drop * .18)} ${f2(kl - .5)},${f2(ky + drop * .52)} ${f2(kl)},${f2(ky)} Z`;
}

/**
 * Static mark as a standalone SVG document (icons, favicons, share images).
 * `bg` fills the square behind it, with `radius` rounding its corners; `scale` shrinks the mark inside.
 */
export function ajarSvg({
  cut = 'full', size = 120, bg, radius = 0, scale = 1,
}: { cut?: MarkCut; size?: number; bg?: string; radius?: number; scale?: number } = {}): string {
  const d = lightPath(cut), gap = MARK_GAP[cut];
  // The drawing's own centre is (60, 62), slightly below the box's.
  const t = `translate(${f2(60 - 60 * scale)} ${f2(60 - 62 * scale)}) scale(${scale})`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 120 120">`
    + (bg ? `<rect width="120" height="120" rx="${radius}" fill="${bg}"/>` : '')
    + `<clipPath id="lc"><path d="${LIGHT_CLIP}"/></clipPath>`
    + (gap ? `<mask id="dm" maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120"><rect width="120" height="120" fill="#fff"/><path d="${d}" fill="#000" stroke="#000" stroke-width="${gap * 2}"/></mask>` : '')
    + `<g transform="${t}"><path fill="${MARK_BONE}" d="${DOOR}"${gap ? ' mask="url(#dm)"' : ''}/>`
    + `<path fill="${MARK_BLOOD}" clip-path="url(#lc)" d="${d}"/></g></svg>`;
}
