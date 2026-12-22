import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { SCORE_FIELDS } from '@/lib/config';
import { gridPosterUrl } from '@/components/vault/posterSrc';
import QuickRate from '@/components/vault/rate/QuickRate';
import { isUnscored, type RateFilm, type ScoreKey, type Usual } from '@/components/vault/rate/rateTypes';

export const metadata: Metadata = {
  title: 'Score your films — Phantasm',
  description: 'Score the films you logged without one, one at a time.',
};

const SELECT =
  'id, recommend, total, atmosphere, story, characters, pacing, visuals, thrill, sound, impact, ' +
  'movie:movies (title, year, runtime_min, poster_url, director, plot, media_type)';

type Row = {
  id: string;
  recommend: string | null;
  total: number | null;
  movie: { title: string; year: number | null; runtime_min: number | null; poster_url: string | null; director: string | null; plot: string | null; media_type: string | null } | null;
} & Partial<Record<ScoreKey, number | null>>;

/** Your average for each category, per verdict, rounded to the quarter steps the screen uses. */
function usualScores(rows: Row[]): Usual {
  const usual: Usual = {};
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    if (isUnscored(r.total) || !r.recommend) continue;
    if (!SCORE_FIELDS.every(f => typeof r[f.key] === 'number')) continue;
    groups.set(r.recommend, [...(groups.get(r.recommend) ?? []), r]);
  }
  for (const [verdict, list] of groups) {
    if (list.length < 3) continue; // too few to call it usual
    usual[verdict] = Object.fromEntries(SCORE_FIELDS.map(f => {
      const avg = list.reduce((sum, r) => sum + (r[f.key] as number), 0) / list.length;
      return [f.key, Math.min(f.max, Math.round(avg * 4) / 4)];
    })) as Record<ScoreKey, number>;
  }
  return usual;
}

export default async function RatePage({ searchParams }: { searchParams: Promise<{ start?: string }> }) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [{ start }, { data, error }] = await Promise.all([
    searchParams,
    supabase.from('entries').select(SELECT).eq('user_id', user.id),
  ]);
  const rows = (error ? [] : (data ?? [])) as unknown as Row[];

  // Newest releases first: the ones you're most likely to remember.
  const films: RateFilm[] = rows
    .filter(r => isUnscored(r.total) && r.movie)
    .sort((a, b) => (b.movie!.year ?? 0) - (a.movie!.year ?? 0) || a.movie!.title.localeCompare(b.movie!.title))
    .map(r => ({
      id: r.id,
      verdict: r.recommend,
      title: r.movie!.title,
      year: r.movie!.year,
      runtime: r.movie!.runtime_min,
      director: r.movie!.director,
      plot: r.movie!.plot,
      poster: gridPosterUrl(r.movie!.poster_url),
      tv: r.movie!.media_type === 'tv',
    }));
  // Opened from a film page: that film goes first.
  const at = start ? films.findIndex(f => f.id === start) : -1;
  if (at > 0) films.unshift(...films.splice(at, 1));

  return (
    <div className="page-container quick-rate-page">
      <QuickRate
        films={films}
        usual={usualScores(rows)}
        scored={rows.length - films.length}
        total={rows.length}
        failed={!!error}
      />
    </div>
  );
}
