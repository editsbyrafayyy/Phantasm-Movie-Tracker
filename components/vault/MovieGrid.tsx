'use client';

import { startTransition, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Copy, LayoutGrid, ListChecks, Plus, Rows3, Search } from 'lucide-react';
import MovieCard from './MovieCard';
import VaultShelf from './VaultShelf';
import StripLight from './StripLight';
import VaultJumps, { groupId, type JumpTarget } from './VaultJumps';
import { groupFilms, parseVaultQuery, vaultQuery, type VaultView } from './vaultQuery';
import { VIEW_COOKIE } from './viewCookie';
import VaultFilters, { applyVaultFilters, DEFAULT_FILTERS, type VaultFilterState } from './VaultFilters';
import { useGridPinch } from './useGridPinch';
import SubgenreDistributionBar from './SubgenreDistributionBar';
import Toast from '@/components/ui/Toast';
import { DialInspectorProvider } from '@/components/dial/DialInspector';
import { returnPlace, savePlace, saveSequence, vaultHref } from '@/lib/vaultReturn';
import { inFlight, land } from '@/lib/flight';
import { setHint } from '@/lib/visitorHints';
import { freshCutoff, noteLook } from '@/lib/lastLooked';
import type { VaultGridEntry } from '@/lib/types';

interface MovieGridProps {
  entries:   VaultGridEntry[];
  /** The view this browser used last. */
  savedView: VaultView;
  /** Whose vault this is, kept in the address for friends who can see two. */
  of?:       string;
  /** The owner's vault, seen by someone else: films added since their last look are marked. */
  visitor?:  boolean;
}

// ── Progressive rendering ─────────────────────────────────────────────────────
// The first batch is server-rendered; later batches mount as the sentinel nears the viewport,
// so 276 films never hydrate, decode and lay out at once.
const BATCH = 60;
/** Tapes are small: a screen of them holds more. */
const SHELF_BATCH = 120;
/** Phones, after the first page load: 20 cards (about four screens), so a page change has less to draw. */
const PHONE_BATCH = 20;
/** Cards in the first row get eager, high-priority posters. */
const PRIORITY_COUNT = 5;

/** Runs after paint-blocking work on the client, and is skipped on the server without a warning. */
const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const noSubscribe = () => () => {};

const VIEWS = [
  { id: 'wall', label: 'Posters', Icon: LayoutGrid },
  { id: 'shelf', label: 'Tapes', Icon: Rows3 },
] as const;

export default function MovieGrid({ entries, savedView, of, visitor = false }: MovieGridProps) {
  const searchParams = useSearchParams();
  const urlQuery = searchParams.toString();
  const urlView = (q: string): VaultView | null => (new URLSearchParams(q).get('view') === 'shelf' ? 'shelf' : null);

  const [filters, setFilters] = useState<VaultFilterState>(() => parseVaultQuery(searchParams));
  const [view, setView] = useState<VaultView>(() => urlView(urlQuery) ?? savedView);
  const query = vaultQuery(filters, view, of);

  // The state leads and the URL follows. When the URL changes and we didn't write it (a link, the
  // navbar), the state follows instead.
  const [written, setWritten] = useState(urlQuery);
  const [seenUrl, setSeenUrl] = useState(urlQuery);
  if (seenUrl !== urlQuery) {
    setSeenUrl(urlQuery);
    if (urlQuery !== written) {
      setFilters(parseVaultQuery(searchParams));
      setView(v => urlView(urlQuery) ?? v);
      setWritten(urlQuery);
    }
  }
  const writeUrl = useCallback((q: string) => {
    setWritten(q);
    window.history.replaceState(null, '', vaultHref(q));
  }, []);
  useEffect(() => {
    if (query === written) return;
    const id = setTimeout(() => writeUrl(query), 250);
    return () => clearTimeout(id);
  }, [query, written, writeUrl]);

  const changeView = useCallback((next: VaultView) => {
    document.cookie = `${VIEW_COOKIE}=${next}; path=/vault; max-age=31536000; samesite=lax`;
    setHint('shelf', next === 'shelf');
    setView(next);
  }, []);

  // Coming back from a film: load as much of the list as before, then return to the same spot.
  // Not on a full page load, where the first render has to match the server's.
  const hydrating = useSyncExternalStore(noSubscribe, () => false, () => true);
  const [place] = useState(() => (hydrating ? null : returnPlace(query)));
  useBrowserLayoutEffect(() => {
    if (!place) return;
    const go = () => window.scrollTo({ top: place.y, behavior: 'instant' });
    go();
    // The film you were on settles back into its card.
    const back = inFlight();
    if (back) land(document.querySelector<HTMLElement>(`a.movie-card[href^="/vault/${back.id}"] .movie-card-poster`), back.id);
    const id = requestAnimationFrame(go);   // after the router's own scroll handling
    return () => cancelAnimationFrame(id);
  }, [place]);

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  // Phones: pinch the grid for 2, 3 or 4 posters to a row.
  const gridArea = useRef<HTMLDivElement>(null);
  const pinch = useGridPinch(gridArea);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'loading' } | null>(null);

  const deferredFilters = useDeferredValue(filters);
  const searched = deferredFilters.search.trim();
  const filtered = useMemo(() => applyVaultFilters(entries, deferredFilters), [entries, deferredFilters]);

  // Someone else's look at the owner's vault: what's been added since they last came by.
  const cutoff = useSyncExternalStore(noSubscribe, () => (visitor ? freshCutoff() : null), () => null);
  useEffect(() => { if (visitor) noteLook(); }, [visitor]);
  const fresh = useMemo(
    () => (cutoff === null ? null : new Set(entries.filter(e => Date.parse(e.created_at) > cutoff).map(e => e.id))),
    [entries, cutoff],
  );

  const patchFilters = useCallback((patch: Partial<VaultFilterState>) => {
    setFilters(f => ({ ...f, ...patch }));
  }, []);
  const clearAll = useCallback(() => {
    setFilters(f => ({ ...DEFAULT_FILTERS, sort: f.sort }));
  }, []);
  const filterBySubgenre = useCallback((genre: string) => {
    setFilters(f => ({ ...f, genre: f.genre === genre ? null : genre }));
  }, []);

  // Incremental rendering: grow `limit` while the sentinel below the grid is near the viewport.
  // The observer is recreated after each batch so a still-visible sentinel fires again.
  const [small] = useState(() => !hydrating && window.matchMedia('(max-width: 640px)').matches);
  const batch = view === 'shelf' ? SHELF_BATCH : small ? PHONE_BATCH : BATCH;
  const [loaded, setLimit] = useState(() => place?.limit ?? batch);
  const limit = Math.max(loaded, batch);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const hasMore = filtered.length > limit;
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) startTransition(() => setLimit(limit + batch));
      },
      { rootMargin: '0px 0px 1200px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, limit, batch]);

  const { sort, verdict } = deferredFilters;
  const groups = useMemo(() => groupFilms(filtered, sort, limit), [filtered, sort, limit]);
  const firstIndex = groups.map((_, g) => groups.slice(0, g).reduce((n, x) => n + x.films.length, 0));

  // Every heading, drawn or not yet, for the jump strip.
  const targets = useMemo<JumpTarget[]>(() => groupFilms(filtered, sort, Infinity).reduce<JumpTarget[]>((list, g) => {
    const prev = list[list.length - 1];
    list.push({ key: g.key, label: g.label, count: g.count, start: prev ? prev.start + prev.count : 0, verdict: sort === 'verdict' ? g.films[0]?.recommend : null });
    return list;
  }, []), [filtered, sort]);
  const jumps = targets.length > 1 && !!targets[0].label;

  // Sticky toolbar: only show the glass band once it is actually stuck under the navbar.
  const stickRef = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = stickRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 64),
      { rootMargin: '-57px 0px 0px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]));
  }, []);

  function toggleSelectMode() {
    setSelectMode(on => !on);
    setSelectedIds([]);
  }

  async function handleBatchCopy() {
    if (!selectedIds.length) return;
    const text = entries
      .filter(e => selectedIds.includes(e.id))
      .map(e => `${e.movie.title}${e.movie.year ? ` (${e.movie.year})` : ''} — ${e.total !== null && e.total > 0 ? `${e.total}/10` : 'not rated yet'}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setToast({ message: `Copied ${selectedIds.length} summar${selectedIds.length === 1 ? 'y' : 'ies'}`, type: 'success' });
    } catch {
      setToast({ message: 'Could not copy to clipboard', type: 'error' });
    }
  }

  const toolbarActions = (
    <div className="vault-view-toggles">
      <div className="vault-view-switch" role="group" aria-label="View">
        {VIEWS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={`icon-btn vault-tool-btn${view === id ? ' is-active' : ''}`}
            onClick={() => { if (id === 'shelf' && selectMode) toggleSelectMode(); changeView(id); }}
            aria-pressed={view === id}
            aria-label={label}
            data-tip={label}
          >
            <Icon size={16} aria-hidden="true" />
          </button>
        ))}
      </div>
      {view === 'wall' && (
      <button
        type="button"
        className={`icon-btn vault-tool-btn${selectMode ? ' is-active' : ''}`}
        onClick={toggleSelectMode}
        aria-pressed={selectMode}
        aria-label="Select films"
        data-tip={selectMode ? 'Exit select mode' : 'Select films'}
        data-tip-align="end"
      >
        <ListChecks size={16} aria-hidden="true" />
      </button>
      )}
    </div>
  );

  return (
    <div className="vault-content">
      <SubgenreDistributionBar entries={entries} activeGenre={filters.genre} onSelectGenre={filterBySubgenre} />

      <div ref={stickRef} className="vault-stick-sentinel" aria-hidden="true" />
      <div className={`vault-filter-bar${stuck ? ' is-stuck' : ''}${jumps ? ' has-jumps' : ''}`}>
        <VaultFilters
          filters={filters}
          onChange={patchFilters}
          onClearAll={clearAll}
          resultCount={filtered.length}
          totalCount={entries.length}
          actions={toolbarActions}
        />
      </div>
      {jumps && <VaultJumps targets={targets} loaded={limit} onNeed={n => setLimit(l => Math.max(l, n))} />}

      {!!fresh?.size && (
        <p className="vault-fresh">
          <span className="vault-fresh-dot" aria-hidden="true" />
          <span><strong>{fresh.size} new</strong> since you last looked</span>
          {sort !== 'recent' && (
            <button type="button" className="vault-fresh-btn" onClick={() => patchFilters({ sort: 'recent' })}>Show newest first</button>
          )}
        </p>
      )}

      {filtered.length === 0 ? (
        entries.length === 0 ? (
          <div className="empty-state">
            <p className="empty-state-title">Your vault is empty</p>
            <p className="empty-state-body">Rate your first film and it&rsquo;ll show up here.</p>
            <Link href="/add" className="btn-primary">Log a film</Link>
          </div>
        ) : (
          <div className="empty-state">
            <p className="empty-state-title">Nothing lurking here</p>
            {searched ? (
              <>
                <p className="empty-state-body">No film in {visitor ? 'this' : 'your'} vault matches “{searched}”.</p>
                {/* Not logged yet, or not in this vault: straight to logging it, or finding it to watch. */}
                <div className="empty-state-actions">
                  {!visitor && (
                    <Link href={`/add?title=${encodeURIComponent(searched)}`} className="btn-primary">
                      <Plus size={16} aria-hidden="true" />Log<span className="empty-state-q">“{searched}”</span>
                    </Link>
                  )}
                  <Link href={`/stream?q=${encodeURIComponent(searched)}`} className="btn-secondary">
                    <Search size={16} aria-hidden="true" />Find it on Stream
                  </Link>
                  <button type="button" className="btn-ghost" onClick={clearAll}>Clear filters</button>
                </div>
              </>
            ) : (
              <>
                <p className="empty-state-body">Nothing fits that. Try loosening the filters a bit.</p>
                <button type="button" className="btn-secondary" onClick={clearAll}>Clear filters</button>
              </>
            )}
          </div>
        )
      ) : (
        <DialInspectorProvider>
          {/* Note where we are as a film is opened, so Back can return here. */}
          <div
            ref={gridArea}
            className="vault-grid-area"
            data-cols={pinch.cols ?? undefined}
            onClickCapture={e => {
              if (!(e.target as Element).closest('a[href^="/vault/"]')) return;
              if (query !== written) writeUrl(query);
              savePlace({ query, limit, y: window.scrollY });
              saveSequence({ query, films: filtered.map(f => ({ id: f.id, title: f.movie?.title ?? '' })) });
            }}
          >
            {groups.map((g, gi) => (
              <section
                key={g.key}
                id={g.label ? groupId(g.key) : undefined}
                className={`vault-group${sort === 'verdict' && g.films[0]?.recommend ? ` is-${g.films[0].recommend.toLowerCase()}` : ''}`}
                aria-label={g.label || 'Films'}
              >
                {g.label && <StripLight dying={sort === 'verdict' && g.films[0]?.recommend === 'Garbage'} />}
                {g.label && (
                  <h2 className="vault-group-head">
                    <span className="vault-group-label">{g.label}</span>
                    {g.sub && <span className="vault-group-sub">{g.sub}</span>}
                    <span className="vault-group-count">{g.count} film{g.count === 1 ? '' : 's'}</span>
                  </h2>
                )}
                {view === 'shelf' ? <VaultShelf films={g.films} /> : (
                  <ul className={`movie-grid vault-movie-grid${sort === 'verdict' && g.label === 'Peak' ? ' is-big' : ''}${verdict ? '' : ' is-mixed'}${selectMode ? ' is-selecting' : ''}`}>
                    {g.films.map((entry, i) => (
                      <MovieCard
                        key={entry.id}
                        entry={entry}
                        index={firstIndex[gi] + i}
                        priority={firstIndex[gi] + i < PRIORITY_COUNT}
                        selectMode={selectMode}
                        selected={selectMode && selectedIds.includes(entry.id)}
                        onToggleSelect={toggleSelect}
                        onSubgenreClick={filterBySubgenre}
                        fresh={fresh?.has(entry.id)}
                        canSave={!!visitor}
                      />
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
          {hasMore && <div ref={sentinelRef} className="vault-grid-sentinel" aria-hidden="true" />}
          {pinch.hint && <p className="grid-cols-hint" role="status">{pinch.hint} to a row</p>}
        </DialInspectorProvider>
      )}

      {selectMode && (
        <div className="vault-bulk-bar" role="region" aria-label="Bulk actions">
          <span className="vault-bulk-count" aria-live="polite">
            {selectedIds.length > 0 ? `${selectedIds.length} selected` : 'Select films to copy'}
          </span>
          {selectedIds.length > 0 && (
            <button type="button" className="vault-bulk-text-btn" onClick={() => setSelectedIds([])}>
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={handleBatchCopy}
            className="btn-primary vault-bulk-copy"
            disabled={selectedIds.length === 0}
          >
            <Copy size={16} aria-hidden="true" />
            Copy<span className="vault-bulk-copy-more"> summaries</span>
          </button>
          <button type="button" className="vault-bulk-text-btn" onClick={toggleSelectMode}>
            Done
          </button>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />}
    </div>
  );
}
