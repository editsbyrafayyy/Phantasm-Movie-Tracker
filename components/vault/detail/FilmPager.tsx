'use client';

import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { readSequenceRaw, type VaultSequence } from '@/lib/vaultReturn';

const noSubscribe = () => () => {};

/** Typing somewhere, or a dialog/menu is open: the arrow keys belong to that. */
function keysAreTaken(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return true;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.closest('[role="slider"],[role="tablist"],[role="menu"],[role="listbox"]'))) return true;
  return !!document.querySelector('[role="dialog"],[aria-modal="true"]');
}

/**
 * Step through the vault list you came from without going back to it: ‹ 12 of 33 ›, the
 * ← → keys on a keyboard, or a sideways swipe across the hero on a phone. Each step replaces
 * the page in history, so Back still goes straight to the vault.
 */
export default function FilmPager({ id }: { id: string }) {
  const router = useRouter();
  const search = useSearchParams().toString();
  const raw = useSyncExternalStore(noSubscribe, readSequenceRaw, () => null);
  const seq = useMemo(() => { try { return raw ? JSON.parse(raw) as VaultSequence : null; } catch { return null; } }, [raw]);
  const at = seq?.films.findIndex(f => f.id === id) ?? -1;
  const prev = at > 0 ? seq!.films[at - 1] : null;
  const next = seq && at >= 0 && at < seq.films.length - 1 ? seq.films[at + 1] : null;
  const href = (f: { id: string }) => `/vault/${f.id}${search ? `?${search}` : ''}`;
  const navRef = useRef<HTMLElement>(null);

  const go = useRef<(dir: -1 | 1) => void>(() => {});
  useEffect(() => {
    go.current = dir => {
      const f = dir < 0 ? prev : next;
      if (f) router.replace(href(f));
    };
  });

  useEffect(() => {
    if (at < 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (keysAreTaken(e)) return;
      e.preventDefault();
      go.current(e.key === 'ArrowLeft' ? -1 : 1);
    };
    // A decided sideways swipe on the hero (not a scroll, not a slow drag).
    const hero = navRef.current?.closest('.vdetail-hero') as HTMLElement | null;
    let start: { x: number; y: number; t: number } | null = null;
    const down = (e: TouchEvent) => {
      const p = e.touches[0];
      start = e.touches.length === 1 && !(e.target as Element).closest('a,button') ? { x: p.clientX, y: p.clientY, t: e.timeStamp } : null;
    };
    const up = (e: TouchEvent) => {
      if (!start) return;
      const p = e.changedTouches[0];
      const dx = p.clientX - start.x, dy = p.clientY - start.y;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2 && e.timeStamp - start.t < 700) go.current(dx < 0 ? 1 : -1);
      start = null;
    };
    const cancel = () => { start = null; };
    window.addEventListener('keydown', onKey);
    hero?.addEventListener('touchstart', down, { passive: true });
    hero?.addEventListener('touchend', up, { passive: true });
    hero?.addEventListener('touchcancel', cancel, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      hero?.removeEventListener('touchstart', down);
      hero?.removeEventListener('touchend', up);
      hero?.removeEventListener('touchcancel', cancel);
    };
  }, [at]);

  if (!seq || at < 0 || seq.films.length < 2) return null;

  return (
    <nav ref={navRef} className="vdetail-pager" aria-label="Films in this vault list">
      {prev
        ? <Link href={href(prev)} replace className="vdetail-pager-btn" aria-label={`Previous: ${prev.title}`} title={`← ${prev.title}`}><ChevronLeft size={18} aria-hidden="true" /></Link>
        : <span className="vdetail-pager-btn is-off" aria-hidden="true"><ChevronLeft size={18} /></span>}
      <span className="vdetail-pager-at"><strong>{at + 1}</strong> of {seq.films.length}</span>
      {next
        ? <Link href={href(next)} replace className="vdetail-pager-btn" aria-label={`Next: ${next.title}`} title={`${next.title} →`}><ChevronRight size={18} aria-hidden="true" /></Link>
        : <span className="vdetail-pager-btn is-off" aria-hidden="true"><ChevronRight size={18} /></span>}
    </nav>
  );
}
