import type { Entry } from '@/lib/types';

/**
 * "Your year in horror": the numbers behind the swipeable recap (app/recap). Counts what you
 * logged in a calendar year (by the day you logged it). Scores count only scored films.
 */

const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const MIN_LOGS = 3;
/** More logs than this on one day is an import, not a night of watching. */
const IMPORT_DAY = 12;
const round1 = (n: number) => Math.round(n * 10) / 10;
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export interface RecapFilm {
  id:     string;
  title:  string;
  poster: string | null;
  year:   number | null;
  total:  number;
}

export interface Recap {
  year:         number;
  logged:       number;
  hours:        number;
  avgScore:     number | null;
  /** This year's average − all-time average. */
  vsAllTime:    number | null;
  topSubgenre:  { name: string; count: number; share: number } | null;
  busiestMonth: { name: string; count: number } | null;
  best:         RecapFilm | null;
  top:          RecapFilm[];
  verdicts:     { label: string; count: number }[];
  /** Logged at least twice this year. */
  director:     { name: string; count: number } | null;
  /** The oldest film you watched, by release year. */
  oldest:       RecapFilm | null;
}

const film = (e: Entry): RecapFilm => ({
  id: e.id,
  title: e.movie?.title ?? 'Untitled',
  poster: e.movie?.poster_url ?? null,
  year: e.movie?.year ?? null,
  total: e.total ?? 0,
});

const yearOf = (e: Entry) => Number((e.created_at ?? '').slice(0, 4)) || null;

/** Years with enough logged to make a recap, newest first. */
export function recapYears(entries: Entry[]): number[] {
  const counts = new Map<number, number>();
  for (const e of entries) {
    const y = yearOf(e);
    if (y) counts.set(y, (counts.get(y) ?? 0) + 1);
  }
  return [...counts.entries()].filter(([, n]) => n >= MIN_LOGS).map(([y]) => y).sort((a, b) => b - a);
}

export function computeRecap(entries: Entry[], year: number): Recap | null {
  const logs = entries.filter(e => yearOf(e) === year);
  if (logs.length < MIN_LOGS) return null;

  const scored = logs.filter(e => (e.total ?? 0) > 0);
  const allScored = entries.filter(e => (e.total ?? 0) > 0);
  const yAvg = scored.length ? avg(scored.map(e => e.total!)) : null;
  // Films and series are ranked apart everywhere else; the recap's picks are films.
  const ranked = scored
    .filter(e => e.movie?.media_type !== 'tv')
    .sort((a, b) => (b.total ?? 0) - (a.total ?? 0) || (a.created_at < b.created_at ? -1 : 1));

  const tally = <K,>(key: (e: Entry) => K | null | undefined, from = logs) => {
    const m = new Map<K, number>();
    for (const e of from) { const k = key(e); if (k) m.set(k, (m.get(k) ?? 0) + 1); }
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const [genre] = tally(e => e.subgenre);
  // A vault brought in all at once would make its import month the "busiest": leave those days out.
  const importDays = new Set(tally(e => e.created_at.slice(0, 10)).filter(([, n]) => n > IMPORT_DAY).map(([d]) => d));
  const watched = logs.filter(e => !importDays.has(e.created_at.slice(0, 10)));
  const [month] = watched.length >= MIN_LOGS ? tally(e => Number(e.created_at.slice(5, 7)), watched) : [];
  const [director] = tally(e => e.movie?.director?.split(',')[0]?.trim());
  const oldest = logs.filter(e => e.movie?.year).sort((a, b) => a.movie!.year! - b.movie!.year!)[0];

  return {
    year,
    logged:       logs.length,
    hours:        Math.round(logs.reduce((s, e) => s + (e.movie?.runtime_min ?? 0), 0) / 60),
    avgScore:     yAvg === null ? null : round1(yAvg),
    vsAllTime:    yAvg === null || !allScored.length ? null : round1(yAvg - avg(allScored.map(e => e.total!))),
    topSubgenre:  genre ? { name: genre[0], count: genre[1], share: Math.round((genre[1] / logs.length) * 100) } : null,
    busiestMonth: month ? { name: MONTH_NAMES[month[0] - 1], count: month[1] } : null,
    best:         ranked[0] ? film(ranked[0]) : null,
    top:          ranked.slice(0, 5).map(film),
    verdicts:     ['Peak', 'Yes', 'No', 'Garbage'].map(label => ({ label, count: logs.filter(e => e.recommend === label).length })).filter(v => v.count > 0),
    director:     director && director[1] >= 2 ? { name: director[0], count: director[1] } : null,
    oldest:       oldest && oldest.movie!.year! < year - 15 ? film(oldest) : null,
  };
}
