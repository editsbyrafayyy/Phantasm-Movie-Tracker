import { NextResponse } from 'next/server';
import { getOwnerEntries } from '@/lib/data';
import { matchesSearch, toSearchHit } from '@/lib/homeCards';
import { getClientIp, rateLimit } from '@/lib/ratelimit';

/**
 * GET /api/vault-search?q=
 * Searches the owner's public vault (title, director, cast, subgenre, tags, notes), so the
 * home page doesn't have to ship every cast list to the browser.
 */
export async function GET(req: Request) {
  if (!rateLimit(getClientIp(req), 120, 60_000, 'vault-search')) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }
  const q = (new URL(req.url).searchParams.get('q') ?? '').trim().toLowerCase().slice(0, 80);
  if (!q) return NextResponse.json([]);
  try {
    const entries = await getOwnerEntries();
    return NextResponse.json(
      entries.filter(e => e.movie && matchesSearch(e, q)).map(toSearchHit),
      { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300' } },
    );
  } catch (error) {
    console.error('GET /api/vault-search error', error);
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}
