'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Play } from 'lucide-react';
import { entryFor, resumeAt, useWatchHistory } from '@/lib/watchHistory';

/**
 * The Watch button. Started a film? It says how far in you are. Watching a show? It goes
 * straight to the episode you were on.
 */
export default function ResumeLink({ href, ids, children, className, title }: {
  href: string;
  ids: (string | number | null | undefined)[];
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  const entry = entryFor(useWatchHistory(), ids);
  const toPlayer = href.startsWith('/stream/');   // not the sign-in link guests get
  const show = toPlayer && entry?.type === 'tv' && entry.season && entry.episode ? entry : null;
  const at = show || !toPlayer ? null : resumeAt(entry);
  let to = href;
  if (show) {
    const [path, query = ''] = href.split('?');
    const q = new URLSearchParams(query);
    q.set('s', String(show.season)); q.set('e', String(show.episode));
    to = `${path}?${q}`;
  }
  return (
    <Link href={to} className={className} title={title}>
      <Play size={16} fill="currentColor" aria-hidden="true" />
      {show ? `Continue S${show.season} · E${show.episode}` : at !== null ? <>Resume <span className="resume-at">{at}%</span></> : children}
    </Link>
  );
}
