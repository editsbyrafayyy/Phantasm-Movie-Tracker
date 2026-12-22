'use client';

import { useState } from 'react';
import Toast, { type ToastType } from '@/components/ui/Toast';

/**
 * Share a page: the phone's share sheet where there is one, otherwise copy the link and say so.
 * Returns `share(title, path)` and the toast to render.
 */
export function useShare() {
  const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null);

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setToast({ message: 'Link copied', type: 'success' });
    } catch {
      setToast({ message: 'Could not copy the link', type: 'error' });
    }
  }

  async function share(title: string, path: string) {
    const url = new URL(path, window.location.origin).toString();
    if (!navigator.share || !window.matchMedia('(hover: none)').matches) return copy(url);
    try {
      await navigator.share({ title: `${title} on Phantasm`, url });
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') void copy(url);   // closing the sheet isn't a failure
    }
  }

  const toastEl = toast ? <Toast message={toast.message} type={toast.type} onDismiss={() => setToast(null)} /> : null;
  return { share, toastEl };
}
