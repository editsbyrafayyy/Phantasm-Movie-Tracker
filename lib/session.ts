import { cache } from 'react';
import { createServerSupabaseClient } from '@/lib/supabase/server';

/**
 * The signed-in user, verified with Supabase once per page render however many server
 * components ask. (proxy.ts does its own check before the page runs.)
 */
export const getSessionUser = cache(async () => {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
});
