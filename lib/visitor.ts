/**
 * The Visitor — Phantasm's mark. A bone plate with a keyhole cut through it, and a red eye
 * on the other side pressed against the edge.
 *
 * Pure geometry (no DOM), so the same shapes render in React, in next/og share images and in
 * `scripts/generate-icons.ts`. Everything is derived from D, the keyhole head's diameter,
 * inside a 120 × 120 box.
 */

export const MARK_BONE  = '#f2f2f2';
export const MARK_BLOOD = '#e63232';
export const MARK_VOID  = '#080808';

const f3 = (n: number) => +n.toFixed(3);

const D = 33;
const G = (() => {
  const r = D / 2, cx = 60;
  const plateW = 2.8 * D, plateH = 3.1 * D;
  const top = 60 - plateH / 2;
  const cy = top + 0.40 * plateH;
  return { r, cx, cy, plateW, plateH, neck: 0.42 * D, hem: 1.25 * D, hemY: cy + 1.4 * D, arch: D / 7, eyeR: 0.2 * D };
})();

/** Superellipse plate: continuous curvature, like cast hardware. */
function superellipse(cx: number, cy: number, a: number, b: number, n: number, steps = 160): string {
  let d = '';
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    const x = cx + a * Math.sign(c) * Math.abs(c) ** (2 / n);
    const y = cy + b * Math.sign(s) * Math.abs(s) ** (2 / n);
    d += (i ? 'L' : 'M') + f3(x) + ',' + f3(y);
  }
  return d + 'Z';
}

interface Keyhole { r: number; cy: number; neck: number; hem: number; hemY: number }

function keyholePath({ r, cy, neck, hem, hemY }: Keyhole): string {
  const cx = G.cx, xn = neck / 2, y0 = cy + Math.sqrt(r * r - xn * xn), H = hemY - y0, xh = hem / 2;
  const P = (dx: number, dy: number) => `${f3(cx + dx)},${f3(dy)}`;
  return `M${P(-xn, y0)} A${f3(r)},${f3(r)} 0 1 1 ${P(xn, y0)}`
    + ` C${P(xn + .5, y0 + .5 * H)} ${P(xh - .3 * (xh - xn), hemY - .12 * H)} ${P(xh, hemY)}`
    + ` Q${P(0, hemY - G.arch * 2)} ${P(-xh, hemY)}`
    + ` C${P(-(xh - .3 * (xh - xn)), hemY - .12 * H)} ${P(-(xn + .5), y0 + .5 * H)} ${P(-xn, y0)} Z`;
}

/**
 * `full` is the drawn mark, for anything 48px and up.
 * `small` is the optical cut for 16–40px: a bigger keyhole and a bigger eye, so the red survives.
 */
export type MarkCut = 'full' | 'small';

export interface MarkGeometry {
  plate:  string;
  hole:   string;
  /** Keyhole head: centre y and radius (the eye travels inside it). */
  hcy:    number;
  hr:     number;
  /** The eye at rest. */
  ex:     number;
  ey:     number;
  er:     number;
  /** How far the lid may close while awake (the small cut stays open so the red reads). */
  lidMax: number;
}

const PLATE = superellipse(60, 60, G.plateW / 2, G.plateH / 2, 7);

function build(cut: MarkCut): MarkGeometry {
  if (cut === 'small') {
    const k = { r: G.r * 1.15, neck: G.neck * 1.25, hem: G.hem * 1.12, hemY: G.hemY + 2, cy: G.cy - 1 };
    return { plate: PLATE, hole: keyholePath(k), hcy: k.cy, hr: k.r, ex: 63.5, ey: k.cy - 2.5, er: G.eyeR * 1.3, lidMax: .16 };
  }
  // At rest the eye sits up and to the right, a sliver of it hidden behind the rim.
  const a = (-22 * Math.PI) / 180, d = G.r - G.eyeR * 0.42;
  return {
    plate: PLATE,
    hole: keyholePath({ r: G.r, cy: G.cy, neck: G.neck, hem: G.hem, hemY: G.hemY }),
    hcy: G.cy, hr: G.r,
    ex: f3(G.cx + Math.cos(a) * d), ey: f3(G.cy + Math.sin(a) * d), er: G.eyeR,
    lidMax: .44,
  };
}

const CACHE: Record<MarkCut, MarkGeometry> = { full: build('full'), small: build('small') };
export const markGeometry = (cut: MarkCut): MarkGeometry => CACHE[cut];

/** Plate with the keyhole punched out, as one even-odd path. */
export const plateWithHole = (g: MarkGeometry) => `${g.plate} ${g.hole}`;

/**
 * Static mark as a standalone SVG document (icons, favicons, share images).
 * `bg` fills the square behind the plate; `scale` shrinks the plate inside it;
 * `hole` fills the keyhole (favicons: so it still reads on light browser chrome).
 */
export function visitorSvg({
  cut = 'full',
  size = 120,
  fg = MARK_BONE,
  eye = MARK_BLOOD,
  bg,
  scale = 1,
  hole,
}: { cut?: MarkCut; size?: number; fg?: string; eye?: string; bg?: string; scale?: number; hole?: string } = {}): string {
  const g = markGeometry(cut);
  const t = scale === 1 ? '' : ` transform="translate(${f3(60 - 60 * scale)} ${f3(60 - 60 * scale)}) scale(${scale})"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 120 120">`
    + (bg ? `<rect width="120" height="120" fill="${bg}"/>` : '')
    + `<clipPath id="kc"><path d="${g.hole}"/></clipPath>`
    + `<g${t}>${hole ? `<path fill="${hole}" d="${g.hole}"/>` : ''}<path fill="${fg}" fill-rule="evenodd" d="${plateWithHole(g)}"/>`
    + `<circle clip-path="url(#kc)" cx="${g.ex}" cy="${g.ey}" r="${f3(g.er)}" fill="${eye}"/></g></svg>`;
}
