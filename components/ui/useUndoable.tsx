'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Toast from '@/components/ui/Toast';

const WAIT = 5000;

interface Pending { commit: () => void; timer: ReturnType<typeof setTimeout> }

/**
 * Small removals happen at once, with Undo for five seconds instead of an "Are you sure?".
 * The change shows straight away; the request goes out when the five seconds are up, or
 * right away if you leave the page first (send it with `keepalive` so it survives that).
 */
export function useUndoable() {
  const pending = useRef(new Map<number, Pending>());
  const seq = useRef(0);
  const [toast, setToast] = useState<{ id: number; message: string; undo: () => void } | null>(null);

  const flush = useCallback(() => {
    for (const p of pending.current.values()) { clearTimeout(p.timer); p.commit(); }
    pending.current.clear();
  }, []);

  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => { window.removeEventListener('pagehide', flush); flush(); };
  }, [flush]);

  /** `restore` puts things back on screen; `commit` sends the removal for real. */
  const remove = useCallback((message: string, commit: () => void, restore: () => void) => {
    const id = ++seq.current;
    const timer = setTimeout(() => { pending.current.delete(id); commit(); }, WAIT);
    pending.current.set(id, { commit, timer });
    setToast({
      id,
      message,
      undo: () => {
        const p = pending.current.get(id);
        if (!p) return;                               // already sent
        clearTimeout(p.timer);
        pending.current.delete(id);
        restore();
      },
    });
  }, []);

  const toastEl = toast && (
    <Toast
      key={toast.id}
      message={toast.message}
      type="success"
      duration={WAIT}
      onUndo={toast.undo}
      onDismiss={() => setToast(t => (t?.id === toast.id ? null : t))}
    />
  );

  return { remove, toastEl };
}
