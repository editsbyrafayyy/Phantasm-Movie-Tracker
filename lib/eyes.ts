/**
 * Drives every live Visitor eye on the page from one set of listeners.
 *
 *  Mouse   — the eye follows the cursor; hovering the mark centres it and narrows the pupil.
 *  Touch   — no cursor, so the eye glances at each tap, then drifts back. While idle it looks
 *            around on its own now and then, so the mark still feels watched on a phone.
 *  Always  — the lid half-closes when you're far away and blinks every few seconds.
 *
 * Reduced motion: nothing registers; the eye stays at rest.
 */

interface EyeState {
  svg:     SVGSVGElement;
  eg:      SVGGElement;
  lid:     SVGElement | null;
  pupil:   SVGElement | null;
  trails:  SVGElement[];
  rest:    [number, number];
  er:      number;
  hr:      number;
  hcy:     number;
  lidMax:  number;
  hover:   boolean;
  blinking: boolean;
  lidTarget: number;
  lastT:   string;
  fade?:   ReturnType<typeof setTimeout>;
  blinkTimer?: ReturnType<typeof setTimeout>;
}

type Point = { x: number; y: number };

const f3 = (n: number) => +n.toFixed(3);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Near: wide awake. Far: half-lidded. */
const lidFor = (distPx: number, max: number) => Math.min(max, .06 + .38 * clamp((distPx - 140) / 700));

const live = new Map<SVGSVGElement, EyeState>();
let target: Point | null = null;      // where the eyes are looking, in client px; null = at rest
let raf = 0;
let listening = false;
let touchReturn: ReturnType<typeof setTimeout> | undefined;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
let lastTouch = 0;

function setLid(E: EyeState, c: number) {
  if (E.lid) E.lid.style.transform = `translateY(${f3(2 * E.er * c)}px)`;
}

function update(E: EyeState) {
  const [rx, ry] = E.rest;
  let tx = rx, ty = ry, ux = 0, uy = 0, focus = 0, dist = 400;

  if (E.hover) { tx = 60; ty = E.hcy + 1; }
  else if (target) {
    const box = E.svg.getBoundingClientRect();
    if (!box.width) return;
    const k = box.width / 120;
    const dx = target.x - (box.left + 60 * k), dy = target.y - (box.top + E.hcy * k);
    dist = Math.hypot(dx, dy) || 1; ux = dx / dist; uy = dy / dist;
    focus = Math.min(1, dist / (90 * k + 60));
    // Sideways or up it presses past the rim and peeks. Looking down it stops inside the head,
    // so the neck of the keyhole never trims it.
    const peekReach = E.hr - E.er * .55, insideReach = E.hr - E.er - .6;
    const reach = (peekReach + (insideReach - peekReach) * Math.max(0, uy) ** 1.5) * focus;
    tx = 60 + ux * reach; ty = E.hcy + uy * reach;
  }

  const T = `translate(${f3(tx - rx)}px, ${f3(ty - ry)}px)`;
  const moved = T !== E.lastT;
  E.lastT = T;
  E.eg.style.transform = T;

  if (E.trails.length && moved) {
    E.trails.forEach((t, i) => { t.style.transform = T; t.style.opacity = i ? '.16' : '.32'; });
    clearTimeout(E.fade);
    E.fade = setTimeout(() => E.trails.forEach(t => { t.style.opacity = '0'; }), 240);
  }
  if (E.pupil) {
    const p = E.hover ? 0 : E.er * .38 * focus;
    const cx = E.hover ? E.er * .16 : 0, cy = E.hover ? -E.er * .08 : 0;
    // Focusing on you: the pupil narrows to a slit.
    E.pupil.style.transform = `translate(${f3(ux * p + cx)}px, ${f3(uy * p + cy)}px) scale(${E.hover ? '.62, 1.18' : '1'})`;
  }
  E.lidTarget = E.hover ? 0 : target ? lidFor(dist, E.lidMax) : Math.min(.3, E.lidMax);
  if (!E.blinking) setLid(E, E.lidTarget);
}

function updateAll() {
  raf = 0;
  live.forEach(update);
}
function schedule() {
  if (!raf) raf = requestAnimationFrame(updateAll);
}

function scheduleBlink(E: EyeState) {
  E.blinkTimer = setTimeout(() => {
    if (!live.has(E.svg)) return;
    if (!document.hidden && E.lid) {
      E.blinking = true;
      E.lid.classList.add('is-fast');
      setLid(E, 1);
      setTimeout(() => {
        E.blinking = false;
        setLid(E, E.lidTarget);
        setTimeout(() => E.lid?.classList.remove('is-fast'), 120);
      }, 140);
    }
    scheduleBlink(E);
  }, 4200 + Math.random() * 4200);
}

/** Touch devices: every so often, glance somewhere nearby and come back. */
function scheduleIdle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (live.size && !document.hidden && Date.now() - lastTouch > 4000) {
      const a = Math.random() * Math.PI * 2;
      target = { x: innerWidth / 2 + Math.cos(a) * innerWidth, y: innerHeight / 3 + Math.sin(a) * innerHeight };
      schedule();
      clearTimeout(touchReturn);
      touchReturn = setTimeout(() => { target = null; schedule(); }, 1100 + Math.random() * 700);
    }
    scheduleIdle();
  }, 5000 + Math.random() * 5000);
}

function onPointerMove(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return;
  target = { x: e.clientX, y: e.clientY };
  schedule();
}
function onPointerDown(e: PointerEvent) {
  if (e.pointerType === 'mouse') return;
  lastTouch = Date.now();
  target = { x: e.clientX, y: e.clientY };
  schedule();
  clearTimeout(touchReturn);
  touchReturn = setTimeout(() => { target = null; schedule(); }, 1600);
}

function listen() {
  if (listening) return;
  listening = true;
  addEventListener('pointermove', onPointerMove, { passive: true });
  addEventListener('pointerdown', onPointerDown, { passive: true });
  addEventListener('scroll', schedule, { passive: true });
  if (matchMedia('(hover: none)').matches) scheduleIdle();
}
function unlisten() {
  listening = false;
  removeEventListener('pointermove', onPointerMove);
  removeEventListener('pointerdown', onPointerDown);
  removeEventListener('scroll', schedule);
  clearTimeout(idleTimer);
  clearTimeout(touchReturn);
  cancelAnimationFrame(raf);
  raf = 0;
}

/**
 * Bring a rendered mark to life. `hoverEl` (usually the logo link) centres the eye on mouse hover.
 * Returns the cleanup function.
 */
export function registerEye(svg: SVGSVGElement, hoverEl?: Element | null): () => void {
  if (typeof window === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const eg = svg.querySelector<SVGGElement>('.visitor-eye');
  if (!eg) return () => {};
  const d = eg.dataset;
  const E: EyeState = {
    svg, eg,
    lid: svg.querySelector('.visitor-lid'),
    pupil: svg.querySelector('.visitor-pupil'),
    trails: [...svg.querySelectorAll<SVGElement>('.visitor-trail')],
    rest: (d.rest ?? '60,60').split(',').map(Number) as [number, number],
    er: Number(d.er), hr: Number(d.hr), hcy: Number(d.hcy), lidMax: Number(d.lidmax),
    hover: false, blinking: false, lidTarget: .3, lastT: '',
  };
  live.set(svg, E);
  listen();

  const enter = (e: Event) => { if ((e as PointerEvent).pointerType === 'mouse') { E.hover = true; update(E); } };
  const leave = (e: Event) => { if ((e as PointerEvent).pointerType === 'mouse') { E.hover = false; update(E); } };
  hoverEl?.addEventListener('pointerenter', enter);
  hoverEl?.addEventListener('pointerleave', leave);

  if (E.lid) scheduleBlink(E);
  update(E);

  return () => {
    clearTimeout(E.blinkTimer);
    clearTimeout(E.fade);
    hoverEl?.removeEventListener('pointerenter', enter);
    hoverEl?.removeEventListener('pointerleave', leave);
    live.delete(svg);
    if (!live.size) unlisten();
  };
}
