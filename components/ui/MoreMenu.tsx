'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { MoreHorizontal } from 'lucide-react';

export interface MoreMenuItem {
  label:    string;
  icon?:    ReactNode;
  onSelect: () => void;
  danger?:  boolean;
  disabled?: boolean;
}

/** An icon button that opens a short menu of less-used actions. Keyboard: arrows, Home/End, Escape. */
export default function MoreMenu({ items, label = 'More actions', className = '' }: {
  items:      MoreMenuItem[];
  label?:     string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const list = () => [...(wrap.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])];
    list()[0]?.focus();
    const away = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); button.current?.focus(); return; }
      if (e.key === 'Tab') { setOpen(false); return; }
      const all = list();
      const at = all.indexOf(document.activeElement as HTMLButtonElement);
      const to = e.key === 'ArrowDown' ? (at + 1) % all.length
        : e.key === 'ArrowUp' ? (at - 1 + all.length) % all.length
        : e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : -1;
      if (to >= 0) { e.preventDefault(); all[to]?.focus(); }
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', keys);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', keys); };
  }, [open]);

  return (
    <div ref={wrap} className={`more-menu ${className}`}>
      <button
        ref={button}
        type="button"
        className="icon-btn more-menu-btn"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(o => !o)}
      >
        <MoreHorizontal size={16} aria-hidden="true" />
      </button>
      {open && (
        <div id={id} role="menu" aria-label={label} className="pop-menu more-menu-list">
          {items.map(item => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className={`pop-menu-item${item.danger ? ' is-danger' : ''}`}
              disabled={item.disabled}
              onClick={() => { setOpen(false); item.onSelect(); }}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
