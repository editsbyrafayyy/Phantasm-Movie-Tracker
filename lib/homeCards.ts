import { gridPosterUrl, phonePosterUrl } from '@/components/vault/posterSrc';
import { scoresOf } from '@/lib/dial';
import type { Entry, HeroSlide, HomeCard, HomeSearchHit } from '@/lib/types';

/**
 * Entry → the few fields the home page shows. Full entries carry cast lists, plots and
 * notes; sending those for every film was most of the home page's weight.
 */
export function toHomeCard(e: Entry): HomeCard {
  const m = e.movie;
  return {
    id:        e.id,
    title:     m.title,
    year:      m.year ?? null,
    runtime:   m.runtime_min ?? null,
    poster:    gridPosterUrl(m.poster_url ?? null) ?? m.backdrop_url ?? null,
    subgenre:  e.subgenre,
    recommend: e.recommend ?? null,
    total:     e.total ?? null,
    streamId:  m.omdb_id || (m.tmdb_id ? String(m.tmdb_id) : null),
    ...(m.media_type === 'tv' ? { tv: true as const } : {}),
  };
}

export function toHeroSlide(e: Entry): HeroSlide {
  return {
    ...toHomeCard(e),
    director: e.movie.director ?? null,
    backdrop: e.movie.backdrop_url ?? '',
    portrait: phonePosterUrl(e.movie.poster_url ?? null),
    scores:   scoresOf(e),
    bonus:    e.bonus === 1,
  };
}

export function toSearchHit(e: Entry): HomeSearchHit {
  return { ...toHomeCard(e), director: e.movie.director ?? null, notes: e.notes ?? null };
}

/** cast_list items are stored either as objects or as plain strings. */
function castNames(e: Entry): string[] {
  return (e.movie.cast_list ?? []).map(c => (typeof c === 'string' ? c : c?.name) ?? '');
}

/** Title, director, cast, subgenre, tags and notes — the same fields the home search always covered. */
export function matchesSearch(e: Entry, q: string): boolean {
  const has = (v: string | null | undefined) => !!v && v.toLowerCase().includes(q);
  return has(e.movie.title) || has(e.movie.director) || has(e.subgenre) || has(e.secondary_tag) || has(e.notes)
    || castNames(e).some(has) || !!e.custom_tags?.some(has);
}
