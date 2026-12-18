import { SUBGENRES } from '@/lib/config';
import { DECADE_OPTIONS, DEFAULT_FILTERS, RATING_OPTIONS, RUNTIME_OPTIONS, SORT_OPTIONS, shelfTitle, type VaultFilterState } from './VaultFilters';
import { VERDICTS } from './verdict';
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

/** `view` is written only for the shelf; the wall is the default. */
export function vaultQuery(f: VaultFilterState, view: VaultView): string {
  const p = new URLSearchParams();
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

// ── Dividers ──────────────────────────────────────────────────────────────────

const MONTH = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'UTC' });

/** Which divider a film files behind, for the current sort: [big line, small line]. */
function dividerOf(e: VaultGridEntry, sort: VaultFilterState['sort']): [string, string] {
  const { movie: m, total } = e;
  switch (sort) {
    case 'az': case 'za': {
      const c = shelfTitle(m.title).charAt(0).toUpperCase();
      return [/[A-Z]/.test(c) ? c : '#', ''];
    }
    case 'year_desc': case 'year_asc':
      return m.year ? [`${Math.floor(m.year / 10) * 10}s`, ''] : ['No year', ''];
    case 'runtime_desc': case 'runtime_asc':
      if (!m.runtime_min) return ['No runtime', ''];
      return m.runtime_min > 120 ? ['2h+', 'Over two hours'] : m.runtime_min >= 90 ? ['90m+', 'Up to two hours'] : ['Short', 'Under 90 minutes'];
    case 'top': case 'worst': {
      if (total && total > 0) { const n = Math.min(9, Math.floor(total)); return [n === 9 ? '9+' : `${n}s`, 'out of 10']; }
      return [e.recommend === 'No' ? 'Skip' : e.recommend === 'Yes' ? 'Good' : e.recommend || 'Unrated', 'No score yet'];
    }
    default: {
      const d = new Date(e.created_at);
      return [MONTH.format(d), String(d.getUTCFullYear())];
    }
  }
}

export interface Divider { key: string; label: string; sub: string; count: number }
export type ShelfItem = { divider: Divider } | { entry: VaultGridEntry };

/** Films needed after a double-size one so the next divider can't slide in ahead of it. */
const TAIL = 6;

/**
 * Files sorted films behind dividers. `wall` lets a Peak film near the end of a long group move up
 * a few places, so the smaller films after it fill the gaps its size leaves.
 */
export function withDividers(sorted: VaultGridEntry[], sort: VaultFilterState['sort'], wall: boolean): ShelfItem[] {
  const groups: { label: string; sub: string; films: VaultGridEntry[] }[] = [];
  for (const e of sorted) {
    const [label, sub] = dividerOf(e, sort);
    const last = groups[groups.length - 1];
    if (last && last.label === label && last.sub === sub) last.films.push(e);
    else groups.push({ label, sub, films: [e] });
  }
  return groups.flatMap(({ label, sub, films }) => {
    let list = films;
    if (wall && films.length >= TAIL + 2) {
      const tail = films.slice(-TAIL);
      list = [...films.slice(0, -TAIL), ...tail.filter(e => e.recommend === 'Peak'), ...tail.filter(e => e.recommend !== 'Peak')];
    }
    return [
      { divider: { key: `${label}|${sub}`, label, sub, count: films.length } },
      ...list.map(entry => ({ entry })),
    ];
  });
}
