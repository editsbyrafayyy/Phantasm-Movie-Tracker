import { NextResponse } from 'next/server';
import { getOwnerEntries } from '@/lib/data';
import { searchFields, toSearchHit } from '@/lib/homeCards';
import { search } from '@/lib/search';
import { getClientIp, rateLimit } from '@/lib/ratelimit';

/**
 * GET /api/vault-search?q=
 * Searches the owner's public vault (title, director, cast, subgenre, tags, notes), best match
 * first and forgiving of typos, so the home page doesn't have to ship every cast list to the browser.
 */
export async function GET(req: Request) {
  if (!rateLimit(getClientIp(req), 120, 60_000, 'vault-search')) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }
  const q = (new URL(req.url).searchParams.get('q') ?? '').trim().slice(0, 80);
  if (!q) return NextResponse.json([]);
  try {
    const entries = await getOwnerEntries();
    return NextResponse.json(
      search(entries.filter(e => e.movie), q, searchFields).map(toSearchHit),
      { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300' } },
    );
  } catch (error) {
    console.error('GET /api/vault-search error', error);
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}
