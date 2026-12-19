/**
 * The poster you tap travels to where it lives on the next page: card -> film page, and back.
 * The old page notes the poster's place on screen; the new page's poster starts from there and
 * settles into its own. Transform and clip-path only, and it never holds up a click.
 */
interface Flight {
  id:   string;
  src:  string;
  from: { x: number; y: number; w: number; h: number };
  at:   number;
  /** When the poster first appeared on the new page. The loading screen hands over mid-flight. */
  landing?: number;
}

const MS = 520;
/** A tap that took longer than this to open a page is no longer one movement. */
const STALE = 1500;
const EASE = 'cubic-bezier(.3, 1.06, .4, 1)';

let flight: Flight | null = null;

export function takeOff(id: string, img: HTMLImageElement | null | undefined, box: Element | null | undefined = img?.parentElement) {
  flight = null;
  if (!img?.complete || !img.naturalWidth || !box || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = box.getBoundingClientRect();
  if (r.width < 8 || r.bottom < 0 || r.top > innerHeight) return;
  flight = { id, src: img.currentSrc || img.src, from: { x: r.x, y: r.y, w: r.width, h: r.height }, at: performance.now() };
}

/** Going somewhere new: whatever flew before is done. */
export const ground = () => { flight = null; };

/** The poster in the air, if there is one. `id` omitted: whichever it is (the loading screen). */
export function inFlight(id?: string): { id: string; src: string } | null {
  if (!flight || (id && flight.id !== id)) return null;
  const now = performance.now();
  if (flight.landing === undefined ? now - flight.at > STALE : now - flight.landing > STALE * 4) return null;
  return flight;
}

/** Bring the poster in to land on `el`. Call before paint. `toTop`: this is a new page, so start it at the top. */
export function land(el: HTMLElement | null, id: string | undefined, toTop = false) {
  const f = inFlight(id) && flight;
  if (!el || !f) return;
  const now = performance.now();
  // Next.js skips its own reset when it sees the poster already on screen.
  if (toTop && f.landing === undefined) window.scrollTo({ top: 0, behavior: 'instant' });
  f.landing ??= now;
  const gone = now - f.landing;
  if (gone >= MS) return;
  const to = el.getBoundingClientRect();
  if (!to.width) return;
  // One scale for both axes, so the artwork never stretches; clip-path makes up any difference in shape.
  const k = Math.max(f.from.w / to.width, f.from.h / to.height);
  const dx = f.from.x + f.from.w / 2 - (to.x + to.width / 2), dy = f.from.y + f.from.h / 2 - (to.y + to.height / 2);
  const cx = Math.max(0, (1 - f.from.w / (to.width * k)) / 2) * 100, cy = Math.max(0, (1 - f.from.h / (to.height * k)) / 2) * 100;
  const a = el.animate(
    [
      { transform: `translate(${dx}px, ${dy}px) scale(${k})`, clipPath: `inset(${cy}% ${cx}% round 6px)`, zIndex: 5 },
      { transform: 'none', clipPath: 'inset(0% 0% round 6px)', zIndex: 5 },
    ],
    { duration: MS, easing: EASE },
  );
  a.currentTime = gone;
  // Its card and section may be layers of their own; lift those too, or neighbours cover the poster.
  for (const layer of [el.closest('.movie-card-item'), el.closest('.vault-group')]) {
    layer?.animate([{ zIndex: 1 }, { zIndex: 1 }], { duration: MS - gone });
  }
}

/** The last page change, so the film page's own back button can be a real Back when it's the same thing. */
let hop: { from: string; to: string } | null = null;
export const noteHop = (from: string | null, to: string) => { hop = from ? { from, to } : null; };
export const cameFrom = (path: string) => hop?.from === path && hop.to === window.location.pathname;
