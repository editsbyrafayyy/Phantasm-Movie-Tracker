import { getMovieFranchise, FRANCHISE_TOTALS } from '@/lib/config';
import { toHomeCard } from '@/lib/homeCards';
import type { Verdict } from '@/components/vault/verdict';
import type { Entry, HomeCard } from '@/lib/types';

/**
 * Everything a film page says about the rest of the vault. Runs on the server, so the cast
 * lists and tags it compares never reach the browser.
 */

/** The vault page's search looks at this many names per film; counts here must agree with it. */
export const CAST_SEARCHED = 12;

/** cast_list items are stored as objects, JSON-encoded strings or plain names. */
export function castName(c: unknown): string {
  if (!c) return '';
  if (typeof c === 'object') return (c as { name?: string | null }).name ?? '';
  if (typeof c !== 'string') return '';
  if (!c.startsWith('{')) return c;
  try {
    const parsed = JSON.parse(c) as { name?: unknown };
    return typeof parsed.name === 'string' ? parsed.name : '';
  } catch {
    return '';
  }
}
export const castNames = (e: Entry) => ((e.movie.cast_list ?? []) as unknown[]).map(castName).filter(Boolean).slice(0, CAST_SEARCHED);

const tagsOf = (e: Entry) => (e.secondary_tag ?? '').split(',').map(t => t.trim().toLowerCase()).filter(Boolean);

/** How alike two films are: shared tags and people count most, then verdict and era. Scores only when both have one. */
function likeness(a: Entry, b: Entry, castA: Set<string>, tagsA: Set<string>): number {
  let n = a.subgenre === b.subgenre ? 3 : 0;
  n += 3 * tagsOf(b).filter(t => tagsA.has(t)).length;
  if (a.movie.director && a.movie.director === b.movie.director) n += 4;
  n += 2 * Math.min(2, castNames(b).filter(c => castA.has(c)).length);
  if (!n) return 0;   // era and verdict alone don't make two films alike
  if (a.recommend && a.recommend === b.recommend) n += 1;
  if (a.movie.year && b.movie.year) n += Math.max(0, 1.5 - Math.abs(a.movie.year - b.movie.year) / 10);
  if ((a.total ?? 0) > 0 && (b.total ?? 0) > 0) n += Math.max(0, 1.5 - Math.abs(a.total! - b.total!) / 2);
  return n;
}

export interface VerdictContext {
  /** Films per verdict in this vault. */
  counts:     Record<Verdict, number>;
  /** Films with this verdict that share the subgenre, this one included. */
  inSubgenre: number;
}

export interface RelatedFilms {
  similar:   HomeCard[];
  franchise: { name: string; films: HomeCard[]; missing: number } | null;
  /** How many other films in the vault each cast member is in. Only those with at least one. */
  elsewhere: Record<string, number>;
  /** Other films in the vault by the same director. */
  byDirector: number;
  context:   VerdictContext | null;
}

export function relatedFilms(entry: Entry, vault: Entry[]): RelatedFilms {
  const others = vault.filter(e => e.movie && e.id !== entry.id);
  const cast = new Set(castNames(entry));
  const tags = new Set(tagsOf(entry));

  const name = getMovieFranchise(entry.movie.title ?? '');
  const siblings = name ? others.filter(e => getMovieFranchise(e.movie.title ?? '') === name) : [];
  const box = [entry, ...siblings].sort((a, b) => (a.movie.year ?? 9999) - (b.movie.year ?? 9999));

  const similar = others
    .filter(e => !siblings.includes(e))
    .map(e => ({ e, n: likeness(entry, e, cast, tags) }))
    .filter(x => x.n >= 3)
    .sort((a, b) => b.n - a.n || a.e.movie.title.localeCompare(b.e.movie.title))
    .slice(0, 14)
    .map(x => toHomeCard(x.e));

  const elsewhere: Record<string, number> = {};
  for (const e of others) for (const c of castNames(e)) if (cast.has(c)) elsewhere[c] = (elsewhere[c] ?? 0) + 1;

  let context: VerdictContext | null = null;
  if (entry.recommend) {
    const counts: Record<Verdict, number> = { Peak: 0, Yes: 0, No: 0, Garbage: 0 };
    for (const e of [entry, ...others]) if (e.recommend) counts[e.recommend]++;
    context = { counts, inSubgenre: [entry, ...others].filter(e => e.recommend === entry.recommend && e.subgenre === entry.subgenre).length };
  }

  return {
    similar,
    franchise: name && siblings.length > 0
      ? { name, films: box.map(toHomeCard), missing: Math.max(0, (FRANCHISE_TOTALS[name] ?? 0) - box.length) }
      : null,
    elsewhere,
    byDirector: entry.movie.director ? others.filter(e => e.movie.director === entry.movie.director).length : 0,
    context,
  };
}
