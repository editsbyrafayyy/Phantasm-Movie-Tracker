import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase/server';
import { fetchOmdbById } from '@/lib/omdb';
import { enrichFromTmdb } from '@/lib/tmdb';
import { computeTotal } from '@/lib/config';
import { guardOwnerEntry, OWNER_ID } from '@/lib/guards';
import { rateLimit, getClientIp } from '@/lib/ratelimit';
import type { MovieFormData, Entry } from '@/lib/types';
import {
  escapeLike,
  insertMovieOrGetExisting,
  isAcceptableMovieRef,
  isValidBonus,
  isValidRecommend,
  isValidSecondaryTag,
  isValidSubgenre,
  sanitizeCustomTags,
} from '../../_lib/entryValidation';

type Params = { params: Promise<{ id: string }> };

interface MoviePayload {
  title: string;
  year?: number | null;
  poster_url?: string | null;
  omdb_id?: string | null;
  tmdb_id?: number | null;
  backdrop_url?: string | null;
  cast_list?: string[] | null;
  media_type?: string;
}

// ── GET /api/movies/[id] ──────────────────────────────────────────────────────
export async function GET(req: NextRequest, { params }: Params) {
  const ip = getClientIp(req);
  if (!rateLimit(ip, 60, 60_000, 'GET /api/movies/[id]')) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const { id }   = await params;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data, error } = await supabase
    .from('entries')
    .select('*, movie:movies (*)')
    .eq('id', id)
    .eq('user_id', user.id)   // belt-and-suspenders on top of RLS
    .single();

  if (error || !data) {
    return NextResponse.json({ error: 'Entry not found' }, { status: 404 });
  }

  return NextResponse.json(data);
}

// ── PATCH /api/movies/[id] ────────────────────────────────────────────────────
export async function PATCH(req: NextRequest, { params }: Params) {
  const ip = getClientIp(req);
  if (!rateLimit(ip, 30, 60_000, 'PATCH /api/movies/[id]')) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const { id }   = await params;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: Partial<MovieFormData> & { must_watch?: boolean; notes?: string | null; custom_tags?: string[] | null };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  // Score validation
  const SCORE_LIMITS: Record<string, number> = {
    atmosphere: 2, story: 2,
    characters: 1, pacing: 1, visuals: 1, thrill: 1, sound: 1, impact: 1,
  };
  for (const [field, max] of Object.entries(SCORE_LIMITS)) {
    const val = body[field as keyof MovieFormData];
    if (val !== '' && val !== null && val !== undefined) {
      const n = Number(val);
      if (isNaN(n) || n < 0 || n > max) {
        return NextResponse.json({ error: `Invalid value for ${field}. Maximum allowed is ${max}.` }, { status: 400 });
      }
    }
  }

  // Enum / shape validation (400 instead of letting DB constraints 500)
  if (body.subgenre !== undefined && !isValidSubgenre(body.subgenre)) {
    return NextResponse.json({ error: 'Invalid subgenre' }, { status: 400 });
  }
  if (body.recommend !== undefined && !isValidRecommend(body.recommend)) {
    return NextResponse.json({ error: 'Invalid recommendation' }, { status: 400 });
  }
  if (body.bonus !== undefined && !isValidBonus(body.bonus)) {
    return NextResponse.json({ error: 'Invalid bonus value' }, { status: 400 });
  }
  if (body.omdbId !== undefined && body.omdbId !== '' && body.omdbId !== null && !isAcceptableMovieRef(body.omdbId)) {
    return NextResponse.json({ error: 'Invalid IMDb ID' }, { status: 400 });
  }
  if (body.title !== undefined && (typeof body.title !== 'string' || body.title.length > 200)) {
    return NextResponse.json({ error: 'Invalid title' }, { status: 400 });
  }
  let cleanTags: string[] | undefined;
  if (body.custom_tags !== undefined) {
    const sanitized = sanitizeCustomTags(body.custom_tags);
    if (sanitized === null) {
      return NextResponse.json({ error: 'Invalid tags (max 20 tags, 40 characters each)' }, { status: 400 });
    }
    cleanTags = sanitized;
  }

  // Verify the entry belongs to this user (extra check on top of RLS)
  const { data: existing, error: fetchError } = await supabase
    .from('entries')
    .select('*, movie:movies (title, omdb_id, media_type)')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (fetchError || !existing) {
    return NextResponse.json({ error: 'Entry not found' }, { status: 404 });
  }

  const existingEntry = existing as unknown as Entry;
  const guard = guardOwnerEntry(user.id, existingEntry.user_id);
  if (guard) return guard;

  // Older films can carry a tag that has since left the list: keeping it is fine, picking it anew isn't.
  if (body.secondaryTag !== undefined && body.secondaryTag !== existingEntry.secondary_tag && !isValidSecondaryTag(body.secondaryTag)) {
    return NextResponse.json({ error: 'Invalid secondary tag' }, { status: 400 });
  }

  // Quick toggle logic if only updating must_watch
  if (body.must_watch !== undefined && Object.keys(body).every(k => k === 'must_watch')) {
    if (user.id !== OWNER_ID) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const { data, error } = await supabase
      .from('entries')
      .update({ must_watch: body.must_watch })
      .eq('id', id)
      .select('*, movie:movies (*)')
      .single();

    if (error || !data) {
      console.error('PATCH /api/movies/[id] must_watch error', error);
      return NextResponse.json({ error: 'Failed to update recommendation' }, { status: 500 });
    }

    if (user.id === OWNER_ID) {
      // @ts-expect-error - Next.js 16 revalidateTag requires 2 arguments
      revalidateTag('owner-entries');
    }
    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true, entry: data });
  }

  // Cast existing movie properly
  const movieMeta = (existing as unknown as { movie: { title: string; omdb_id: string | null; media_type: 'movie' | 'tv' | null } | null }).movie;

  const oldTitle = movieMeta?.title;
  const oldOmdbId = movieMeta?.omdb_id;
  const mediaType = movieMeta?.media_type || 'movie';

  const newTitle = body.title?.trim();
  const newOmdbId = body.omdbId === undefined ? oldOmdbId : (body.omdbId || null);

  const titleChanged = newTitle !== undefined && newTitle !== oldTitle;
  const omdbChanged = body.omdbId !== undefined && newOmdbId !== oldOmdbId;

  let resolvedMovieId = existing.movie_id;

  if (titleChanged || omdbChanged) {
    const serviceClient = createServiceClient();
    const finalTitle = newTitle !== undefined ? newTitle : (oldTitle || '');
    const finalOmdbId = newOmdbId;

    if (finalOmdbId) {
      // 1. Fetch OMDb details
      const omdbData = await fetchOmdbById(finalOmdbId);
      const moviePayload: MoviePayload = omdbData
        ? { ...omdbData, title: omdbData.title }
        : { omdb_id: finalOmdbId, title: finalTitle };

      // 2. Fetch TMDB details in real-time for backdrop + cast (ONLY for this movie!)
      const tmdbData = await enrichFromTmdb(
        moviePayload.title,
        moviePayload.year || undefined,
        mediaType,
        finalOmdbId
      );

      if (tmdbData.tmdb_id) {
        Object.assign(moviePayload, {
          tmdb_id:      tmdbData.tmdb_id,
          backdrop_url: tmdbData.backdrop_url,
          cast_list:    tmdbData.cast_list,
          media_type:   tmdbData.media_type || mediaType,
        });
        // Use TMDB poster fallback if OMDb didn't return one
        if (!moviePayload.poster_url && tmdbData.poster_url) {
          moviePayload.poster_url = tmdbData.poster_url;
        }
      }

      // Look up existing movie to avoid unique key constraint violations on tmdb_id or omdb_id
      let existingMovie = null;

      // Check by omdb_id
      const { data: byOmdb } = await serviceClient
        .from('movies')
        .select('id')
        .eq('omdb_id', finalOmdbId)
        .maybeSingle();

      if (byOmdb) {
        existingMovie = byOmdb;
      } else if (moviePayload.tmdb_id) {
        // Check by tmdb_id
        const { data: byTmdb } = await serviceClient
          .from('movies')
          .select('id')
          .eq('tmdb_id', moviePayload.tmdb_id)
          .maybeSingle();
        existingMovie = byTmdb;
      }

      if (existingMovie) {
        // Update existing movie metadata
        const { data: movie, error: movieError } = await serviceClient
          .from('movies')
          .update(moviePayload)
          .eq('id', existingMovie.id)
          .select('id')
          .single();

        if (movieError || !movie) {
          console.error('movies update error in PATCH', movieError);
          return NextResponse.json({ error: 'Failed to update movie metadata' }, { status: 500 });
        }
        resolvedMovieId = movie.id;
      } else {
        // Insert new movie (re-selects the existing row if a concurrent insert won)
        const insertedId = await insertMovieOrGetExisting(serviceClient, { ...moviePayload });
        if (!insertedId) {
          return NextResponse.json({ error: 'Failed to save movie metadata' }, { status: 500 });
        }
        resolvedMovieId = insertedId;
      }
    } else {
      // Manual entry (no omdbId)
      const normalised = finalTitle.trim();

      // Check if there is an existing movie row with this normalized title
      const { data: existingMovie } = await serviceClient
        .from('movies')
        .select('id')
        .ilike('title', escapeLike(normalised))
        .limit(1);

      if (existingMovie?.[0]) {
        resolvedMovieId = existingMovie[0].id;
      } else {
        // Create a new movie row since it doesn't exist
        const insertPayload: MoviePayload = {
          title: normalised,
        };

        // Try searching TMDB with manual title to get backdrop + cast!
        const tmdbData = await enrichFromTmdb(normalised, undefined, mediaType, null);
        if (tmdbData.tmdb_id) {
          Object.assign(insertPayload, {
            tmdb_id:      tmdbData.tmdb_id,
            backdrop_url: tmdbData.backdrop_url,
            cast_list:    tmdbData.cast_list,
            media_type:   tmdbData.media_type || mediaType,
          });
          if (tmdbData.poster_url) {
            insertPayload.poster_url = tmdbData.poster_url;
          }
        }

        // Check if tmdb_id already exists to prevent unique key violation
        let manualExisting = null;
        if (insertPayload.tmdb_id) {
          const { data: byTmdb } = await serviceClient
            .from('movies')
            .select('id')
            .eq('tmdb_id', insertPayload.tmdb_id)
            .maybeSingle();
          manualExisting = byTmdb;
        }

        if (manualExisting) {
          // Update it
          const { data: movie, error: movieError } = await serviceClient
            .from('movies')
            .update(insertPayload)
            .eq('id', manualExisting.id)
            .select('id')
            .single();

          if (movieError || !movie) {
            console.error('movies update error in PATCH', movieError);
            return NextResponse.json({ error: 'Failed to update manual movie' }, { status: 500 });
          }
          resolvedMovieId = movie.id;
        } else {
          // Insert it (re-selects the existing row if a concurrent insert won)
          const insertedId = await insertMovieOrGetExisting(serviceClient, { ...insertPayload });
          if (!insertedId) {
            return NextResponse.json({ error: 'Failed to save manual movie' }, { status: 500 });
          }
          resolvedMovieId = insertedId;
        }
      }
    }
  }

  // Check for duplicate entry if movie_id changed
  if (resolvedMovieId !== existing.movie_id) {
    const { data: duplicateEntry } = await supabase
      .from('entries')
      .select('id')
      .eq('user_id', user.id)
      .eq('movie_id', resolvedMovieId)
      .neq('id', id)
      .limit(1);

    if (duplicateEntry?.[0]) {
      return NextResponse.json(
        { error: 'You already have this movie in your vault.' },
        { status: 409 }
      );
    }
  }

  // Check if score fields were submitted in the body
  const hasScoreUpdate = [
    'atmosphere', 'story', 'characters', 'pacing',
    'visuals', 'thrill', 'sound', 'impact', 'bonus'
  ].some(k => k in body);

  const updatePayload: Record<string, unknown> = {};

  if (resolvedMovieId) {
    updatePayload.movie_id = resolvedMovieId;
  }
  if (body.subgenre !== undefined) {
    updatePayload.subgenre = body.subgenre;
  }
  if (body.secondaryTag !== undefined) {
    updatePayload.secondary_tag = body.secondaryTag || null;
  }
  if (body.recommend !== undefined) {
    updatePayload.recommend = body.recommend || null;
  }
  if (body.notes !== undefined) {
    updatePayload.notes = body.notes ? String(body.notes).trim().slice(0, 500) : null;
  }
  if (body.custom_tags !== undefined) {
    updatePayload.custom_tags = cleanTags ?? [];
  }
  if (body.must_watch !== undefined && user.id === OWNER_ID) {
    updatePayload.must_watch = !!body.must_watch;
  }

  if (hasScoreUpdate) {
    const total = computeTotal({
      atmosphere: body.atmosphere ?? existingEntry.atmosphere ?? '',
      story:      body.story      ?? existingEntry.story      ?? '',
      characters: body.characters ?? existingEntry.characters ?? '',
      pacing:     body.pacing     ?? existingEntry.pacing     ?? '',
      visuals:    body.visuals    ?? existingEntry.visuals    ?? '',
      thrill:     body.thrill     ?? existingEntry.thrill     ?? '',
      sound:      body.sound      ?? existingEntry.sound      ?? '',
      impact:     body.impact     ?? existingEntry.impact     ?? '',
      bonus:      (body.bonus !== undefined && body.bonus !== null
                    ? Number(body.bonus)
                    : existingEntry.bonus ?? 0) as 0 | 1,
    });

    updatePayload.atmosphere = body.atmosphere !== undefined ? (body.atmosphere !== '' ? body.atmosphere : null) : existingEntry.atmosphere;
    updatePayload.story      = body.story      !== undefined ? (body.story      !== '' ? body.story      : null) : existingEntry.story;
    updatePayload.characters = body.characters !== undefined ? (body.characters !== '' ? body.characters : null) : existingEntry.characters;
    updatePayload.pacing     = body.pacing     !== undefined ? (body.pacing     !== '' ? body.pacing     : null) : existingEntry.pacing;
    updatePayload.visuals    = body.visuals    !== undefined ? (body.visuals    !== '' ? body.visuals    : null) : existingEntry.visuals;
    updatePayload.thrill     = body.thrill     !== undefined ? (body.thrill     !== '' ? body.thrill     : null) : existingEntry.thrill;
    updatePayload.sound      = body.sound      !== undefined ? (body.sound      !== '' ? body.sound      : null) : existingEntry.sound;
    updatePayload.impact     = body.impact     !== undefined ? (body.impact     !== '' ? body.impact     : null) : existingEntry.impact;
    updatePayload.bonus      = body.bonus      !== undefined ? Number(body.bonus ?? 0) : existingEntry.bonus;
    updatePayload.total      = total;
  }

  const { data, error } = await supabase
    .from('entries')
    .update(updatePayload)
    .eq('id', id)
    .select('*, movie:movies (*)')
    .single();

  if (error?.code === '23505') {
    return NextResponse.json({ error: 'You already have this movie in your vault.' }, { status: 409 });
  }

  if (error || !data) {
    console.error('PATCH /api/movies/[id] error', error);
    return NextResponse.json({ error: 'Failed to update entry' }, { status: 500 });
  }

  if (user.id === OWNER_ID) {
    // @ts-expect-error - Next.js 16 revalidateTag requires 2 arguments but tag only needs 1 here
    revalidateTag('owner-entries');
  }

  revalidatePath('/', 'layout');
  return NextResponse.json({ success: true, entry: data });
}

// ── DELETE /api/movies/[id] ───────────────────────────────────────────────────
export async function DELETE(req: NextRequest, { params }: Params) {
  const ip = getClientIp(req);
  if (!rateLimit(ip, 30, 60_000, 'DELETE /api/movies/[id]')) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const { id }   = await params;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: existing, error: fetchError } = await supabase
    .from('entries')
    .select('user_id')
    .eq('id', id)
    .single();

  if (fetchError || !existing) {
    return NextResponse.json({ error: 'Entry not found' }, { status: 404 });
  }

  const guard = guardOwnerEntry(user.id, existing.user_id);
  if (guard) return guard;

  const { error } = await supabase
    .from('entries')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    console.error('DELETE /api/movies/[id] error', error);
    return NextResponse.json({ error: 'Failed to delete entry' }, { status: 500 });
  }

  if (user.id === OWNER_ID) {
    // @ts-expect-error - Next.js 16 revalidateTag requires 2 arguments but tag only needs 1 here
    revalidateTag('owner-entries');
  }

  revalidatePath('/', 'layout');
  return NextResponse.json({ success: true });
}
