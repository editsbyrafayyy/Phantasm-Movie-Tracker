'use client';

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/** A tap that moved less than this is a tap. */
const TAP = 8;
const MAX_ZOOM = 4;
const DOUBLE_TAP_ZOOM = 2.5;

/**
 * The poster, as big as the screen allows. Pinch or double-tap to zoom (double-click on a
 * computer), drag to look around, swipe down or tap outside to close. It grows out of the
 * poster you tapped and shrinks back into it.
 */
export default function PosterViewer({ src, preview, title, from, onClose }: {
  src:     string;
  /** The smaller copy already on the page: shown until the big one loads. */
  preview: string | null;
  title:   string;
  /** The poster it opens from, to grow out of and shrink back into. */
  from:    HTMLElement | null;
  onClose: () => void;
}) {
  const root  = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const shut  = useRef<HTMLButtonElement>(null);
  const closing = useRef(false);
  const closeRef = useRef<() => void>(onClose);

  useEffect(() => {
    const el = frame.current, box = root.current;
    if (!el || !box) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Where the poster is on the page, as a transform of the frame: to grow from and shrink into.
    const fromPage = () => {
      const a = from?.getBoundingClientRect(), b = el.getBoundingClientRect();
      if (!a || !a.width || !b.width || a.bottom < 0 || a.top > innerHeight) return null;
      return `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px, ${a.top + a.height / 2 - (b.top + b.height / 2)}px) scale(${a.width / b.width})`;
    };
    const start = fromPage();
    if (!reduce && start) el.animate([{ transform: start }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.22,1,.36,1)' });
    box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduce ? 120 : 240, easing: 'ease-out', fill: 'backwards' });

    // ── Zoom, pan and swipe-to-close, with pointer events (touch, pen and mouse alike) ──
    let s = 1, tx = 0, ty = 0;           // the picture's zoom and offset
    let drop = 0;                        // how far it's been pulled down to close (at 1×)
    const pts = new Map<number, { x: number; y: number }>();
    let pinch: { d: number; s: number; qx: number; qy: number } | null = null;
    let pan: { x: number; y: number; tx: number; ty: number; t: number; moved: boolean; axis: 'x' | 'y' | null; onPicture: boolean } | null = null;
    let lastTap = { t: 0, x: 0, y: 0 };
    let lastKind = '';

    const paint = (animate = false) => {
      el.style.transition = animate ? 'transform .28s cubic-bezier(.22,1,.36,1)' : 'none';
      el.style.transform = `translate(${tx}px, ${ty + drop}px) scale(${s})`;
      box.style.setProperty('--shade', String(Math.max(0.15, 1 - drop / 400)));
    };
    const centre = () => { const r = box.getBoundingClientRect(); return { x: r.width / 2, y: r.height / 2 }; };
    // Keep the zoomed picture over the screen: no pulling an edge past the middle.
    const settle = () => {
      if (s <= 1.02) { s = 1; tx = 0; ty = 0; return; }
      const w = el.offsetWidth * s, h = el.offsetHeight * s;
      const mx = Math.max(0, (w - box.clientWidth) / 2), my = Math.max(0, (h - box.clientHeight) / 2);
      tx = Math.min(mx, Math.max(-mx, tx));
      ty = Math.min(my, Math.max(-my, ty));
    };
    const zoomAt = (x: number, y: number, to: number) => {
      const c = centre();
      // The point under (x, y) stays under it.
      const qx = (x - c.x - tx) / s, qy = (y - c.y - ty) / s;
      s = to; tx = x - c.x - s * qx; ty = y - c.y - s * qy;
      settle(); paint(true);
    };

    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('button')) return;
      lastKind = e.pointerType;
      // Captured, so later events all come to the box: note now whether it began on the picture.
      const onPicture = !!(e.target as HTMLElement).closest('.poster-viewer-frame');
      box.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const c = centre(), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s, qx: (mx - c.x - tx) / s, qy: (my - c.y - ty) / s };
        pan = null; drop = 0;
      } else if (pts.size === 1) {
        pan = { x: e.clientX, y: e.clientY, tx, ty, t: e.timeStamp, moved: false, axis: null, onPicture };
      }
    };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pts.size >= 2) {
        const [a, b] = [...pts.values()];
        const c = centre(), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        s = Math.min(MAX_ZOOM, Math.max(0.8, pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d));
        tx = mx - c.x - s * pinch.qx; ty = my - c.y - s * pinch.qy;
        paint();
        return;
      }
      if (!pan) return;
      const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
      if (!pan.moved && Math.hypot(dx, dy) < TAP) return;
      pan.moved = true;
      if (s > 1) { tx = pan.tx + dx; ty = pan.ty + dy; paint(); return; }
      // At 1×: a pull downwards closes; sideways does nothing.
      pan.axis ??= Math.abs(dy) > Math.abs(dx) ? 'y' : 'x';
      if (pan.axis === 'y') { drop = Math.max(0, dy); paint(); }
    };
    const up = (e: PointerEvent) => {
      if (!pts.delete(e.pointerId)) return;
      if (pinch) {
        if (pts.size < 2) { pinch = null; settle(); paint(true); }
        // One finger left on the glass carries on as a pan.
        const [rest] = [...pts.values()];
        if (rest) pan = { x: rest.x, y: rest.y, tx, ty, t: e.timeStamp, moved: true, axis: null, onPicture: true };
        return;
      }
      const p = pan; pan = null;
      if (!p) return;
      if (drop > 0) {
        const fast = drop / Math.max(1, e.timeStamp - p.t) > 0.6;
        if (drop > 110 || fast) { close(true); return; }
        drop = 0; paint(true); return;
      }
      if (p.moved) { settle(); paint(true); return; }
      // A tap: twice on the picture zooms in or out (a mouse uses dblclick); once outside it closes.
      const twice = e.timeStamp - lastTap.t < 300 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30;
      lastTap = { t: e.timeStamp, x: e.clientX, y: e.clientY };
      if (twice && p.onPicture && e.pointerType !== 'mouse') { lastTap.t = 0; zoomAt(e.clientX, e.clientY, s > 1 ? 1 : DOUBLE_TAP_ZOOM); return; }
      if (!p.onPicture && s === 1) close();
    };
    // Captured pointers send the click to the box, so ask where it was, not what it hit.
    const onFrame = (x: number, y: number) => { const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
    const dbl = (e: MouseEvent) => {
      if (lastKind === 'mouse' && onFrame(e.clientX, e.clientY)) zoomAt(e.clientX, e.clientY, s > 1 ? 1 : DOUBLE_TAP_ZOOM);
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, Math.min(MAX_ZOOM, Math.max(1, s * (e.deltaY < 0 ? 1.25 : 0.8))));
    };

    // ── Closing: back into the poster on the page, or away downwards after a swipe ──
    function close(swiped = false) {
      if (closing.current || !el || !box) return;
      closing.current = true;
      const end = !swiped && s === 1 ? fromPage() : null;
      const done = () => onClose();
      if (reduce) { box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }).onfinish = done; return; }
      el.style.transition = 'none';
      const now = el.style.transform || 'none';
      el.animate(
        [{ transform: now }, { transform: end ?? `translate(${tx}px, ${ty + drop + innerHeight * 0.6}px) scale(${s})` }],
        { duration: end ? 300 : 260, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' },
      );
      box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out', fill: 'forwards' }).onfinish = done;
    }
    closeRef.current = () => close();

    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab') { e.preventDefault(); shut.current?.focus(); }   // the only thing to focus
    };

    box.addEventListener('pointerdown', down);
    box.addEventListener('pointermove', move);
    box.addEventListener('pointerup', up);
    box.addEventListener('pointercancel', up);
    box.addEventListener('dblclick', dbl);
    box.addEventListener('wheel', wheel, { passive: false });
    document.addEventListener('keydown', key);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const back = document.activeElement as HTMLElement | null;
    shut.current?.focus({ preventScroll: true });
    return () => {
      box.removeEventListener('pointerdown', down);
      box.removeEventListener('pointermove', move);
      box.removeEventListener('pointerup', up);
      box.removeEventListener('pointercancel', up);
      box.removeEventListener('dblclick', dbl);
      box.removeEventListener('wheel', wheel);
      document.removeEventListener('keydown', key);
      document.body.style.overflow = prevOverflow;
      back?.focus({ preventScroll: true });
    };
  }, [from, onClose]);

  return createPortal(
    <div ref={root} className="poster-viewer" role="dialog" aria-modal="true" aria-label={`${title} poster`}>
      <div
        ref={frame}
        className="poster-viewer-frame"
        style={preview ? { backgroundImage: `url("${preview}")` } : undefined}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a remote poster at full size, shown as is */}
        <img src={src} alt={`${title} poster`} draggable={false} />
      </div>
      <button ref={shut} type="button" className="icon-btn poster-viewer-close" aria-label="Close" onClick={() => closeRef.current()}>
        <X size={20} aria-hidden="true" />
      </button>
    </div>,
    document.body,
  );
}
