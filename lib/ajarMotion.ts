/**
 * Opens and closes every live Ajar mark on the page from one set of listeners.
 *
 *  Mouse  — the door eases open as the cursor gets near, and opens fully on hover.
 *  Touch  — a tap on the logo opens it for a moment. While idle it creaks open a little on its
 *           own now and then, so the mark still feels alive on a phone.
 *
 * One spring per mark; nothing runs once the doors have settled.
 * Reduced motion: nothing registers and the door stays at rest.
 */
import { lightPath, type MarkCut } from '@/lib/ajar';

interface DoorState {
  svg:    SVGSVGElement;
  paths:  SVGPathElement[];
  cut:    MarkCut;
  hover:  boolean;
  target: number;
  open:   number;
  speed:  number;
  shut?:  ReturnType<typeof setTimeout>;
}

const STIFFNESS = 150, DAMPING = 15;
/** Distance in px at which the door starts to notice you, and how far that alone opens it. */
const NEAR = 240, NEAR_OPEN = .55;

const live = new Map<SVGSVGElement, DoorState>();
let cursor: { x: number; y: number } | null = null;
let cursorMoved = false;
let raf = 0, last = 0;
let idleTimer: ReturnType<typeof setTimeout> | undefined;

function aim(D: DoorState) {
  if (D.hover) { D.target = 1; return; }
  if (!cursor) { D.target = 0; return; }
  const b = D.svg.getBoundingClientRect();
  const dist = Math.hypot(cursor.x - (b.left + b.width / 2), cursor.y - (b.top + b.height / 2)) - b.width / 2;
  D.target = NEAR_OPEN * Math.max(0, 1 - Math.max(0, dist) / NEAR) ** 1.5;
}

function frame(now: number) {
  const dt = Math.min(.032, last ? (now - last) / 1000 : .016);
  last = now;
  if (cursorMoved) { cursorMoved = false; live.forEach(aim); }
  let moving = false;
  live.forEach(D => {
    const gap = D.target - D.open;
    if (Math.abs(gap) < .002 && Math.abs(D.speed) < .01) {
      if (D.open === D.target) return;
      D.open = D.target; D.speed = 0;
    } else {
      D.speed += (gap * STIFFNESS - D.speed * DAMPING) * dt;
      D.open += D.speed * dt;
      moving = true;
    }
    const d = lightPath(D.cut, D.open);
    D.paths.forEach(p => p.setAttribute('d', d));
  });
  raf = moving ? requestAnimationFrame(frame) : 0;
  if (!raf) last = 0;
}
function wake() {
  if (!raf) raf = requestAnimationFrame(frame);
}

function openFor(D: DoorState, amount: number, ms: number) {
  clearTimeout(D.shut);
  D.target = amount;
  wake();
  D.shut = setTimeout(() => { D.target = 0; wake(); }, ms);
}

/** Touch devices: every so often the door creaks open a little and shuts again. */
function scheduleIdle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (!document.hidden) live.forEach(D => { if (!D.target) openFor(D, .4, 900); });
    scheduleIdle();
  }, 7000 + Math.random() * 7000);
}

function onPointerMove(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return;
  cursor = { x: e.clientX, y: e.clientY };
  cursorMoved = true;
  wake();
}
function onLeaveWindow() {
  cursor = null;
  cursorMoved = true;
  wake();
}

function listen() {
  addEventListener('pointermove', onPointerMove, { passive: true });
  document.documentElement.addEventListener('mouseleave', onLeaveWindow);
  if (matchMedia('(hover: none)').matches) scheduleIdle();
}
function unlisten() {
  removeEventListener('pointermove', onPointerMove);
  document.documentElement.removeEventListener('mouseleave', onLeaveWindow);
  clearTimeout(idleTimer);
  cancelAnimationFrame(raf);
  raf = 0; last = 0; cursor = null;
}

/**
 * Bring a rendered mark to life. `hoverEl` (usually the logo link) opens the door on hover or tap.
 * Returns the cleanup function.
 */
export function registerDoor(svg: SVGSVGElement, cut: MarkCut, hoverEl?: Element | null): () => void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const D: DoorState = { svg, cut, paths: [...svg.querySelectorAll<SVGPathElement>('[data-light]')], hover: false, target: 0, open: 0, speed: 0 };
  if (!live.size) listen();
  live.set(svg, D);

  const hover = (on: boolean) => (e: Event) => {
    if ((e as PointerEvent).pointerType !== 'mouse') return;
    D.hover = on;
    aim(D);
    wake();
  };
  const enter = hover(true), leave = hover(false);
  const tap = (e: Event) => { if ((e as PointerEvent).pointerType !== 'mouse') openFor(D, 1, 900); };
  hoverEl?.addEventListener('pointerenter', enter);
  hoverEl?.addEventListener('pointerleave', leave);
  hoverEl?.addEventListener('pointerdown', tap);

  return () => {
    clearTimeout(D.shut);
    hoverEl?.removeEventListener('pointerenter', enter);
    hoverEl?.removeEventListener('pointerleave', leave);
    hoverEl?.removeEventListener('pointerdown', tap);
    live.delete(svg);
    if (!live.size) unlisten();
  };
}
