import { gridPosterUrl, phonePosterUrl } from '@/components/vault/posterSrc';
import { scoresOf } from '@/lib/dial';
import type { Entry, HeroSlide, HomeCard, HomeSearchHit } from '@/lib/types';
import type { SearchField } from '@/lib/search';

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

/** Title, director, cast, subgenre, tags and notes — the fields the home search covers, best first. */
export function searchFields(e: Entry): SearchField[] {
  return [
    { text: e.movie.title },
    { text: e.movie.director, weight: 0.7 },
    { text: castNames(e).join(', '), weight: 0.6 },
    { text: e.subgenre, weight: 0.6 },
    { text: [e.secondary_tag, ...(e.custom_tags ?? [])].filter(Boolean).join(', '), weight: 0.5 },
    { text: e.notes, weight: 0.4 },
  ];
}
