'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

/** Whose shelves a signed-in friend is looking at. The search, filters and sort carry across. */
export default function VaultSwitch({ owner, showing }: { owner: string; showing: 'owner' | 'mine' }) {
  const params = useSearchParams();
  const to = (of: 'owner' | 'mine') => {
    const p = new URLSearchParams(params.toString());
    p.set('of', of);
    return `/vault?${p}`;
  };
  return (
    <nav className="vault-switch" aria-label="Whose vault" style={{ '--at': showing === 'owner' ? 0 : 1 } as React.CSSProperties}>
      <span className="vault-switch-pill" aria-hidden="true" />
      <Link href={to('owner')} aria-current={showing === 'owner' ? 'true' : undefined} scroll={false}>{owner}&rsquo;s</Link>
      <Link href={to('mine')} aria-current={showing === 'mine' ? 'true' : undefined} scroll={false}>Mine</Link>
    </nav>
  );
}
