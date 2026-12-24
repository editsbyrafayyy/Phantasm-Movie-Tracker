import { SUBGENRES } from '@/lib/config';

/**
 * Where a bar on a stats chart leads: the Vault, filtered to the films it counts.
 * `of: 'owner'` is for Rafayyy's taste page (friends see two vaults; guests and the owner see theirs anyway).
 */
export function vaultLink(params: Record<string, string>, of?: string): string {
  return `/vault?${new URLSearchParams(of ? { of, ...params } : params)}`;
}

/** A subgenre the Vault can filter by, or nothing. */
export const subgenreLink = (name: string, of?: string) =>
  (SUBGENRES as readonly string[]).includes(name) ? vaultLink({ subgenre: name }, of) : undefined;

/** "1990s" → the Vault's 1990s; anything before 1980 is the Vault's "Pre-1980". */
export function decadeLink(label: string, of?: string) {
  const year = parseInt(label, 10);
  if (!Number.isFinite(year) || year > 2020) return undefined;
  return vaultLink({ decade: year < 1980 ? 'pre1980' : `${year}s` }, of);
}
