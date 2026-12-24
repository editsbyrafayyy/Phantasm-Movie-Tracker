'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Gauge, X } from 'lucide-react';
import { useAuth } from '@/components/layout/AuthProvider';
import { useWatchHistory, type HistoryEntry } from '@/lib/watchHistory';

const ASKED_KEY = 'finished_nudged';
/** Only films finished in the last few hours: a week-old one isn't news. */
const RECENT_MS = 6 * 60 * 60 * 1000;

const isPlayer = (path: string) => path.startsWith('/stream/tmdb/') || /^\/stream\/[^/]+\/?$/.test(path);

function readAsked(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(ASKED_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}

/** Where scoring the film starts: Log a film, filled in (it notices if the film's already in your vault). */
function scoreHref(e: HistoryEntry) {
  const title = encodeURIComponent(e.title ?? '');
  return /^\d+$/.test(e.id) ? `/add?tmdbId=${e.id}&type=movie&title=${title}` : `/add?omdbId=${e.id}&title=${title}`;
}

/**
 * "You finished it: score it?" Once you've watched most of a film (the player page marks it
 * finished in the watch history), the next page you go to offers to score it. Asked once per
 * film; never over the player itself, and never for a show's episode.
 */
export default function FinishedNudge() {
  const { user } = useAuth();
  const pathname = usePathname();
  const history = useWatchHistory();
  const [asked, setAsked] = useState<string[] | null>(null);
  // When this app session began: a film finished after it always counts as recent.
  const [since] = useState(() => Date.now() - RECENT_MS);

  if (!user || isPlayer(pathname) || pathname.startsWith('/add') || pathname.startsWith('/update')) return null;
  const done = asked ?? (typeof window === 'undefined' ? [] : readAsked());
  let film: HistoryEntry | null = null;
  for (const e of history.values()) {
    if (!e.completed || e.type === 'tv' || !e.title || done.includes(e.id)) continue;
    if (!e.watchedAt || e.watchedAt < since) continue;
    if (!film || e.watchedAt > (film.watchedAt ?? 0)) film = e;
  }
  if (!film) return null;

  const settle = () => {
    const next = [film!.id, ...done].slice(0, 50);
    try { localStorage.setItem(ASKED_KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
    setAsked(next);
  };

  return (
    <div className="update-bar finished-nudge" role="status">
      <Gauge size={16} aria-hidden="true" />
      <p>You finished <strong>{film.title}</strong>. Score it?</p>
      <Link href={scoreHref(film)} className="btn-primary" onClick={settle}>Score it</Link>
      <button type="button" className="icon-btn" aria-label="Not now" onClick={settle}><X size={16} aria-hidden="true" /></button>
    </div>
  );
}
