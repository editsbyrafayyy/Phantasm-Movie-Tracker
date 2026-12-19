import { getMovieFranchise, SCORE_FIELDS } from '@/lib/config';
import { castNames } from '@/lib/related';
import { gridPosterUrl } from '@/components/vault/posterSrc';
import type { Entry } from '@/lib/types';

/** The evidence board on the taste page: my ten best films, in an order where each leads to the next. */

export interface Exhibit {
  id:     string;
  rank:   number;
  title:  string;
  poster: string | null;
  total:  number;
  /** What ties this film to the next one on the board. */
  link:   string | null;
}

interface Tie { weight: number; why: string }

const director = (e: Entry) => e.movie.director?.split(',')[0].trim() || null;
/** "Both …", short enough for a tag on a string. */
const GENRE_TAG: Record<string, string> = {
  'Religious/Occult Horror': 'occult',
  'Creature Feature':        'creature features',
  'Slasher':                 'slashers',
  'Gore/Extreme Horror':     'extreme',
  'Horror Comedy':           'comedies',
  'Thriller (Non-Horror)':   'thrillers',
};
const genre = (e: Entry) => GENRE_TAG[e.subgenre] ?? e.subgenre.replace(/ Horror$/, '').toLowerCase();
/** The category a film did best in, when one stands out. */
function best(e: Entry): string | null {
  const parts = SCORE_FIELDS.map(f => ({ label: f.label, frac: Number(e[f.key as keyof Entry] ?? 0) / f.max })).sort((a, b) => b.frac - a.frac);
  return parts[0].frac > parts[1].frac ? parts[0].label.toLowerCase() : null;
}

function tie(a: Entry, b: Entry): Tie | null {
  const series = getMovieFranchise(a.movie.title);
  if (series && series === getMovieFranchise(b.movie.title)) return { weight: 6, why: 'Same series' };
  const dir = director(a);
  if (dir && dir === director(b)) return { weight: 5, why: `Both ${dir}` };
  const cast = new Set(castNames(a)), star = castNames(b).find(c => cast.has(c));
  if (star) return { weight: 4, why: `${star}, twice` };
  if (a.subgenre && a.subgenre === b.subgenre) return { weight: 3, why: `Both ${genre(a)}` };
  if (a.movie.year && a.movie.year === b.movie.year) return { weight: 2, why: `Both from ${a.movie.year}` };
  if (best(a) && best(a) === best(b)) return { weight: 1.5, why: `Both best on ${best(a)}` };
  if (a.total === b.total) return { weight: 1, why: `Both got ${a.total}` };
  return null;
}

export function evidence(entries: Entry[]): Exhibit[] {
  const left = entries
    .filter(e => (e.total ?? 0) > 0 && e.movie && e.movie.media_type !== 'tv')
    .sort((a, b) => b.total! - a.total!)
    .slice(0, 10)
    .map((e, i) => ({ e, rank: i + 1 }));
  if (!left.length) return [];

  const board = [left.shift()!];
  const links: (string | null)[] = [];
  while (left.length) {
    const from = board[board.length - 1].e;
    let pick = 0, found: Tie | null = null;
    left.forEach((c, i) => { const t = tie(from, c.e); if (t && t.weight > (found?.weight ?? 0)) { pick = i; found = t; } });
    links.push((found as Tie | null)?.why ?? null);
    board.push(left.splice(pick, 1)[0]);
  }
  return board.map(({ e, rank }, i) => ({
    id: e.id, rank, title: e.movie.title, poster: gridPosterUrl(e.movie.poster_url ?? null), total: e.total!, link: links[i] ?? null,
  }));
}
