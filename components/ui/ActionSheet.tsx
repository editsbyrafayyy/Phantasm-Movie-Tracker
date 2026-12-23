'use client';

import { useId, type ReactNode } from 'react';
import Link from 'next/link';
import Modal from './Modal';

export interface SheetAction {
  label:     string;
  icon?:     ReactNode;
  /** A link (closes the sheet as it goes), or… */
  href?:     string;
  /** …a button. */
  onSelect?: () => void;
  danger?:   boolean;
  disabled?: boolean;
  /** Marks the current choice in a picker. */
  active?:   boolean;
}

/**
 * A short list of actions or choices. On a phone it slides up from the bottom and drags down
 * to close (Modal does both); on a larger screen it's a small centred panel.
 */
export default function ActionSheet({ title, sub, actions, onClose, role = 'menu' }: {
  title:    ReactNode;
  sub?:     ReactNode;
  actions:  SheetAction[];
  onClose:  () => void;
  /** `listbox` when it's a choice (sort, subgenre); `menu` for actions. */
  role?:    'menu' | 'listbox';
}) {
  const id = useId();
  const itemRole = role === 'menu' ? 'menuitem' : 'option';
  return (
    <Modal onClose={onClose} size="sm" className="action-sheet" hideClose labelledBy={id}>
      <div className="action-sheet-head">
        <p id={id} className="action-sheet-title">{title}</p>
        {sub && <p className="action-sheet-sub">{sub}</p>}
      </div>
      <div className="action-sheet-list" role={role} aria-labelledby={id}>
        {actions.map(a => {
          const cls = `action-sheet-item${a.danger ? ' is-danger' : ''}${a.active ? ' is-active' : ''}`;
          const extra = role === 'listbox' ? { 'aria-selected': !!a.active } : {};
          return a.href && !a.disabled ? (
            <Link key={a.label} href={a.href} role={itemRole} className={cls} onClick={onClose} {...extra}>
              {a.icon}{a.label}
            </Link>
          ) : (
            <button
              key={a.label}
              type="button"
              role={itemRole}
              className={cls}
              disabled={a.disabled}
              onClick={() => { onClose(); a.onSelect?.(); }}
              {...extra}
            >
              {a.icon}{a.label}
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
