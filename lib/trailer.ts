/** A TMDB video, as `/videos` and `append_to_response=videos` return it. */
export interface TmdbVideo { key: string; site: string; type: string; official?: boolean }

const YOUTUBE_KEY = /^[\w-]{6,20}$/;

/** The best trailer on YouTube: an official trailer, then any trailer, then a teaser. Null if none. */
export function pickTrailer(videos: TmdbVideo[] | undefined | null): string | null {
  const yt = (videos ?? []).filter(v => v.site === 'YouTube' && YOUTUBE_KEY.test(v.key));
  const best = yt.find(v => v.type === 'Trailer' && v.official)
    ?? yt.find(v => v.type === 'Trailer')
    ?? yt.find(v => v.type === 'Teaser');
  return best?.key ?? null;
}
