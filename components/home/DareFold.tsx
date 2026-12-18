'use client';

import { useState, type ReactNode } from 'react';
import { Plus } from 'lucide-react';

/** On phones the recommend box is one line until it's opened; on wider screens the button is hidden and it's always open. */
export default function DareFold({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`dare-panel${open ? ' is-open' : ''}`}>
      <button type="button" className="icon-btn dare-fold" aria-expanded={open} aria-controls="dare-panel-body" aria-label="Recommend me something" onClick={() => setOpen(o => !o)}>
        <Plus size={18} aria-hidden="true" />
      </button>
      <div id="dare-panel-body">{children}</div>
    </div>
  );
}
