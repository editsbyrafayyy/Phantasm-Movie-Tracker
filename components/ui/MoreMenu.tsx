'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { MoreHorizontal } from 'lucide-react';
import ActionSheet from './ActionSheet';
import { usePhone } from './usePhone';
import { usePlacement } from './usePlacement';
import { usePresence } from './usePresence';

export interface MoreMenuItem {
  label:    string;
  icon?:    ReactNode;
  onSelect: () => void;
  danger?:  boolean;
  disabled?: boolean;
}

/** An icon button that opens a short menu of less-used actions. Keyboard: arrows, Home/End, Escape. */
export default function MoreMenu({ items, label = 'More actions', title, className = '' }: {
  items:      MoreMenuItem[];
  label?:     string;
  /** Heading of the phone sheet (the menu's label when not given). */
  title?:     string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const phone = usePhone();
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  // Desktop list: placed where it fits, and kept a moment after closing so it can animate out.
  const { mounted, closing } = usePresence(open && !phone);
  usePlacement(open && !phone, button, list);

  useEffect(() => {
    if (!open || phone) return;
    const items = () => [...(list.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [])];
    items()[0]?.focus();
    const away = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); button.current?.focus(); return; }
      if (e.key === 'Tab') { setOpen(false); return; }
      const all = items();
      const at = all.indexOf(document.activeElement as HTMLButtonElement);
      const to = e.key === 'ArrowDown' ? (at + 1) % all.length
        : e.key === 'ArrowUp' ? (at - 1 + all.length) % all.length
        : e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : -1;
      if (to >= 0) { e.preventDefault(); all[to]?.focus(); }
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', keys);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', keys); };
  }, [open, phone]);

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
      {open && phone && (
        <ActionSheet
          title={title ?? label}
          actions={items.map(item => ({ label: item.label, icon: item.icon, onSelect: item.onSelect, danger: item.danger, disabled: item.disabled }))}
          onClose={() => { setOpen(false); button.current?.focus(); }}
        />
      )}
      {mounted && !phone && (
        <div ref={list} id={id} role="menu" aria-label={label} className={`pop-menu more-menu-list${closing ? ' is-closing' : ''}`}>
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
