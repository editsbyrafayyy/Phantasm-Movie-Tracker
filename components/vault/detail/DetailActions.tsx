'use client';

import Link from 'next/link';
import { Copy, Gauge, Layers, Link2, Pencil, Pin, Plus, Share2, Trash2 } from 'lucide-react';
import ResumeLink from '@/components/ui/ResumeLink';
import MoreMenu, { type MoreMenuItem } from '@/components/ui/MoreMenu';
import type { Entry } from '@/lib/types';

interface DetailActionsProps {
  entry:             Entry;
  canStream:         boolean;
  viewerEntry:       { id: string; total: number | null } | null;
  isOwner:           boolean;
  isSiteOwner:       boolean;
  mustWatch:         boolean;
  togglingMustWatch: boolean;
  onToggleMustWatch: () => void;
  onSaveToStack:     () => void;
  onCopySummary:     () => void;
  onCopyLink:        () => void;
  onShare:           () => void;
  onDelete:          () => void;
}

/** Primary (watch) + secondary actions for a vault entry. */
export default function DetailActions({
  entry, canStream, viewerEntry, isOwner, isSiteOwner, mustWatch, togglingMustWatch,
  onToggleMustWatch, onSaveToStack, onCopySummary, onCopyLink, onShare, onDelete,
}: DetailActionsProps) {
  const { movie } = entry;
  const title = movie.title ?? 'Unknown';
  const streamId = movie.omdb_id || movie.tmdb_id;
  const addHref = movie.omdb_id
    ? `/add?omdbId=${movie.omdb_id}&title=${encodeURIComponent(title)}`
    : movie.tmdb_id
      ? `/add?tmdbId=${movie.tmdb_id}&type=${movie.media_type ?? 'movie'}&title=${encodeURIComponent(title)}`
      : `/add?title=${encodeURIComponent(title)}`;

  // Phones keep the main action and your own score in the row; the rest go in the menu.
  const more: MoreMenuItem[] = [
    ...(canStream ? [{ label: 'Save to stack', icon: <Layers size={16} aria-hidden="true" />, onSelect: onSaveToStack }] : []),
    ...(isSiteOwner ? [{ label: mustWatch ? 'Unmark must watch' : 'Mark must watch', icon: <Pin size={16} aria-hidden="true" />, onSelect: onToggleMustWatch, disabled: togglingMustWatch }] : []),
    ...(canStream ? [
      { label: 'Copy summary', icon: <Copy size={16} aria-hidden="true" />, onSelect: onCopySummary },
      { label: 'Copy link', icon: <Link2 size={16} aria-hidden="true" />, onSelect: onCopyLink },
    ] : []),
    ...(canStream && isOwner ? [{ label: 'Delete entry', icon: <Trash2 size={16} aria-hidden="true" />, onSelect: onDelete, danger: true }] : []),
  ];

  return (
    <>
      {streamId && canStream && (
        <ResumeLink href={`/stream/${streamId}`} ids={[movie.tmdb_id, movie.omdb_id]} className="btn-primary vdetail-watch-btn">
          Watch now
        </ResumeLink>
      )}

      {canStream && (
        <>
          {!isOwner && (viewerEntry ? (
            <Link href={`/vault/${viewerEntry.id}`} className="btn-secondary vdetail-your-score">
              Your score
              <strong>{(viewerEntry.total ?? 0) > 0 ? viewerEntry.total : '—'}</strong>
            </Link>
          ) : (
            <Link href={addHref} className="btn-secondary">
              <Plus size={16} aria-hidden="true" />
              Add to my vault
            </Link>
          ))}
          <button type="button" onClick={onSaveToStack} className="btn-secondary vdetail-desk">
            <Layers size={16} aria-hidden="true" />
            Save to stack
          </button>
        </>
      )}

      {isSiteOwner && (
        <button
          type="button"
          onClick={onToggleMustWatch}
          disabled={togglingMustWatch}
          className={`btn-secondary vdetail-desk${mustWatch ? ' is-active' : ''}`}
          aria-pressed={mustWatch}
        >
          <Pin size={16} fill={mustWatch ? 'currentColor' : 'none'} aria-hidden="true" />
          {mustWatch ? 'Must watch' : 'Mark must watch'}
        </button>
      )}

      {isOwner && (
        <Link href={(entry.total ?? 0) > 0 ? `/update?id=${entry.id}` : `/vault/rate?start=${entry.id}`} className="btn-secondary">
          {(entry.total ?? 0) > 0
            ? <><Pencil size={16} aria-hidden="true" />Edit</>
            : <><Gauge size={16} aria-hidden="true" />Score it</>}
        </Link>
      )}

      {!canStream && (
        <button type="button" onClick={onShare} className="btn-secondary">
          <Share2 size={16} aria-hidden="true" />
          Share
        </button>
      )}

      {canStream && (
        <span className="vdetail-icon-actions vdetail-desk">
          <button type="button" onClick={onCopySummary} className="icon-btn" aria-label="Copy summary" data-tip="Copy summary">
            <Copy size={16} aria-hidden="true" />
          </button>
          <button type="button" onClick={onCopyLink} className="icon-btn" aria-label="Copy link" data-tip="Copy link">
            <Link2 size={16} aria-hidden="true" />
          </button>
          {isOwner && (
            <button type="button" onClick={onDelete} className="icon-btn vdetail-delete-btn" aria-label="Delete entry" data-tip="Delete entry">
              <Trash2 size={16} aria-hidden="true" />
            </button>
          )}
        </span>
      )}

      {more.length > 0 && <MoreMenu items={more} className="vdetail-more" />}
    </>
  );
}
