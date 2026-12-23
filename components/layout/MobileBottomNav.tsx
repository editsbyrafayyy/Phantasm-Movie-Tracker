'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Plus, Skull } from 'lucide-react';
import { HauntedHouse, Coffin, WatchingEye, Gravestone, SkeletonKey, type IconComponent } from '@/components/ui/HorrorIcons';
import { setHint } from '@/lib/visitorHints';
import { useAuth } from '@/components/layout/AuthProvider';


interface Tab { href: string; label: string; icon: IconComponent; primary?: boolean }

// Max 5 tabs. Profile lives in the avatar menu (StreamRail).
const MEMBER_TABS: Tab[] = [
  { href: '/',          label: 'Home',        icon: HauntedHouse },
  { href: '/vault',     label: 'Vault',       icon: Coffin },
  { href: '/add',       label: 'Log Film',    icon: Plus, primary: true },
  { href: '/watchlist', label: 'Watch Later', icon: Gravestone },
  { href: '/stream',    label: 'Stream',      icon: WatchingEye },
];

const GUEST_TABS: Tab[] = [
  { href: '/',       label: 'Home',    icon: HauntedHouse },
  { href: '/vault',  label: 'Vault',   icon: Coffin },
  { href: '/taste',  label: 'Taste',   icon: Skull },
  { href: '/login',  label: 'Sign in', icon: SkeletonKey },
];

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { user, loading } = useAuth();

  // Persist the hint once auth has resolved.
  useEffect(() => {
    if (loading) return;
    setHint('member', !!user);
    if (!user) setHint('friend', false);
  }, [user, loading]);

  // Scrolling down through a page, the bar steps out of the way; any scroll up brings it back.
  // It stays put near the top or the end of the page, and whenever a bar of actions sits on it.
  const [tucked, setTucked] = useState<string | null>(null);   // the page it was tucked on
  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const read = () => {
      frame = 0;
      const y = window.scrollY;
      const dy = y - last;
      if (Math.abs(dy) < 8) return;
      last = y;
      const nearEnd = y + window.innerHeight >= document.documentElement.scrollHeight - 120;
      const barOnIt = document.querySelector('.form-submit-bar, .edit-bar, .vault-bulk-bar, .tonight-bar, .update-bar, .hold-hint, .install-tip');
      setTucked(dy > 0 && y > 160 && !nearEnd && !barOnIt ? window.location.pathname : null);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); };
  }, []);
  // A new page always starts with the bar showing.
  const isTucked = tucked !== null && tucked === pathname;

  // Until we know, both sets are here and CSS shows the one this browser had last time.
  const tabs = [
    ...(loading || user ? MEMBER_TABS.map(t => ({ ...t, only: 'for-member' })) : []),
    ...(loading || !user ? GUEST_TABS.map(t => ({ ...t, only: 'for-guest' })) : []),
  ];

  function isActive(path: string) {
    if (path === '/') return pathname === '/';
    return pathname === path || pathname.startsWith(`${path}/`);
  }

  return (
    <nav className={`mobile-bottom-nav${isTucked ? ' is-tucked' : ''}`} aria-label="Primary">
      {tabs.map(({ href, label, icon: Icon, primary, only }) => {
        const active = isActive(href);
        return (
          <Link
            key={`${only}${href}`}
            href={href}
            className={`mobile-bottom-nav-link${primary ? ' mobile-bottom-nav-add' : ''}${active ? ' active' : ''}${loading ? ` ${only}` : ''}`}
            aria-current={active ? 'page' : undefined}
            onClick={e => {
              // Already here: a second tap goes back to the top instead of reloading the page.
              if (pathname !== href || e.metaKey || e.ctrlKey) return;
              e.preventDefault();
              const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
              window.scrollTo({ top: 0, behavior: reduce ? 'instant' : 'smooth' });
            }}
          >
            {primary ? (
              <span className="mobile-nav-add-icon" aria-hidden="true"><Icon size={16} /></span>
            ) : (
              <Icon size={20} aria-hidden="true" />
            )}
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
