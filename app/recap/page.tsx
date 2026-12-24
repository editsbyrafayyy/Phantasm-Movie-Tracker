import type { Metadata } from 'next';
import Link from 'next/link';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getOwnerEntries } from '@/lib/data';
import { computeRecap, recapYears } from '@/lib/recap';
import RecapStories from '@/components/recap/RecapStories';
import type { Entry } from '@/lib/types';

const OWNER = process.env.NEXT_PUBLIC_OWNER_USERNAME ?? 'Rafayyy';

export const metadata: Metadata = {
  title: 'Your year in horror — Phantasm',
};

// Only what the recap reads.
const ENTRY_FIELDS = 'id, subgenre, recommend, total, created_at, movie:movies (title, poster_url, runtime_min, year, director, media_type)';

interface Props { searchParams: Promise<{ year?: string; of?: string }> }

/**
 * A year of horror as a few swipeable cards. Signed in: your own vault (through RLS).
 * Guests, or `?of=owner`: the owner's public showcase.
 */
export default async function RecapPage({ searchParams }: Props) {
  const params = await searchParams;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  const ownerView = !user || params.of === 'owner';

  let entries: Entry[];
  if (ownerView) {
    entries = (await getOwnerEntries()) as unknown as Entry[];
  } else {
    const { data } = await supabase.from('entries').select(ENTRY_FIELDS).eq('user_id', user.id);
    entries = (data ?? []) as unknown as Entry[];
  }

  const years = recapYears(entries);
  const asked = Number(params.year);
  const year = years.includes(asked) ? asked : years[0];
  const recap = year ? computeRecap(entries, year) : null;
  const whose = ownerView && user?.id !== process.env.OWNER_USER_ID ? `${OWNER}’s` : 'Your';

  if (!recap) {
    return (
      <div className="page-container recap-page">
        <div className="empty-state">
          <p className="empty-state-title">No year to look back on yet</p>
          <p className="empty-state-body">Log three films in a year and your recap shows up here.</p>
          <div className="empty-state-actions"><Link href="/add" className="btn-primary">Log a film</Link></div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container recap-page">
      <h1 className="sr-only">{whose} {recap.year} in horror</h1>
      <RecapStories
        key={recap.year}
        recap={recap}
        whose={whose}
        years={years}
        of={ownerView && user ? 'owner' : undefined}
        vaultHref={ownerView && user ? '/vault?of=owner' : '/vault'}
      />
    </div>
  );
}
