import { NextRequest, NextResponse } from 'next/server';
import { rateLimit, getClientIp } from '@/lib/ratelimit';
import { pickTrailer, type TmdbVideo } from '@/lib/trailer';

const TMDB_API_KEY = process.env.TMDB_API_KEY;
const POSITIVE_INT_RE = /^[1-9]\d{0,9}$/;

/** GET ?id=<tmdb id>&type=movie|tv → { key }: the YouTube id of the title's trailer, or null. */
export async function GET(req: NextRequest) {
  if (!TMDB_API_KEY) return NextResponse.json({ error: 'TMDB API Key missing' }, { status: 500 });

  const ip = getClientIp(req);
  if (!rateLimit(ip, 60, 60_000, 'GET /api/tmdb/trailer')) {
    return NextResponse.json(
      { error: 'Too many requests. Please slow down.' },
      { status: 429, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } },
    );
  }

  const id = req.nextUrl.searchParams.get('id') ?? '';
  const type = req.nextUrl.searchParams.get('type') === 'tv' ? 'tv' : 'movie';
  if (!POSITIVE_INT_RE.test(id)) return NextResponse.json({ error: 'Invalid id' }, { status: 400 });

  try {
    const res = await fetch(`https://api.themoviedb.org/3/${type}/${id}/videos?api_key=${TMDB_API_KEY}`, { next: { revalidate: 86400 } });
    if (!res.ok) return NextResponse.json({ key: null }, { status: res.status === 404 ? 404 : 502 });
    const data = await res.json() as { results?: TmdbVideo[] };
    return NextResponse.json({ key: pickTrailer(data.results) }, {
      headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' },
    });
  } catch (err) {
    console.error('[TMDB API] Error fetching trailer:', err);
    return NextResponse.json({ key: null }, { status: 500 });
  }
}
