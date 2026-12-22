import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isUnscored } from './rateTypes';

/** On Log a film: films already in your vault that still need a score, if there are any. */
export default async function RateBacklogLink() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from('entries').select('total').eq('user_id', user.id);
  const left = (data ?? []).filter(r => isUnscored(r.total as number | null)).length;
  if (!left) return null;
  return (
    <Link href="/vault/rate" className="add-backlog">
      Or score the {left} film{left === 1 ? '' : 's'} already in your vault without one
      <ArrowRight size={14} aria-hidden="true" />
    </Link>
  );
}
