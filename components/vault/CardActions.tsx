'use client';

import { useRef, useState } from 'react';
import { Gauge, Link2, Pencil, Play, Star } from 'lucide-react';
import ActionSheet, { type SheetAction } from '@/components/ui/ActionSheet';
import Toast from '@/components/ui/Toast';
import type { VaultGridEntry } from '@/lib/types';

/** Must watch changed from a card this visit (the grid's own data isn't reloaded). */
const mustWatchNow = new Map<string, boolean>();

/**
 * What a long press on a vault poster offers on a phone: watch it, score or edit it, mark it
 * must watch (site owner), copy its link. Stays mounted after the sheet closes until any
 * message it shows is gone, then calls `onDone`.
 */
export default function CardActions({ entry, own, siteOwner, onDone }: {
  entry:     VaultGridEntry;
  /** Your own entry: scoring and must watch are offered. */
  own:       boolean;
  siteOwner: boolean;
  onDone:    () => void;
}) {
  const [sheet, setSheet] = useState(true);
  const [mustWatch, setMustWatch] = useState(() => mustWatchNow.get(entry.id) ?? !!entry.must_watch);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error'; onUndo?: () => void } | null>(null);
  /** An action that will report back is running: stay mounted for its message. */
  const busy = useRef(false);
  const { movie } = entry;
  const scored = entry.total !== null && entry.total > 0;

  const setMust = async (value: boolean) => {
    setMustWatch(value);
    try {
      const res = await fetch(`/api/movies/${entry.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ must_watch: value }),
      });
      if (!res.ok) throw new Error(String(res.status));
      mustWatchNow.set(entry.id, value);
      return true;
    } catch {
      setMustWatch(!value);
      setToast({ message: 'Could not change Must watch. Try again.', type: 'error' });
      return false;
    }
  };

  const actions: SheetAction[] = [
    ...(movie.tmdb_id ? [{ label: 'Watch now', icon: <Play size={18} aria-hidden="true" />, href: `/stream/${movie.tmdb_id}` }] : []),
    ...(own ? [scored
      ? { label: 'Edit score', icon: <Pencil size={18} aria-hidden="true" />, href: `/update?id=${entry.id}` }
      : { label: 'Score it', icon: <Gauge size={18} aria-hidden="true" />, href: `/vault/rate?start=${entry.id}` }] : []),
    ...(own && siteOwner ? [{
      label: mustWatch ? 'Remove from Must watch' : 'Mark must watch',
      icon: <Star size={18} aria-hidden="true" fill={mustWatch ? 'currentColor' : 'none'} />,
      onSelect: async () => {
        busy.current = true;
        const next = !mustWatch;
        if (await setMust(next)) {
          setToast({ message: next ? 'Marked must watch' : 'Removed from must watch', type: 'success', onUndo: () => { void setMust(!next); } });
        }
      },
    }] : []),
    {
      label: 'Copy link',
      icon: <Link2 size={18} aria-hidden="true" />,
      onSelect: () => {
        busy.current = true;
        (navigator.clipboard?.writeText(`${location.origin}/vault/${entry.id}`) ?? Promise.reject())
          .then(() => setToast({ message: 'Link copied', type: 'success' }))
          .catch(() => setToast({ message: 'Could not copy the link', type: 'error' }));
      },
    },
  ];

  // The sheet closes before the chosen action runs (same click): look once it has.
  const close = () => { setSheet(false); setTimeout(() => { if (!busy.current) onDone(); }, 0); };

  return (
    <>
      {sheet && (
        <ActionSheet
          title={movie.title}
          sub={[movie.year, scored ? `${entry.total}/10` : 'Not scored yet'].filter(Boolean).join(' · ')}
          actions={actions}
          onClose={close}
        />
      )}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onUndo={toast.onUndo}
          onDismiss={() => { setToast(null); onDone(); }}
        />
      )}
    </>
  );
}
