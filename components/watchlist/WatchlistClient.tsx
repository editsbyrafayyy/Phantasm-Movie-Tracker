'use client';

import PosterProgress from '@/components/ui/PosterProgress';
import { useState, useMemo, useEffect, useLayoutEffect, useRef } from 'react';
import Image from '@/components/ui/FadeImage';
import { gridPosterUrl, tinyPosterStyle } from '@/components/vault/posterSrc';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Film, Flame, GripVertical, Pencil, Play, Search, Trash2 } from 'lucide-react';
import { Gravestone } from '@/components/ui/HorrorIcons';
import PageHeader from '@/components/ui/PageHeader';
import Toast from '@/components/ui/Toast';
import { useUndoable } from '@/components/ui/useUndoable';
import { invalidateWatchlistCache } from '@/components/watchlist/WatchlistButton';
import Candle from '@/components/watchlist/Candle';
import { prepare, score, tier } from '@/lib/search';
import { useSwipeAway } from '@/components/ui/useSwipeAway';

export interface WatchlistRow {
  id:         string;
  tmdb_id:    number;
  media_type: string;
  title:      string;
  poster_url: string | null;
  year:       number | null;
  added_at:   string;
}

type SortKey = 'custom' | 'recent' | 'year' | 'title' | 'type';
type MediaFilter = 'all' | 'movie' | 'tv';

const ORDER_KEY = 'vault_watchlist_order';

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'custom', label: 'My order' },
  { value: 'recent', label: 'Recently added' },
  { value: 'year',   label: 'Release year' },
  { value: 'title',  label: 'Title A–Z' },
  { value: 'type',   label: 'Films, then TV' },
];

const MEDIA_FILTERS: { value: MediaFilter; label: string }[] = [
  { value: 'all',   label: 'All' },
  { value: 'movie', label: 'Films' },
  { value: 'tv',    label: 'TV' },
];

function loadSavedOrder(): string[] | null {
  try {
    const raw = localStorage.getItem(ORDER_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : null;
  } catch { return null; }
}

function applySavedOrder(items: WatchlistRow[], order: string[]): WatchlistRow[] {
  const orderMap = new Map(order.map((id, i) => [id, i]));
  return [...items].sort((a, b) => (orderMap.get(a.id) ?? Infinity) - (orderMap.get(b.id) ?? Infinity));
}

function timeAgo(dateStr: string, now: number): string {
  const days  = Math.floor((now - new Date(dateStr).getTime()) / 86400000);
  const weeks = Math.floor(days / 7);
  if (days <= 0)  return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7)   return `${days}d ago`;
  if (weeks < 5)  return `${weeks}w ago`;
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

interface WatchlistClientProps {
  items: WatchlistRow[];
  loadError?: boolean;
}

export default function WatchlistClient({ items, loadError = false }: WatchlistClientProps) {
  const [listItems, setListItems] = useState<WatchlistRow[]>(items);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('custom');
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all');
  // Arrows and bins only show while editing, so the cards stay clean the rest of the time.
  const [editing, setEditing] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  /** Tonight's film, and the order the other candles go out in. */
  const [tonight, setTonight] = useState<{ id: string; out: Record<string, number> } | null>(null);
  const gridRef = useRef<HTMLUListElement>(null);
  // Phones: flick a poster sideways to take it off the list (with Undo).
  const removeRef = useRef<(ids: Set<string>) => void>(() => {});
  const router = useRouter();
  // Phones: swipe a poster left to take it off the list (with Undo), right to watch it.
  useSwipeAway(gridRef, !editing && !tonight, (id, side) => {
    if (side === 'left') { removeRef.current(new Set([id])); return; }
    const item = listItems.find(i => i.id === id);
    if (item) router.push(`/stream/tmdb/${item.tmdb_id}?type=${item.media_type}&from=/watchlist`);
  });
  // Edit list: drag to reorder, select to remove several at once.
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const undoable = useUndoable();
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const drag = useRef<{ id: string; pointer: number } | null>(null);
  const latest = useRef(listItems);
  useEffect(() => { latest.current = listItems; }, [listItems]);

  // After hydration: apply the saved custom order (localStorage is client-only)
  // and capture "now" for the relative "Added …" labels. Doing this during
  // render would make the server and client HTML disagree.
  useEffect(() => {
    const saved = loadSavedOrder();
    /* eslint-disable react-hooks/set-state-in-effect -- one-time sync from browser-only state */
    if (saved) setListItems(prev => applySavedOrder(prev, saved));
    setNow(Date.now());
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  function saveOrder(updated: WatchlistRow[]) {
    try {
      localStorage.setItem(ORDER_KEY, JSON.stringify(updated.map(i => i.id)));
    } catch { /* storage unavailable */ }
  }

  function moveItem(index: number, direction: 'up' | 'down') {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || targetIndex < 0 || targetIndex >= listItems.length) return;
    const updated = [...listItems];
    [updated[index], updated[targetIndex]] = [updated[targetIndex], updated[index]];
    setListItems(updated);
    saveOrder(updated);
  }

  /** Put `id` where `overId` is, sliding the others along. */
  function moveTo(id: string, overId: string) {
    setListItems(prev => {
      const from = prev.findIndex(i => i.id === id);
      const to = prev.findIndex(i => i.id === overId);
      if (from < 0 || to < 0 || from === to) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  // The drag is followed on the window: reordering moves the card's DOM node, which would
  // drop a pointer capture held by its handle.
  const stopListening = useRef<(() => void) | null>(null);
  useEffect(() => () => stopListening.current?.(), []);
  function startDrag(e: React.PointerEvent<HTMLButtonElement>, id: string) {
    if (e.button !== 0) return;
    e.preventDefault();
    stopListening.current?.();
    drag.current = { id, pointer: e.pointerId };
    setDraggingId(id);
    const up = (ev: PointerEvent) => { if (ev.pointerId === e.pointerId) endDrag(); };
    window.addEventListener('pointermove', dragMove);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    stopListening.current = () => {
      window.removeEventListener('pointermove', dragMove);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      stopListening.current = null;
    };
  }
  function dragMove(e: PointerEvent) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointer) return;
    // Near the top or bottom edge, the page scrolls along.
    if (e.clientY < 110) window.scrollBy(0, -14);
    else if (e.clientY > window.innerHeight - 150) window.scrollBy(0, 14);
    // Which card's place the pointer is over: from where the cards have settled, not where they
    // are mid-glide, so two cards never keep swapping back and forth.
    const x = e.clientX + window.scrollX, y = e.clientY + window.scrollY;
    let over: string | null = null;
    placed.current.forEach((r, id) => { if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) over = id; });
    if (over && over !== d.id) moveTo(d.id, over);
  }
  function endDrag() {
    stopListening.current?.();
    if (!drag.current) return;
    drag.current = null;
    setDraggingId(null);
    saveOrder(latest.current);
  }

  // Cards glide to their new places when the order changes (FLIP).
  const placed = useRef(new Map<string, { x: number; y: number; w: number; h: number }>());
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    grid.querySelectorAll<HTMLElement>('[data-item]').forEach(el => {
      const id = el.dataset.item!;
      // A glide still running is stopped, keeping how far off its place it was showing.
      const seen = el.getBoundingClientRect();
      el.getAnimations().forEach(a => a.cancel());
      const box = el.getBoundingClientRect();
      const now = { x: box.left + window.scrollX, y: box.top + window.scrollY, w: box.width, h: box.height };
      const was = placed.current.get(id);
      placed.current.set(id, now);
      if (!editing || calm || !was) return;
      // From where it was showing (its old place, plus any glide offset) to its new place.
      const dx = was.x + (seen.left - box.left) - now.x, dy = was.y + (seen.top - box.top) - now.y;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
    });
  }, [listItems, editing]);

  function toggleSelected(id: string) {
    setSelected(prev => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  /** Off the list at once, with Undo; the server hears about it five seconds later. */
  function removeSelected() { removeItems(selected); }

  function removeItems(which: Set<string>) {
    const before = listItems;
    const doomed = before.filter(i => which.has(i.id));
    if (!doomed.length) return;
    const ids = new Set(doomed.map(i => i.id));
    setListItems(prev => prev.filter(i => !ids.has(i.id)));
    setSelected(new Set());
    // Back in their old places, keeping anything that changed meanwhile.
    const putBack = (back: Set<string>) => setListItems(prev => {
      const now = new Map(prev.map(i => [i.id, i]));
      const restored = before.filter(i => now.has(i.id) || back.has(i.id)).map(i => now.get(i.id) ?? i);
      return [...restored, ...prev.filter(i => !restored.some(r => r.id === i.id))];
    });
    undoable.remove(
      doomed.length === 1 ? `Removed “${doomed[0].title}”` : `Removed ${doomed.length} titles`,
      async () => {
        const results = await Promise.allSettled(doomed.map(async i => {
          const res = await fetch(`/api/watchlist?tmdb_id=${i.tmdb_id}&media_type=${encodeURIComponent(i.media_type)}`, { method: 'DELETE', keepalive: true });
          if (!res.ok) throw new Error(String(res.status));
          return i.id;
        }));
        invalidateWatchlistCache();
        const failed = new Set(doomed.filter((_, n) => results[n].status === 'rejected').map(i => i.id));
        if (!failed.size) return;
        putBack(failed);
        setToast({ message: `Couldn’t remove ${failed.size} title${failed.size === 1 ? '' : 's'}. Try again.`, type: 'error' });
      },
      () => putBack(ids),
    );
  }

  useEffect(() => { removeRef.current = removeItems; });

  const filtered = useMemo(() => {
    const q = prepare(search.trim());
    const searching = q.words.length > 0;
    const matchTier = new Map<string, number>();
    let result = listItems.filter(i => {
      if (mediaFilter !== 'all' && i.media_type !== mediaFilter) return false;
      if (!searching) return true;
      const s = score(q, [{ text: i.title }]);
      if (s) matchTier.set(i.id, tier(s));
      return s > 0;
    });

    switch (sort) {
      case 'recent': result = [...result].sort((a, b) => new Date(b.added_at).getTime() - new Date(a.added_at).getTime()); break;
      case 'year':   result = [...result].sort((a, b) => (b.year ?? 0) - (a.year ?? 0)); break;
      case 'title':  result = [...result].sort((a, b) => a.title.localeCompare(b.title)); break;
      case 'type':   result = [...result].sort((a, b) => a.media_type.localeCompare(b.media_type)); break;
      default: break;
    }
    // Searching: the title you typed comes first; similar matches keep the chosen order.
    if (searching) result = [...result].sort((a, b) => (matchTier.get(b.id) ?? 0) - (matchTier.get(a.id) ?? 0));
    return result;
  }, [listItems, search, sort, mediaFilter]);

  const count = listItems.length;
  const chosen = tonight ? filtered.find(i => i.id === tonight.id) ?? null : null;

  function pickForTonight() {
    const pool = filtered.filter(i => i.id !== tonight?.id);
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const others = filtered.filter(i => i.id !== pick.id).map(i => ({ id: i.id, at: Math.random() })).sort((a, b) => a.at - b.at);
    setTonight({ id: pick.id, out: Object.fromEntries(others.map((o, n) => [o.id, n])) });
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    gridRef.current?.querySelector(`[data-item="${pick.id}"]`)?.scrollIntoView({ block: 'center', behavior: calm ? 'instant' : 'smooth' });
  }

  const canReorder = sort === 'custom' && !search.trim() && mediaFilter === 'all';

  const header = (
    <PageHeader
      title="Watch"
      accent="later"
      subtitle={count > 0 ? `${count} title${count === 1 ? '' : 's'} saved. The shorter the candle, the longer it’s waited.` : undefined}
      actions={count > 0 ? (
        <>
          {filtered.length > 1 && !editing && (
            <button type="button" className="btn-secondary" onClick={pickForTonight}><Flame size={16} aria-hidden="true" />{chosen ? 'Pick again' : 'Pick for tonight'}</button>
          )}
          <button
            type="button"
            className={`btn-secondary${editing ? ' is-active' : ''}`}
            aria-pressed={editing}
            onClick={() => { setEditing(e => !e); setTonight(null); setSelected(new Set()); }}
          >
            {editing ? <><Check size={16} aria-hidden="true" />Done</> : <><Pencil size={16} aria-hidden="true" />Edit list</>}
          </button>
        </>
      ) : undefined}
    />
  );

  if (loadError && count === 0) {
    return (
      <>
        {header}
        <div className="empty-state" role="alert">
          <p className="empty-state-title">Could not load your list</p>
          <p className="empty-state-body">Something went wrong on our side. Reload the page to try again.</p>
        </div>
      </>
    );
  }

  if (count === 0) {
    return (
      <>
        {header}
        <div className="empty-state">
          <Gravestone size={40} aria-hidden="true" />
          <p className="empty-state-title">Nothing buried here yet</p>
          <p className="empty-state-body">
            Tap the gravestone on any film or show and it&rsquo;ll wait here until you get to it.
          </p>
          <Link href="/stream" className="btn-primary">Open Stream</Link>
        </div>
      </>
    );
  }

  return (
    <>
      {header}

      <div className="list-toolbar">
        <div className="list-toolbar-search">
          <label htmlFor="watchlist-search" className="sr-only">Search saved titles</label>
          <Search size={16} className="list-toolbar-search-icon" aria-hidden="true" />
          <input
            id="watchlist-search"
            type="search"
            className="field-input"
            placeholder="Search saved titles…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className="list-toolbar-chips" role="group" aria-label="Filter by type">
          {MEDIA_FILTERS.map(f => (
            <button
              key={f.value}
              type="button"
              className="chip"
              aria-pressed={mediaFilter === f.value}
              onClick={() => setMediaFilter(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="list-toolbar-sort">
          <label htmlFor="watchlist-sort" className="sr-only">Sort</label>
          <select
            id="watchlist-sort"
            className="field-input field-select"
            value={sort}
            onChange={e => setSort(e.target.value as SortKey)}
          >
            {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <p className="empty-state-title">No matches</p>
          <p className="empty-state-body">Nothing in your list matches that search or filter.</p>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => { setSearch(''); setMediaFilter('all'); }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <ul className={`watchlist-grid${chosen ? ' is-dark' : ''}${editing ? ' is-editing' : ''}${draggingId ? ' is-sorting' : ''}`} ref={gridRef}>
          {filtered.map(item => {
            const index = listItems.findIndex(i => i.id === item.id);
            const href = `/stream/tmdb/${item.tmdb_id}?type=${item.media_type}&from=/watchlist`;
            const picked = selected.has(item.id);
            const poster = (
              <>
                  <div className="watchlist-card-poster" style={tinyPosterStyle(item.poster_url)}>
                    {item.poster_url ? (
                      <Image
                        src={gridPosterUrl(item.poster_url)!}
                        alt=""
                        fill
                        sizes="(max-width: 640px) 45vw, 160px"
                        className="watchlist-card-img"
                      />
                    ) : (
                      <div className="watchlist-card-fallback"><Film size={32} aria-hidden="true" /></div>
                    )}
                    <span className="watchlist-card-type">{item.media_type === 'tv' ? 'TV' : 'Film'}</span>
                    <PosterProgress ids={[item.tmdb_id]} />
                    {editing && <span className="watchlist-check" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>}
                  </div>
                  {now !== null && <Candle days={Math.max(0, (now - new Date(item.added_at).getTime()) / 86400000)} />}
              </>
            );
            return (
              <li
                key={item.id}
                data-item={item.id}
                className={`watchlist-card${chosen?.id === item.id ? ' is-tonight' : ''}${picked ? ' is-picked' : ''}${draggingId === item.id ? ' is-dragging' : ''}`}
                style={chosen ? { '--out': `${Math.min(tonight!.out[item.id] ?? 0, 20) * 55}ms` } as React.CSSProperties : undefined}
              >
                {editing ? (
                  <button
                    type="button"
                    className="watchlist-card-poster-link watchlist-select"
                    aria-pressed={picked}
                    aria-label={`Select ${item.title}`}
                    onClick={() => toggleSelected(item.id)}
                  >
                    {poster}
                  </button>
                ) : (
                  <Link href={href} className="watchlist-card-poster-link" aria-label={item.title}>
                    {poster}
                  </Link>
                )}

                <div className="watchlist-card-body">
                  <div className="watchlist-card-info">
                    <Link href={href} className="watchlist-card-title" tabIndex={-1}>
                      {item.title}
                    </Link>
                    <div className="watchlist-card-meta">
                      {item.year && <span>{item.year}</span>}
                      {now !== null && <span>Added {timeAgo(item.added_at, now)}</span>}
                    </div>
                  </div>

                  {editing && canReorder && (
                    <button
                      type="button"
                      className="icon-btn watchlist-drag"
                      aria-label={`Move ${item.title}, position ${index + 1} of ${listItems.length}. Drag, or use the arrow keys.`}
                      onPointerDown={e => startDrag(e, item.id)}
                      onKeyDown={e => {
                        const dir = e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? 'up' : e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 'down' : null;
                        if (!dir) return;
                        e.preventDefault();
                        const handle = e.currentTarget;
                        moveItem(index, dir);
                        requestAnimationFrame(() => { if (document.activeElement !== handle) handle.focus(); });
                      }}
                    >
                      <GripVertical size={18} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing && filtered.length > 0 && (
        <div className="edit-bar" role="region" aria-label="Edit list">
          <p className="edit-bar-note" aria-live="polite">
            {selected.size > 0
              ? <><strong>{selected.size}</strong> selected</>
              : canReorder ? 'Drag a handle to reorder, or tap posters to select.' : 'Tap posters to select. Sort by My order to rearrange.'}
          </p>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setSelected(selected.size === filtered.length ? new Set() : new Set(filtered.map(i => i.id)))}
          >
            {selected.size === filtered.length ? 'Select none' : 'Select all'}
          </button>
          <button type="button" className="btn-danger" disabled={selected.size === 0} onClick={removeSelected}>
            <Trash2 size={16} aria-hidden="true" />Remove
          </button>
        </div>
      )}

      {undoable.toastEl}
      {toast && <Toast message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />}

      {chosen && (
        <div className="tonight-bar" role="status">
          <p><span>Tonight</span> {chosen.title}</p>
          <Link href={`/stream/tmdb/${chosen.tmdb_id}?type=${chosen.media_type}&from=/watchlist`} className="btn-primary">
            <Play size={15} fill="currentColor" aria-hidden="true" /> Open
          </Link>
          <button type="button" className="btn-secondary" onClick={() => setTonight(null)}>Relight</button>
        </div>
      )}
    </>
  );
}
