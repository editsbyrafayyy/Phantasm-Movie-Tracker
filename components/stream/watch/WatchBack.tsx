'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { cameFromApp } from '@/lib/flight';

/**
 * Back to wherever you came from inside the app. Opened from outside (a shared link, the home
 * screen), there's nothing to go back to, so it goes to the film's own page instead.
 */
export default function WatchBack({ href }: { href: string }) {
  const router = useRouter();
  return (
    <Link
      href={href}
      className="vdetail-back watch-back"
      onClick={e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        if (cameFromApp()) { e.preventDefault(); router.back(); }
      }}
    >
      <ArrowLeft size={16} aria-hidden="true" />
      Back
    </Link>
  );
}
