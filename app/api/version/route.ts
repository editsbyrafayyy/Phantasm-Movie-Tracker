import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** Which deployment is live, so open pages can tell when a newer one has shipped. Null locally. */
export function GET() {
  const id = process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? null;
  return NextResponse.json({ id }, { headers: { 'Cache-Control': 'no-store' } });
}
