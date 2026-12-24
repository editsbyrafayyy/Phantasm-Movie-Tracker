'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalProps {
  onClose:    () => void;
  /** Visible heading. Omit only when the children render their own heading with `labelledBy`. */
  title?:     ReactNode;
  labelledBy?: string;
  size?:      'sm' | 'md' | 'lg';
  /** Extra class on the panel for component-specific layout. */
  className?: string;
  /** Hide the built-in close button (e.g. when the content provides its own). */
  hideClose?: boolean;
  children:   ReactNode;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Shared accessible modal: portal, scrim, Escape to close, focus trap,
 * focus restore and body scroll lock. Renders as a bottom sheet on phones.
 * Mount it conditionally — it is always "open" while rendered.
 */
export default function Modal({ onClose, title, labelledBy, size = 'md', className, hideClose, children }: ModalProps) {
  const panelRef  = useRef<HTMLDivElement>(null);
  const rootRef   = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const titleId   = useId();

  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  // Closing by the scrim, Escape or the X plays the exit first (a sheet slides back down).
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { onCloseRef.current(); return; }
    closingRef.current = true;
    setClosing(true);
    setTimeout(() => onCloseRef.current(), 160);
  }, []);
  const requestCloseRef = useRef(requestClose);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>('[data-autofocus]') ?? panel?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? panel)?.focus();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        requestCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panel) return;
      const nodes = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(n => n.offsetParent !== null);
      if (nodes.length === 0) { e.preventDefault(); return; }
      const firstNode = nodes[0];
      const lastNode  = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === firstNode) { e.preventDefault(); lastNode.focus(); }
      else if (!e.shiftKey && document.activeElement === lastNode) { e.preventDefault(); firstNode.focus(); }
    };
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, []);

  // A phone keyboard covers the bottom of the screen without moving the page under it, which
  // would hide the very field you're typing in on a bottom sheet. Lift the sheet above it.
  useEffect(() => {
    const vv = window.visualViewport;
    const root = rootRef.current;
    if (!vv || !root) return;
    const lift = () => {
      const covered = vv.scale > 1.01 ? 0 : window.innerHeight - vv.height - vv.offsetTop;
      root.style.setProperty('--kb', `${covered > 80 ? Math.round(covered) : 0}px`);
    };
    lift();
    vv.addEventListener('resize', lift);
    vv.addEventListener('scroll', lift);
    return () => { vv.removeEventListener('resize', lift); vv.removeEventListener('scroll', lift); };
  }, []);

  // On a phone the panel is a sheet: drag it down by its top strip to close it.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const phone = window.matchMedia('(max-width: 640px)');
    let from = 0, dy = 0, t0 = 0, dragging = false;
    const start = (e: TouchEvent) => {
      if (!phone.matches || e.touches.length !== 1 || panel.scrollTop > 0) return;
      const y = e.touches[0].clientY;
      if (y - panel.getBoundingClientRect().top > 56) return;
      if ((e.target as Element).closest('input, textarea, select, [role="slider"]')) return;
      dragging = true; from = y; dy = 0; t0 = e.timeStamp;
      panel.style.animation = 'none';
      panel.style.transition = 'none';
    };
    const move = (e: TouchEvent) => {
      if (!dragging) return;
      dy = Math.max(0, e.touches[0].clientY - from);
      if (dy > 0 && e.cancelable) e.preventDefault();
      panel.style.transform = dy ? `translateY(${dy}px)` : '';
    };
    const end = (e: TouchEvent) => {
      if (!dragging) return;
      dragging = false;
      const flick = dy > 40 && dy / Math.max(1, e.timeStamp - t0) > 0.6;
      panel.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)';
      if (dy > 110 || flick) {
        panel.style.transform = 'translateY(100%)';
        setTimeout(() => onCloseRef.current(), 180);
      } else {
        panel.style.transform = '';
      }
    };
    panel.addEventListener('touchstart', start, { passive: true });
    panel.addEventListener('touchmove', move, { passive: false });
    panel.addEventListener('touchend', end);
    panel.addEventListener('touchcancel', end);
    return () => {
      panel.removeEventListener('touchstart', start);
      panel.removeEventListener('touchmove', move);
      panel.removeEventListener('touchend', end);
      panel.removeEventListener('touchcancel', end);
    };
  }, []);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div ref={rootRef} className={`modal-root${closing ? ' is-closing' : ''}`}>
      <div className="modal-scrim" onClick={requestClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy ?? (title ? titleId : undefined)}
        tabIndex={-1}
        className={`modal-panel modal-${size}${className ? ` ${className}` : ''}`}
      >
        {(title || !hideClose) && (
          <div className="modal-head">
            {title && <h2 id={titleId} className="modal-title">{title}</h2>}
            {!hideClose && (
              <button type="button" className="icon-btn modal-close" onClick={requestClose} aria-label="Close">
                <X size={18} />
              </button>
            )}
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}
