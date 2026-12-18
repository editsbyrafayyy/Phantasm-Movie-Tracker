'use client';

import { startTransition, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Copy, LayoutGrid, LibraryBig, ListChecks } from 'lucide-react';
import MovieCard from './MovieCard';
import VaultShelf from './VaultShelf';
import { parseVaultQuery, vaultQuery, withDividers, type VaultView } from './vaultQuery';
import { VIEW_COOKIE } from './viewCookie';
import VaultFilters, { applyVaultFilters, DEFAULT_FILTERS, type VaultFilterState } from './VaultFilters';
import SubgenreDistributionBar from './SubgenreDistributionBar';
import Toast from '@/components/ui/Toast';
import { DialInspectorProvider } from '@/components/dial/DialInspector';
import { returnPlace, savePlace, vaultHref } from '@/lib/vaultReturn';
import type { VaultGridEntry } from '@/lib/types';

interface MovieGridProps {
  entries:   VaultGridEntry[];
  /** The view this browser used last. */
  savedView: VaultView;
}

// ── Progressive rendering ─────────────────────────────────────────────────────
// The first batch is server-rendered; later batches mount as the sentinel nears the viewport,
// so 276 films never hydrate, decode and lay out at once.
const BATCH = 60;
/** Spines are small: a screen of shelves holds more. */
const SHELF_BATCH = 120;
/** Cards in the first row get eager, high-priority posters. */
const PRIORITY_COUNT = 5;

/** Runs after paint-blocking work on the client, and is skipped on the server without a warning. */
const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const noSubscribe = () => () => {};

const VIEWS = [
  { id: 'wall', label: 'Wall', Icon: LayoutGrid },
  { id: 'shelf', label: 'Shelf', Icon: LibraryBig },
] as const;

export default function MovieGrid({ entries, savedView }: MovieGridProps) {
  const searchParams = useSearchParams();
  const urlQuery = searchParams.toString();
  const urlView = (q: string): VaultView | null => (new URLSearchParams(q).get('view') === 'shelf' ? 'shelf' : null);

  const [filters, setFilters] = useState<VaultFilterState>(() => parseVaultQuery(searchParams));
  const [view, setView] = useState<VaultView>(() => urlView(urlQuery) ?? savedView);
  const query = vaultQuery(filters, view);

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
    const id = requestAnimationFrame(go);   // after the router's own scroll handling
    return () => cancelAnimationFrame(id);
  }, [place]);

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'loading' } | null>(null);

  const deferredFilters = useDeferredValue(filters);
  const filtered = useMemo(() => applyVaultFilters(entries, deferredFilters), [entries, deferredFilters]);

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
  const batch = view === 'shelf' ? SHELF_BATCH : BATCH;
  const [loaded, setLimit] = useState(() => place?.limit ?? BATCH);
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

  // Double-size Peak and faded Garbage only mean something next to other verdicts.
  const wall = view === 'wall' && !deferredFilters.verdict;
  const items = useMemo(() => {
    const all = withDividers(filtered, deferredFilters.sort, wall);
    if (filtered.length <= limit) return all;
    let films = 0;
    const end = all.findIndex(i => 'entry' in i && ++films > limit);
    return all.slice(0, end);
  }, [filtered, deferredFilters.sort, wall, limit]);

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
      <div className={`vault-filter-bar${stuck ? ' is-stuck' : ''}`}>
        <VaultFilters
          filters={filters}
          onChange={patchFilters}
          onClearAll={clearAll}
          resultCount={filtered.length}
          totalCount={entries.length}
          actions={toolbarActions}
        />
      </div>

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
            <p className="empty-state-body">Nothing fits that. Try loosening the filters a bit.</p>
            <button type="button" className="btn-secondary" onClick={clearAll}>Clear filters</button>
          </div>
        )
      ) : (
        <DialInspectorProvider>
          {/* Note where we are as a film is opened, so Back can return here. */}
          <div
            onClickCapture={e => {
              if (!(e.target as Element).closest('a[href^="/vault/"]')) return;
              if (query !== written) writeUrl(query);
              savePlace({ query, limit, y: window.scrollY });
            }}
          >
            {view === 'shelf' ? <VaultShelf items={items} count={filtered.length} /> : (
              <ul
                className={`movie-grid vault-movie-grid${wall ? ' is-wall' : ''}${selectMode ? ' is-selecting' : ''}`}
                aria-label={`${filtered.length} films`}
              >
                {items.map((item, idx) => ('divider' in item
                  ? (
                    <li key={item.divider.key} className="wall-divider">
                      <span className="wall-divider-label">{item.divider.label}</span>
                      <span className="wall-divider-sub">
                        {item.divider.sub && <>{item.divider.sub}<br /></>}
                        {item.divider.count} film{item.divider.count === 1 ? '' : 's'}
                      </span>
                    </li>
                  )
                  : (
                    <MovieCard
                      key={item.entry.id}
                      entry={item.entry}
                      index={idx}
                      priority={idx <= PRIORITY_COUNT}
                      selectMode={selectMode}
                      selected={selectMode && selectedIds.includes(item.entry.id)}
                      onToggleSelect={toggleSelect}
                      onSubgenreClick={filterBySubgenre}
                    />
                  )
                ))}
              </ul>
            )}
          </div>
          {hasMore && <div ref={sentinelRef} className="vault-grid-sentinel" aria-hidden="true" />}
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
