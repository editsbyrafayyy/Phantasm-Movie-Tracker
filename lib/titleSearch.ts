/**
 * lib/titleSearch.ts — the Log a film search. SERVER-SIDE ONLY: it reads TMDB_API_KEY and
 * (through lib/omdb.ts) OMDB_API_KEY, which must never reach the browser.
 *
 * TMDB and OMDb are asked together and their answers merged. When a typo leaves too little,
 * TMDB is asked again for the stems of the longer words ("conjring" → "conj"), and the
 * best-known horror films are checked for a near spelling ("terifier" → Terrifier). Everything is
 * then ranked by how well its title matches what was typed (typos allowed, lib/search.ts),
 * with horror and its neighbours first, better-known films before obscure ones, and a typed
 * year ("halloween 1978") honoured.
 */
import { searchOmdb } from './omdb';
import { normalize, prepare, score, type PreparedQuery } from './search';
import type { OmdbSearchHit } from './types';

const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_POSTER = 'https://image.tmdb.org/t/p/w185';

const HORROR = 27;
/** Thriller, sci-fi, mystery, and TV's sci-fi & fantasy. */
const NEIGHBOURS = new Set([53, 878, 9648, 10765]);
const LIMIT = 8;

interface TmdbItem {
  id:              number;
  media_type:      'movie' | 'tv' | 'person';
  title?:          string;
  name?:           string;
  original_title?: string;
  original_name?:  string;
  release_date?:   string;
  first_air_date?: string;
  poster_path?:    string | null;
  genre_ids?:      number[];
  vote_count?:     number;
}

async function tmdbSearch(query: string): Promise<TmdbItem[]> {
  const key = process.env.TMDB_API_KEY;
  if (!key) return [];
  try {
    const params = new URLSearchParams({ api_key: key, query, include_adult: 'false', page: '1' });
    const res = await fetch(`${TMDB_BASE}/search/multi?${params}`, { next: { revalidate: 86400 } });
    if (!res.ok) return [];
    const data = await res.json();
    return ((data.results ?? []) as TmdbItem[]).filter(r => r.media_type === 'movie' || r.media_type === 'tv');
  } catch {
    return [];
  }
}

/** The longer words cut to stems of `share` of their length, for another try after a typo. */
function loosen(text: string, share: number): string | null {
  const words = text.split(/\s+/).filter(Boolean);
  const stems = words.map(w => (w.length > 4 ? w.slice(0, Math.max(3, Math.ceil(w.length * share))) : w));
  const out = stems.join(' ');
  return out !== words.join(' ') ? out : null;
}

/** For a few words: the query without each of its two longest words, in case that's the mistyped one. */
function withoutOneWord(text: string): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length < 2) return [];
  return [...words].sort((a, b) => b.length - a.length).slice(0, 2).filter(w => w.length >= 4)
    .map(w => words.filter(x => x !== w).join(' '));
}

/**
 * The 300 most-rated horror films, as TMDB lists them (refetched weekly). A typo early in a
 * word defeats any search, but these are the titles people most often mistype.
 */
export async function wellKnownHorror(): Promise<TmdbItem[]> {
  const key = process.env.TMDB_API_KEY;
  if (!key) return [];
  const pages = await Promise.all(Array.from({ length: 15 }, async (_, i) => {
    try {
      const params = new URLSearchParams({ api_key: key, with_genres: String(HORROR), sort_by: 'vote_count.desc', include_adult: 'false', page: String(i + 1) });
      const res = await fetch(`${TMDB_BASE}/discover/movie?${params}`, { next: { revalidate: 7 * 86400 } });
      if (!res.ok) return [];
      return ((await res.json()).results ?? []) as TmdbItem[];
    } catch {
      return [];
    }
  }));
  return pages.flat().map(r => ({ ...r, media_type: 'movie' as const }));
}

/**
 * How well a TMDB title answers a search: the title match (typos allowed), then horror and its
 * neighbours, then how many people have rated it. A near-unrated film can't win on its
 * title alone: spelled exactly like an obscure film is no reason to put it above the famous
 * one you misspelled ("the shinning").
 */
export function rankScore(q: PreparedQuery, t: { title: string; original?: string; genres?: number[]; votes?: number }): number {
  let s = score(q, [{ text: t.title }, { text: t.original, weight: 0.9 }]) || 0.25;
  if ((t.votes ?? 0) < 50) s = Math.min(s, 1.3);
  const genres = t.genres ?? [];
  if (genres.includes(HORROR)) s += 0.3;
  else if (genres.some(g => NEIGHBOURS.has(g))) s += 0.12;
  return s + 0.3 * Math.min(1, Math.log10(1 + (t.votes ?? 0)) / 4);
}

/** A well-known horror film spelled nearly like `query`, when the query itself isn't one. */
export async function suggestTitle(query: string): Promise<string | null> {
  const q = prepare(query);
  if (!q.words.length || q.compact.length < 3) return null;
  let best: string | null = null, bestScore = 0.55;
  for (const r of await wellKnownHorror()) {
    if (!r.title) continue;
    const s = score(q, [{ text: r.title }], q.words.length >= 3 ? 1 : 0);
    if (s > bestScore) { bestScore = s; best = r.title; }
  }
  return best && normalize(best) !== normalize(query) ? best : null;
}

interface Candidate {
  hit:       OmdbSearchHit;
  original?: string;
  genres:    number[];
  votes:     number;
  fromTmdb:  boolean;
}

export async function searchTitles(raw: string): Promise<OmdbSearchHit[]> {
  // A year typed with the title narrows it down rather than being part of the name.
  const yearMatch = raw.match(/\b(19\d{2}|20\d{2})\b/);
  const year = yearMatch?.[1] ?? null;
  const text = (yearMatch ? raw.replace(yearMatch[0], ' ') : raw).replace(/\s+/g, ' ').trim() || raw.trim();
  const q = prepare(text);

  const [tmdb, omdb] = await Promise.all([
    tmdbSearch(text),
    searchOmdb(text).catch(() => [] as OmdbSearchHit[]),
  ]);
  let tmdbItems = tmdb;
  const titled = (t: string | undefined) => score(q, [{ text: t }]) >= 0.7;
  const goodMatches = tmdb.filter(r => titled(r.title ?? r.name)).length + omdb.filter(r => titled(r.title)).length;
  if (goodMatches < 3) {
    // Too little: try the stems, and the well-known horror films spelled nearly like it.
    const tries = [loosen(text, 0.6), loosen(text, 0.5), ...withoutOneWord(text)]
      .filter((t, i, all): t is string => !!t && all.indexOf(t) === i);
    const [famous, ...more] = await Promise.all([wellKnownHorror(), ...tries.map(tmdbSearch)]);
    const near = famous
      .map(r => ({ r, s: score(q, [{ text: r.title }, { text: r.original_title, weight: 0.9 }], q.words.length >= 3 ? 1 : 0) }))
      .filter(x => x.s >= 0.55)
      .sort((a, b) => b.s - a.s)
      .slice(0, 5)
      .map(x => x.r);
    tmdbItems = [...tmdb, ...near, ...more.flat()];
  }

  // Merge: one entry per film. TMDB brings genres, vote counts and better posters; OMDb's
  // IMDb id is kept when both know the film (it's what the vault keys on).
  const byTmdb = new Map<string, Candidate>();
  const byTitle = new Map<string, Candidate>();
  for (const r of tmdbItems) {
    const ref = `${r.media_type === 'tv' ? 'tmdbtv' : 'tmdb'}:${r.id}`;
    if (byTmdb.has(ref)) continue;
    const title = r.title ?? r.name ?? '';
    if (!title) continue;
    // Undated and unrated: placeholders and fan uploads, not films anyone is logging.
    if (!(r.release_date || r.first_air_date) && (r.vote_count ?? 0) < 5) continue;
    const c: Candidate = {
      hit: {
        imdbID: ref,
        title,
        year:   (r.release_date ?? r.first_air_date ?? '').slice(0, 4),
        poster: r.poster_path ? `${TMDB_POSTER}${r.poster_path}` : null,
        kind:   r.media_type === 'tv' ? 'tv' : 'movie',
      },
      original: r.original_title ?? r.original_name,
      genres:   r.genre_ids ?? [],
      votes:    r.vote_count ?? 0,
      fromTmdb: true,
    };
    // Two entries with the same title and year: keep the one more people know.
    const key = `${normalize(title)}|${c.hit.year}`;
    const twin = byTitle.get(key);
    if (twin && twin.votes >= c.votes) continue;
    if (twin) byTmdb.delete(twin.hit.imdbID);
    byTmdb.set(ref, c);
    byTitle.set(key, c);
  }
  const candidates = [...byTmdb.values()];
  for (const o of omdb) {
    const same = byTitle.get(`${normalize(o.title)}|${o.year.slice(0, 4)}`);
    if (same) {
      same.hit = { ...same.hit, imdbID: o.imdbID, poster: same.hit.poster ?? o.poster };
    } else {
      candidates.push({ hit: o, genres: [], votes: 0, fromTmdb: false });
    }
  }

  const ranked = candidates.map(c => {
    // Both sites found it for a reason (an alternate title, say), so a weak title match still counts a little.
    let s = rankScore(q, { title: c.hit.title, original: c.original, genres: c.genres, votes: c.votes });
    if (year && c.hit.year) s += c.hit.year.startsWith(year) ? 0.6 : -0.3;
    return { hit: c.hit, s };
  });
  ranked.sort((a, b) => b.s - a.s);
  return ranked.slice(0, LIMIT).map(r => r.hit);
}
