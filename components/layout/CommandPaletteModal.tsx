'use client';

import { Fragment, useState, useEffect, useMemo, useRef, useId } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Film, User, Plus, Skull, Gauge, History, Clock } from 'lucide-react';
import { HauntedHouse, Coffin, WatchingEye, Gravestone, Planchette, type IconComponent } from '@/components/ui/HorrorIcons';
import Modal from '@/components/ui/Modal';
import { useAuth } from '@/components/layout/AuthProvider';
import type { Entry } from '@/lib/types';

interface CommandPaletteModalProps {
  onClose:   () => void;
  onShuffle: () => void;
}

interface PaletteItem {
  key:      string;
  label:    string;
  meta?:    string;
  icon:     IconComponent;
  run:      () => void;
  /** The heading it sits under. */
  group:    'Recent searches' | 'Recently opened' | 'Films' | 'Go to';
}

// Owner vault is fetched once, the first time the palette opens, then reused.
let vaultCache: Entry[] | null = null;

// ── Memory: what you searched for, and the film pages you opened (kept by MovieDetailV3) ──
const SEARCHES_KEY = 'palette_recent_searches';
const OPENED_KEY = 'vault_recently_viewed';
type Opened = { id: string; title: string; year: number | null; total: number | null };

function readList<T>(key: string): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}
function rememberSearch(q: string) {
  if (q.length < 2) return;
  try {
    const list = readList<string>(SEARCHES_KEY).filter(s => s.toLowerCase() !== q.toLowerCase());
    localStorage.setItem(SEARCHES_KEY, JSON.stringify([q, ...list].slice(0, 5)));
  } catch { /* storage blocked */ }
}

export default function CommandPaletteModal({ onClose, onShuffle }: CommandPaletteModalProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [entries, setEntries] = useState<Entry[]>(() => vaultCache ?? []);
  const [activeIndex, setActiveIndex] = useState(0);
  const [searches, setSearches] = useState<string[]>(() => (typeof window === 'undefined' ? [] : readList<string>(SEARCHES_KEY)));
  const [opened] = useState<Opened[]>(() => (typeof window === 'undefined' ? [] : readList<Opened>(OPENED_KEY).slice(0, 4)));
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const inputId = useId();

  useEffect(() => {
    if (vaultCache) return;
    const ctrl = new AbortController();
    fetch('/api/owner-vault', { signal: ctrl.signal })
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (Array.isArray(data)) {
          vaultCache = data as Entry[];
          setEntries(vaultCache);
        }
      })
      .catch(() => { /* aborted or offline — palette still works for navigation */ });
    return () => ctrl.abort();
  }, []);

  const items = useMemo<PaletteItem[]>(() => {
    const raw = query.trim();
    // Going somewhere from a search remembers the search.
    const go = (href: string) => () => { rememberSearch(raw); onClose(); router.push(href); };
    const q = raw.toLowerCase();

    // Nothing typed yet: what you looked for and opened lately.
    const recentSearches: PaletteItem[] = q ? [] : searches.map(sq => ({
      key: `search-${sq}`, label: sq, icon: History, group: 'Recent searches' as const,
      run: () => { setQuery(sq); setActiveIndex(0); inputRef.current?.focus(); },
    }));
    const recentFilms: PaletteItem[] = q ? [] : opened.map(f => ({
      key:   `opened-${f.id}`,
      label: f.title,
      meta:  [f.year, f.total ? `${f.total}/10` : null].filter(Boolean).join(' · '),
      icon:  Clock,
      group: 'Recently opened' as const,
      run:   go(`/vault/${f.id}`),
    }));

    const films: PaletteItem[] = q
      ? entries
          .filter(e => e.movie?.title?.toLowerCase().includes(q))
          .slice(0, 6)
          .map(e => ({
            key:   `film-${e.id}`,
            label: e.movie.title,
            meta:  [e.movie.year, e.total ? `${e.total}/10` : null].filter(Boolean).join(' · '),
            icon:  Film,
            group: 'Films' as const,
            run:   go(`/vault/${e.id}`),
          }))
      : [];

    const nav: PaletteItem[] = ([
      { key: 'home',      label: 'Home',              icon: HauntedHouse, run: go('/') },
      { key: 'vault',     label: user ? 'My Vault' : 'Vault', icon: Coffin, run: go('/vault') },
      ...(user ? [
        { key: 'stream',  label: 'Stream',            icon: WatchingEye, run: go('/stream') },
        { key: 'watchlist', label: 'Watch Later',     icon: Gravestone, run: go('/watchlist') },
        { key: 'profile',   label: 'Profile',         icon: User,      run: go('/profile') },
        { key: 'add',       label: 'Log a film',      icon: Plus,      run: go('/add') },
        { key: 'rate',      label: 'Score films without a score', icon: Gauge, run: go('/vault/rate') },
      ] : []),
      { key: 'taste',     label: `${process.env.NEXT_PUBLIC_OWNER_USERNAME ?? 'Rafayyy'}’s taste`, icon: Skull, run: go('/taste') },
      { key: 'shuffle',   label: 'Film roulette',     icon: Planchette, run: () => { onClose(); onShuffle(); } },
    ] as Omit<PaletteItem, 'group'>[])
      .filter(item => !q || item.label.toLowerCase().includes(q))
      .map(item => ({ ...item, group: 'Go to' as const }));

    // Anything not in the vault: look for it on Stream.
    const onStream: PaletteItem[] = user && raw
      ? [{ key: 'stream-search', label: `Search Stream for “${raw}”`, icon: Search, group: 'Go to', run: go(`/stream?q=${encodeURIComponent(raw)}`) }]
      : [];

    // Not in the vault at all: log it straight away.
    const logIt: PaletteItem[] = user && raw.length > 1 && films.length === 0
      ? [{ key: 'log-it', label: `Log “${raw}”`, icon: Plus, group: 'Go to', run: go(`/add?title=${encodeURIComponent(raw)}`) }]
      : [];

    return [...recentSearches, ...recentFilms, ...films, ...onStream, ...logIt, ...nav];
  }, [query, entries, user, router, onClose, onShuffle, searches, opened]);

  function forgetSearches() {
    try { localStorage.removeItem(SEARCHES_KEY); } catch { /* storage blocked */ }
    setSearches([]);
    setActiveIndex(0);
    inputRef.current?.focus();
  }

  const safeIndex = items.length ? Math.min(activeIndex, items.length - 1) : -1;

  // Keep the highlighted row visible while arrowing through the list.
  useEffect(() => {
    if (safeIndex < 0) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${safeIndex}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [safeIndex]);

  function onInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(i => (items.length ? (Math.min(i, items.length - 1) + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(i => (items.length ? (Math.min(i, items.length - 1) - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && safeIndex >= 0) {
      e.preventDefault();
      items[safeIndex].run();
    }
  }

  const renderRow = (item: PaletteItem, index: number) => {
    const Icon = item.icon;
    const active = index === safeIndex;
    return (
      <button
        key={item.key}
        id={`${listId}-${index}`}
        type="button"
        role="option"
        aria-selected={active}
        tabIndex={-1}
        data-index={index}
        className={`palette-row${active ? ' is-active' : ''}`}
        onClick={item.run}
        onMouseMove={() => { if (!active) setActiveIndex(index); }}
      >
        <Icon size={16} aria-hidden="true" />
        <span className="palette-row-label">{item.label}</span>
        {item.meta && <span className="palette-row-meta">{item.meta}</span>}
      </button>
    );
  };

  return (
    <Modal onClose={onClose} size="md" className="palette-modal" hideClose labelledBy={`${inputId}-label`}>
      <div className="palette-search">
        <Search size={16} aria-hidden="true" />
        <label id={`${inputId}-label`} htmlFor={inputId} className="sr-only">Search films or jump to a page</label>
        <input
          ref={inputRef}
          id={inputId}
          data-autofocus
          type="text"
          className="palette-input"
          placeholder="Search films or jump to…"
          value={query}
          onChange={e => { setQuery(e.target.value); setActiveIndex(0); }}
          onKeyDown={onInputKeyDown}
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={safeIndex >= 0 ? `${listId}-${safeIndex}` : undefined}
          autoComplete="off"
          spellCheck={false}
        />
        <kbd className="palette-kbd">Esc</kbd>
      </div>

      <div ref={listRef} id={listId} role="listbox" aria-label="Results" className="palette-list">
        {items.map((item, i) => (
          <Fragment key={item.key}>
            {item.group !== items[i - 1]?.group && (
              item.group === 'Recent searches' ? (
                <p className="palette-group-label palette-group-row">
                  Recent searches
                  <button type="button" className="link-btn palette-clear" onClick={forgetSearches}>Clear</button>
                </p>
              ) : <p className="palette-group-label">{item.group}</p>
            )}
            {renderRow(item, i)}
          </Fragment>
        ))}
        {items.length === 0 && <p className="palette-empty">No matches for &ldquo;{query}&rdquo;</p>}
      </div>

      <div className="palette-footer" aria-hidden="true">
        <span><kbd className="palette-kbd">↑</kbd><kbd className="palette-kbd">↓</kbd> navigate</span>
        <span><kbd className="palette-kbd">↵</kbd> open</span>
        <span><kbd className="palette-kbd">Ctrl K</kbd> toggle</span>
      </div>
    </Modal>
  );
}
