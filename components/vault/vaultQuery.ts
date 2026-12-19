import { SUBGENRES } from '@/lib/config';
import { DECADE_OPTIONS, DEFAULT_FILTERS, RATING_OPTIONS, RUNTIME_OPTIONS, SORT_OPTIONS, shelfTitle, type VaultFilterState } from './VaultFilters';
import { VERDICTS, VERDICT_SHORT } from './verdict';
import type { VaultGridEntry } from '@/lib/types';

/** The vault's search, filters, sort and view as a query string, so Back, reload and shared links all land in the same place. */

export type VaultView = 'wall' | 'shelf';

const pick = <T extends string>(value: string | null, allowed: readonly { value: T }[]): T | null =>
  allowed.some(o => o.value === value) ? (value as T) : null;

export function parseVaultQuery(p: Pick<URLSearchParams, 'get'>): VaultFilterState {
  const genre = p.get('subgenre'), verdict = p.get('verdict');
  return {
    search:  (p.get('q') ?? '').slice(0, 80),
    genre:   (SUBGENRES as readonly string[]).includes(genre ?? '') ? genre : null,
    tag:     p.get('tag'),
    verdict: (VERDICTS as readonly string[]).includes(verdict ?? '') ? verdict : null,
    decade:  pick(p.get('decade'), DECADE_OPTIONS) ?? DEFAULT_FILTERS.decade,
    runtime: pick(p.get('runtime'), RUNTIME_OPTIONS) ?? DEFAULT_FILTERS.runtime,
    rating:  pick(p.get('scored'), RATING_OPTIONS) ?? DEFAULT_FILTERS.rating,
    sort:    pick(p.get('sort'), SORT_OPTIONS) ?? DEFAULT_FILTERS.sort,
  };
}

/** `view` is written only for the shelf; the wall is the default. `of`: whose vault, for friends who can see two. */
export function vaultQuery(f: VaultFilterState, view: VaultView, of?: string): string {
  const p = new URLSearchParams();
  if (of) p.set('of', of);
  if (f.search.trim()) p.set('q', f.search.trim());
  if (f.genre) p.set('subgenre', f.genre);
  if (f.tag) p.set('tag', f.tag);
  if (f.verdict) p.set('verdict', f.verdict);
  if (f.decade !== 'all') p.set('decade', f.decade);
  if (f.runtime !== 'all') p.set('runtime', f.runtime);
  if (f.rating !== 'all') p.set('scored', f.rating);
  if (f.sort !== DEFAULT_FILTERS.sort) p.set('sort', f.sort);
  if (view === 'shelf') p.set('view', 'shelf');
  return p.toString();
}

// ── Groups ────────────────────────────────────────────────────────────────────

/** Which heading a film goes under for the current sort: [label, small print]. Null: no headings. */
function headingOf(e: VaultGridEntry, sort: VaultFilterState['sort']): [string, string] | null {
  const { movie: m, total } = e;
  const verdict = e.recommend ? VERDICT_SHORT[e.recommend] : 'No verdict';
  switch (sort) {
    case 'verdict':
      return [verdict, ''];
    case 'az': case 'za': {
      const c = shelfTitle(m.title).charAt(0).toUpperCase();
      return [/[A-Z]/.test(c) ? c : '#', ''];
    }
    case 'year_desc': case 'year_asc':
      return [m.year ? `${Math.floor(m.year / 10) * 10}s` : 'Year unknown', ''];
    case 'runtime_desc': case 'runtime_asc':
      if (!m.runtime_min) return ['Length unknown', ''];
      return [m.runtime_min > 120 ? 'Over two hours' : m.runtime_min >= 90 ? '90 minutes to two hours' : 'Under 90 minutes', ''];
    case 'top': case 'worst': {
      if (!total || total <= 0) return [verdict, 'Not scored yet'];
      const n = Math.min(9, Math.floor(total));
      return [n === 9 ? '9 and up' : `${n} to ${n + 1}`, 'Out of 10'];
    }
    default:
      return null;   // Recently added: one run, newest first
  }
}

export interface VaultGroup { key: string; label: string; sub: string; count: number; films: VaultGridEntry[] }

/** Splits sorted films under headings, keeping only the first `limit` films but the full counts. */
export function groupFilms(sorted: VaultGridEntry[], sort: VaultFilterState['sort'], limit: number): VaultGroup[] {
  const groups: VaultGroup[] = [];
  sorted.forEach((e, i) => {
    const [label, sub] = headingOf(e, sort) ?? ['', ''];
    const key = `${label}|${sub}`;
    let g = groups[groups.length - 1];
    if (g?.key !== key) {
      if (i >= limit) return;
      g = { key, label, sub, count: 0, films: [] };
      groups.push(g);
    }
    g.count++;
    if (i < limit) g.films.push(e);
  });
  return groups;
}
