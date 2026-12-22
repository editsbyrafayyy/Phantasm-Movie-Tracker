import { SCORE_FIELDS } from '@/lib/config';

export type ScoreKey = typeof SCORE_FIELDS[number]['key'];
export type Scores = Partial<Record<ScoreKey, number>>;

/** One unscored film, as the quick-rate screen needs it. */
export interface RateFilm {
  id:       string;
  verdict:  string | null;
  title:    string;
  year:     number | null;
  runtime:  number | null;
  director: string | null;
  plot:     string | null;
  poster:   string | null;
  tv:       boolean;
}

/** Your usual scores for each verdict: the average of your scored films, in quarter steps. */
export type Usual = Record<string, Record<ScoreKey, number>>;

/** Cookie that hides the Vault's "still need a score" note for a few days. */
export const RATE_NUDGE_COOKIE = 'rate_nudge';

export const isUnscored = (total: number | null | undefined) => !(typeof total === 'number' && total > 0);
