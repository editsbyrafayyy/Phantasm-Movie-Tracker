'use client';

import { useState, useMemo, useEffect, useTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import IntentLink from '@/components/ui/IntentLink';
import { Search, X, Film, Plus, ArrowRight } from 'lucide-react';
import TapeStack from '@/components/ui/TapeStack';
import { VERDICTS } from '@/components/vault/verdict';
import { SUBGENRE_HEX } from '@/lib/config';
import CustomSelect from '@/components/ui/CustomSelect';
import type { HomeCard, HomeSearchHit } from '@/lib/types';
import { search } from '@/lib/search';

// Answers already fetched this visit: going back to an earlier search is instant.
const answers = new Map<string, HomeSearchHit[]>();

type Props = {
  entries: HomeCard[];
  subgenreOrder: string[];
  ownerName?: string;
  /** Signed-in members get a "Log this film" shortcut on empty searches. */
  canAdd?: boolean;
};

/** Best first: by verdict, then by score. */
const rank = (f: HomeCard) => { const i = VERDICTS.indexOf(f.recommend as typeof VERDICTS[number]); return i < 0 ? VERDICTS.length : i; };
const bestFirst = (a: HomeCard, b: HomeCard) => rank(a) - rank(b) || (b.total ?? 0) - (a.total ?? 0);
const shortGenre = (g: string) => g.replace(' Horror', '').replace(' (Non-Horror)', '');

export default function VaultFilter({ entries, subgenreOrder, ownerName = 'Rafayyy', canAdd = false }: Props) {
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [recFilter, setRecFilter] = useState<string>('All');
  const [genreFilter, setGenreFilter] = useState<string>('All');
  const [hits, setHits] = useState<{ term: string; films: HomeSearchHit[] | null } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Debounce, then ask the server: cast, director, tags and notes aren't sent with the page.
  useEffect(() => {
    const term = searchQuery.trim().toLowerCase();
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      if (!term) return;
      const known = answers.get(term);
      if (known) { setHits({ term, films: known }); return; }
      fetch(`/api/vault-search?q=${encodeURIComponent(term)}`, { signal: controller.signal })
        .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((films: HomeSearchHit[]) => { answers.set(term, films); setHits({ term, films }); })
        .catch(err => { if (err?.name !== 'AbortError') setHits({ term, films: null }); });
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [searchQuery]);

  const q = debouncedSearch.toLowerCase().trim();
  const isSearching = q.length > 0;
  // Until the server answers, show what can be matched here: title and subgenre.
  const answered = hits?.term === q;

  const searchedEntries = useMemo(() => {
    if (!isSearching) return [];
    const found: (HomeCard & Partial<HomeSearchHit>)[] = (answered && hits?.films)
      || search(entries, q, e => [{ text: e.title }, { text: e.subgenre, weight: 0.6 }]);
    return found.filter(e =>
      (recFilter === 'All' || e.recommend === recFilter) && (genreFilter === 'All' || e.subgenre === genreFilter));
  }, [entries, isSearching, q, answered, hits, recFilter, genreFilter]);

  const filteredEntries = useMemo(() => entries
    .filter(e => (recFilter === 'All' || e.recommend === recFilter) && (genreFilter === 'All' || e.subgenre === genreFilter))
    .sort(bestFirst), [entries, recFilter, genreFilter]);

  // One tab per subgenre that has films, counting only the verdict you picked.
  const tabs = useMemo(() => {
    const counts = new Map<string, number>();
    let all = 0;
    for (const e of entries) {
      if (recFilter !== 'All' && e.recommend !== recFilter) continue;
      counts.set(e.subgenre, (counts.get(e.subgenre) ?? 0) + 1);
      all++;
    }
    return [
      { genre: 'All', label: 'All films', count: all },
      ...subgenreOrder.filter(g => counts.has(g) || g === genreFilter).map(g => ({ genre: g, label: shortGenre(g), count: counts.get(g) ?? 0 })),
    ];
  }, [entries, subgenreOrder, recFilter, genreFilter]);

  return (
    <div className="home-vault-body">
      {/* Search & Filter Controls Bar */}
      <div className={`home-vault-filters${isPending ? ' is-pending' : ''}`}>
        {/* Search Input */}
        <div className="home-vault-search-container">
          <label htmlFor="home-vault-search" className="home-filter-label">
            Search
          </label>
          <div className="home-vault-search-wrap">
            <Search className="home-vault-search-icon" size={16} aria-hidden="true" />
            <input
              id="home-vault-search"
              type="search"
              className="home-vault-search-input"
              placeholder="Title, director, cast, tag…"
              value={searchQuery}
              onChange={e => {
                // A new search covers every film, whichever tab was open; a tab can still narrow it after.
                if (!searchQuery) setGenreFilter('All');
                setSearchQuery(e.target.value);
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className="home-vault-search-clear"
                onClick={() => {
                  setSearchQuery('');
                  setDebouncedSearch('');
                }}
                aria-label="Clear search"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Recommended Filter */}
        <div className="home-filter-field">
          <span className="home-filter-label" aria-hidden="true">Verdict</span>
          <CustomSelect
            value={recFilter}
            onChange={(v) => startTransition(() => setRecFilter(v))}
            options={[
              { value: 'All', label: 'All verdicts' },
              { value: 'Peak', label: 'Peak' },
              { value: 'Yes', label: 'Yes' },
              { value: 'No', label: 'No' },
              { value: 'Garbage', label: 'Garbage' },
            ]}
            ariaLabel="Filter by verdict"
          />
        </div>
      </div>

      <div className="home-genres" role="group" aria-label="Subgenre">
        {tabs.map(t => (
          <button
            key={t.genre}
            type="button"
            className={`home-genre${genreFilter === t.genre ? ' is-active' : ''}`}
            style={{ '--genre': SUBGENRE_HEX[t.genre] ?? 'var(--red)' } as React.CSSProperties}
            aria-pressed={genreFilter === t.genre}
            onClick={() => startTransition(() => setGenreFilter(t.genre))}
          >
            {t.label} <span className="home-genre-count">{t.count}</span>
          </button>
        ))}
      </div>

      {/* ── Active Search Results View ─────────────────────────────────── */}
      {isSearching ? (
        <div className="home-search-results-container">
          {searchedEntries.length > 0 ? (
            <>
              <div className="home-search-summary-bar">
                <span className="home-search-summary-text" aria-live="polite">
                  Found <strong className="home-search-summary-count">{searchedEntries.length}</strong> {searchedEntries.length === 1 ? 'film' : 'films'} rated by {ownerName} matching &ldquo;{debouncedSearch}&rdquo;
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setDebouncedSearch('');
                  }}
                  className="text-btn home-search-clear-link"
                >
                  Clear search
                </button>
              </div>

              <div className="home-search-grid">
                {searchedEntries.map(entry => {
                  const { poster, title, year, director, runtime } = entry;

                  return (
                    <IntentLink
                      key={entry.id}
                      href={`/vault/${entry.id}`}
                      className="home-search-card"
                    >
                      <div className="home-search-poster-wrap">
                        {poster ? (
                          <Image
                            src={poster}
                            alt=""
                            fill
                            sizes="(max-width: 768px) 50vw, 220px"
                            className="home-search-poster-img"
                          />
                        ) : (
                          <div className="home-search-poster-fallback">
                            <Film size={32} aria-hidden="true" />
                          </div>
                        )}

                        {/* Owner's Score Badge */}
                        {entry.total !== null && entry.total !== undefined && entry.total > 0 && (
                          <span className="home-search-score-badge">
                            <span>{entry.total}</span>
                            <small>/10</small>
                          </span>
                        )}

                        {/* Recommendation Pill */}
                        {entry.recommend && (
                          <span className={`home-search-rec-badge rec-${entry.recommend.toLowerCase()}`}>
                            {entry.recommend}
                          </span>
                        )}
                      </div>

                      <div className="home-search-card-info">
                        <h4 className="home-search-card-title">{title}</h4>
                        <p className="home-search-card-meta">
                          {[year, director, runtime ? `${runtime}m` : null].filter(Boolean).join(' · ')}
                        </p>
                        {entry.subgenre && (
                          <span className="home-search-card-subgenre">{entry.subgenre}</span>
                        )}
                        {entry.notes && (
                          <p className="home-search-card-note">&ldquo;{entry.notes}&rdquo;</p>
                        )}
                      </div>
                    </IntentLink>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="empty-state" aria-busy={!answered}>
              <Search size={32} aria-hidden="true" />
              <h3 className="empty-state-title">{answered ? <>No matches for &ldquo;{debouncedSearch}&rdquo;</> : 'Searching…'}</h3>
              <p className="empty-state-body">
                {!answered ? 'Looking through the cast lists.'
                  : hits?.films === null ? 'The full search didn’t load, so only titles were checked. Try again in a moment.'
                  : `${ownerName} hasn't rated this one yet.`}
              </p>
              <div className="home-search-empty-actions">
                {canAdd && (
                  <Link
                    href={`/add?title=${encodeURIComponent(debouncedSearch)}`}
                    className="btn-primary"
                  >
                    <Plus size={16} aria-hidden="true" />
                    Log &ldquo;{debouncedSearch}&rdquo;
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setDebouncedSearch('');
                  }}
                  className="btn-secondary"
                >
                  Clear search
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ── The stack ─────────────────────────────────────────────────── */
        <>
          {filteredEntries.length > 0 && (
            <TapeStack
              key={`${genreFilter}|${recFilter}`}
              films={filteredEntries}
              from="%2F"
              cut={24}
              preview
              foot={(
                <Link href="/vault?of=owner" className="btn-secondary tape-vault-link">
                  Open the vault <ArrowRight size={16} aria-hidden="true" />
                </Link>
              )}
            />
          )}

          {filteredEntries.length === 0 && (
            <div className="empty-state">
              <p className="empty-state-title">Nothing stirs here</p>
              <p className="empty-state-body">I haven&rsquo;t rated anything that fits both of those.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
