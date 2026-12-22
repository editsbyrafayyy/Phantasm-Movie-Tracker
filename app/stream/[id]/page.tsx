import { notFound, redirect } from 'next/navigation';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase/server';
import VideoPlayerClient from '@/components/stream/VideoPlayerClient';
import { getProvidersInOrder } from '@/lib/providers';
import { fetchTmdbDetail, findTmdbByImdbId, getTrendingHorror, tmdbPosterUrl } from '@/lib/tmdb';
import type { TmdbMovieDetail } from '@/lib/tmdb';
import type { Movie } from '@/lib/types';
import type { Logged, NextFilm } from '@/components/stream/watch/types';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ s?: string; e?: string; type?: string }>;
};

export default async function WatchPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sParams = await searchParams;
  const season = parseInt(sParams.s ?? '1', 10);
  const episode = parseInt(sParams.e ?? '1', 10);

  // Auth check — streaming is members only
  const authClient = await createServerSupabaseClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) redirect('/login?next=/stream/' + id);

  const supabase = createServiceClient();
  let movie: Movie | null = null;
  let imdbId = '';
  let tmdbId: number | null = null;
  let mediaType: 'movie' | 'tv' = sParams.type === 'tv' ? 'tv' : 'movie';
  let subgenre: string | null = null;

  // 1. Resolve IDs and fetch database entry if it exists
  const isImdb = id.startsWith('tt');

  if (isImdb) {
    imdbId = id;
    const { data } = await supabase
      .from('movies')
      .select('*')
      .eq('omdb_id', imdbId)
      .maybeSingle();
    movie = data as Movie | null;
  } else {
    tmdbId = parseInt(id, 10);
    if (isNaN(tmdbId)) notFound();
    const { data } = await supabase
      .from('movies')
      .select('*')
      .eq('tmdb_id', tmdbId)
      .maybeSingle();
    movie = data as Movie | null;
  }

  // Who has logged this film: the owner (shown to everyone) and the viewer (shown to them).
  const ownerId = process.env.OWNER_USER_ID ?? '';
  let ownerEntry: Logged | null = null;
  let myEntry: Logged | null = null;

  if (movie) {
    imdbId = movie.omdb_id ?? imdbId;
    tmdbId = movie.tmdb_id ?? tmdbId;
    mediaType = movie.media_type === 'tv' ? 'tv' : 'movie';

    const { data: logged } = await supabase
      .from('entries')
      .select('id, user_id, total, recommend, subgenre')
      .eq('movie_id', movie.id)
      .in('user_id', [...new Set([ownerId, user.id].filter(Boolean))]);
    for (const row of logged ?? []) {
      const e: Logged = { id: row.id, total: row.total, recommend: row.recommend };
      if (row.user_id === ownerId) ownerEntry = e;
      if (row.user_id === user.id) myEntry = e;
      if (row.user_id === ownerId || !subgenre) subgenre = row.subgenre;
    }
  } else if (!isImdb) {
    tmdbId = parseInt(id, 10);
    if (isNaN(tmdbId)) notFound();
  }

  // 2. Fetch TMDB details dynamically if movie isn't in database, or to enrich details
  let tmdbDetail: TmdbMovieDetail | null = null;
  let trailerKey = '';
  let status = 'Released';
  let releaseDate = '';

  if (tmdbId) {
    tmdbDetail = await fetchTmdbDetail(tmdbId, mediaType);
  } else if (isImdb) {
    const found = await findTmdbByImdbId(imdbId);
    if (found) {
      tmdbId = found.result.id;
      mediaType = found.type;
      tmdbDetail = await fetchTmdbDetail(tmdbId, mediaType);
    }
  }

  // 3. Extract TMDB detailed metadata
  if (tmdbDetail) {
    status = tmdbDetail.status ?? 'Released';
    releaseDate = tmdbDetail.release_date ?? tmdbDetail.first_air_date ?? '';
    const videos = tmdbDetail.videos?.results ?? [];
    const trailer = videos.find((v) => v.type === 'Trailer' && v.site === 'YouTube')
      || videos.find((v) => v.site === 'YouTube');
    if (trailer) {
      trailerKey = trailer.key;
    }
    if (tmdbDetail.external_ids?.imdb_id) {
      imdbId = tmdbDetail.external_ids.imdb_id;
    }
  }

  // 4. Fallback to basic database fields
  const title = movie?.title ?? tmdbDetail?.title ?? tmdbDetail?.name ?? 'Unknown Title';
  const plot = movie?.plot ?? tmdbDetail?.overview ?? null;
  const rating = movie?.imdb_rating ?? tmdbDetail?.vote_average ?? null;
  const posterUrl = movie?.poster_url ?? (tmdbDetail?.poster_path ? `https://image.tmdb.org/t/p/w500${tmdbDetail.poster_path}` : null);
  const backdropUrl = movie?.backdrop_url ?? (tmdbDetail?.backdrop_path ? `https://image.tmdb.org/t/p/w1280${tmdbDetail.backdrop_path}` : null);
  const year = movie?.year ?? (releaseDate ? parseInt(releaseDate.slice(0, 4), 10) : null);
  const runtime = movie?.runtime_min ?? tmdbDetail?.runtime ?? null;
  const director = movie?.director ?? null;

  const castList = tmdbDetail?.credits?.cast
    ?.sort((a, b) => a.order - b.order)
    .slice(0, 8)
    .map((c) => ({
      name: c.name,
      character: c.character,
      profile_path: c.profile_path ? `https://image.tmdb.org/t/p/w185${c.profile_path}` : null
    })) ?? movie?.cast_list ?? [];

  const genreTags = movie?.genre_tags ?? tmdbDetail?.genres?.map((g: { name: string }) => g.name) ?? [];

  // 5. Construct URL sources list
  const tmdbIdStr = tmdbId ? String(tmdbId) : undefined;
  const providers = getProvidersInOrder().map(p => ({
    id: p.id,
    name: p.name,
    url: mediaType === 'tv' 
      ? p.tvUrl(imdbId || String(tmdbId), season, episode, tmdbIdStr) 
      : p.movieUrl(imdbId || String(tmdbId), tmdbIdStr)
  }));

  // 6. Up next: the best of the owner's vault in this subgenre, else what's trending.
  let similarIds: string[] = [];
  let upNext: NextFilm[] = [];
  let upNextFrom: string | null = null;

  if (subgenre && ownerId) {
    const { data: similarEntries } = await supabase
      .from('entries')
      .select('total, recommend, movie:movies(id, title, year, poster_url, omdb_id, tmdb_id, media_type)')
      .eq('user_id', ownerId)
      .eq('subgenre', subgenre)
      .order('total', { ascending: false })
      .limit(13);

    type Row = { total: number | null; recommend: string | null; movie: Pick<Movie, 'id' | 'title' | 'year' | 'poster_url' | 'omdb_id' | 'tmdb_id' | 'media_type'> | null };
    for (const e of (similarEntries ?? []) as unknown as Row[]) {
      const m = e.movie;
      const key = m?.omdb_id || (m?.tmdb_id ? String(m.tmdb_id) : '');
      if (!m || !key || key === id || m.id === movie?.id) continue;
      similarIds.push(key);
      upNext.push({
        href: `/stream/${key}${m.media_type === 'tv' ? '?type=tv' : ''}`,
        title: m.title, year: m.year ?? null, poster: m.poster_url ?? null,
        total: e.total, recommend: e.recommend,
      });
    }
    upNext = upNext.slice(0, 12);
    if (upNext.length) upNextFrom = subgenre;
  }

  if (similarIds.length === 0) {
    const trending = await getTrendingHorror();
    similarIds = trending.map((m) => String(m.id)).filter(val => val !== id);
    upNext = trending
      .filter(m => String(m.id) !== id && m.id !== tmdbId && m.poster_path)
      .slice(0, 12)
      .map(m => ({
        href: `/stream/${m.id}`,
        title: m.title ?? m.name ?? '', year: m.release_date ? parseInt(m.release_date.slice(0, 4), 10) : null,
        poster: tmdbPosterUrl(m.poster_path, 'w342'), total: null, recommend: null,
      }));
  }

  const playlist = [id, ...similarIds];

  // Where Back goes when you didn't arrive from inside the app.
  const entryId = (myEntry ?? ownerEntry)?.id;
  const backHref = entryId ? `/vault/${entryId}` : tmdbId ? `/stream/tmdb/${tmdbId}?type=${mediaType}` : '/stream';

  return (
    <VideoPlayerClient
      sources={providers}
      title={title}
      type={mediaType}
      imdbId={imdbId}
      tmdbId={tmdbIdStr}
      poster_url={posterUrl}
      backdrop_url={backdropUrl}
      plot={plot}
      cast_list={castList}
      genre_tags={genreTags}
      year={year}
      director={director}
      runtime_min={runtime}
      imdb_rating={rating}
      status={status}
      aired={releaseDate}
      trailerKey={trailerKey}
      playlist={playlist}
      currentId={id}
      season={season}
      episode={episode}
      seasons={tmdbDetail?.seasons ?? undefined}
      logged={{ owner: ownerEntry, mine: myEntry, ownerName: process.env.NEXT_PUBLIC_OWNER_USERNAME ?? 'Rafayyy', isOwner: user.id === ownerId }}
      upNext={upNext}
      upNextFrom={upNextFrom}
      backHref={backHref}
      shareHref={ownerEntry ? `/vault/${ownerEntry.id}` : tmdbId ? `/stream/tmdb/${tmdbId}?type=${mediaType}` : `/stream/${id}`}
    />
  );
}
