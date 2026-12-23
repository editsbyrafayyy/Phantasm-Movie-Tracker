import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase/server';
import { getOwnerEntries } from '@/lib/data';
import { relatedFilms } from '@/lib/related';
import MovieDetailV3 from '@/components/vault/MovieDetailV3';
import { scoresOf } from '@/lib/dial';
import type { Entry } from '@/lib/types';

type Props = { params: Promise<{ id: string }> };

const ENTRY_SELECT = '*, movie:movies (*)';
const RELATED_SELECT =
  'id, total, subgenre, secondary_tag, recommend, '
  + 'movie:movies (title, year, director, runtime_min, media_type, omdb_id, tmdb_id, poster_url, backdrop_url, cast_list)';

/**
 * Entry lookup by entry id, shared by generateMetadata and the page (deduped per request).
 * Service client so guests can view the owner's showcase; access is checked in the page.
 */
const getEntryById = cache(async (id: string): Promise<Entry | null> => {
  const { data } = await createServiceClient()
    .from('entries')
    .select(ENTRY_SELECT)
    .eq('id', id)
    .maybeSingle();
  return (data as Entry | null) ?? null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const entry = await getEntryById(id);
  return { title: `${entry?.movie?.title ?? 'Film detail'} — Phantasm` };
}

export default async function VaultEntryPage({ params }: Props) {
  const { id } = await params;
  const ownerId = process.env.OWNER_USER_ID;
  const supabase = createServiceClient();

  const [{ data: { user } }, byEntryId] = await Promise.all([
    createServerSupabaseClient().then(c => c.auth.getUser()),
    getEntryById(id),
  ]);

  let entry = byEntryId;
  if (!entry) {
    // Accessed by movie_id: prefer the signed-in user's own entry, then the owner's showcase entry.
    if (user?.id) {
      const { data } = await supabase
        .from('entries')
        .select(ENTRY_SELECT)
        .eq('movie_id', id)
        .eq('user_id', user.id)
        .maybeSingle();
      entry = (data as Entry | null) ?? null;
    }
    if (!entry && ownerId) {
      const { data } = await supabase
        .from('entries')
        .select(ENTRY_SELECT)
        .eq('movie_id', id)
        .eq('user_id', ownerId)
        .maybeSingle();
      entry = (data as Entry | null) ?? null;
    }
  }

  if (!entry) notFound();

  const sessionUserId = user?.id ?? null;
  const isSiteOwner = sessionUserId !== null && sessionUserId === ownerId;
  const isEntryOwner = sessionUserId !== null && sessionUserId === entry.user_id;
  const isOwnerEntry = !!ownerId && entry.user_id === ownerId;
  if (!isOwnerEntry && !isEntryOwner) notFound();

  // The rest of the vault this entry belongs to. Compared here, so only the results are sent.
  let vault: Entry[];
  if (isOwnerEntry) {
    vault = await getOwnerEntries();
  } else {
    const { data } = await supabase.from('entries').select(RELATED_SELECT).eq('user_id', entry.user_id);
    vault = (data ?? []) as unknown as Entry[];
  }
  const related = relatedFilms(entry, vault);

  // A member viewing the owner's film: link their own rating if they've logged it.
  let viewerEntry: { id: string; total: number | null; scores: (number | null)[] | null } | null = null;
  if (sessionUserId && !isEntryOwner) {
    const { data } = await supabase
      .from('entries')
      .select('id, total, atmosphere, story, characters, pacing, visuals, thrill, sound, impact')
      .eq('movie_id', entry.movie_id)
      .eq('user_id', sessionUserId)
      .maybeSingle();
    viewerEntry = data ? { id: data.id, total: data.total, scores: scoresOf(data) } : null;
  }

  // A friend's own film: set Rafayyy's rating of it beside theirs, if he has one.
  let ownerEntry: { id: string; total: number | null; scores: (number | null)[] | null } | null = null;
  if (isEntryOwner && !isOwnerEntry && ownerId) {
    const { data } = await supabase
      .from('entries')
      .select('id, total, atmosphere, story, characters, pacing, visuals, thrill, sound, impact')
      .eq('movie_id', entry.movie_id)
      .eq('user_id', ownerId)
      .maybeSingle();
    ownerEntry = data ? { id: data.id, total: data.total, scores: scoresOf(data) } : null;
  }

  return (
    <MovieDetailV3
      entry={entry}
      related={related}
      vaultOf={!user || isSiteOwner ? '' : isOwnerEntry ? 'of=owner&' : 'of=mine&'}
      isOwner={isEntryOwner}
      isSiteOwner={isSiteOwner}
      canStream={!!user}
      viewerEntry={viewerEntry}
      ownerEntry={ownerEntry}
    />
  );
}
