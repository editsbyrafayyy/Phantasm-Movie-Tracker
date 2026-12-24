'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Gauge, Plus, Search, Skull } from 'lucide-react';
import {
  HauntedHouse, HauntedHouseFilled, Coffin, CoffinFilled, WatchingEye, WatchingEyeFilled,
  Gravestone, GravestoneFilled, SkeletonKey, type IconComponent,
} from '@/components/ui/HorrorIcons';
import ActionSheet from '@/components/ui/ActionSheet';
import { OPEN_SEARCH } from '@/components/layout/SearchButton';
import { setHint } from '@/lib/visitorHints';
import { useAuth } from '@/components/layout/AuthProvider';

interface Tab { href: string; label: string; icon: IconComponent; filled?: IconComponent; primary?: boolean }

// Max 5 tabs. Profile lives in the avatar menu (StreamRail).
const MEMBER_TABS: Tab[] = [
  { href: '/',          label: 'Home',        icon: HauntedHouse, filled: HauntedHouseFilled },
  { href: '/vault',     label: 'Vault',       icon: Coffin,       filled: CoffinFilled },
  { href: '/add',       label: 'Log a film',  icon: Plus,         primary: true },
  { href: '/watchlist', label: 'Watch Later', icon: Gravestone,   filled: GravestoneFilled },
  { href: '/stream',    label: 'Stream',      icon: WatchingEye,  filled: WatchingEyeFilled },
];

const GUEST_TABS: Tab[] = [
  { href: '/',       label: 'Home',    icon: HauntedHouse, filled: HauntedHouseFilled },
  { href: '/vault',  label: 'Vault',   icon: Coffin,       filled: CoffinFilled },
  { href: '/taste',  label: 'Taste',   icon: Skull },
  { href: '/login',  label: 'Sign in', icon: SkeletonKey },
];

/** Pressing and holding the red button this long opens its quick actions. */
const HOLD_MS = 420;

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const nav = useRef<HTMLElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const shownOnce = useRef(false);
  const lastActive = useRef<string | null>(null);
  const hold = useRef(0);
  const [quick, setQuick] = useState(false);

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

  // The marker glides to the current tab, and that tab's icon plays its one-off as it arrives.
  useEffect(() => {
    const bar = nav.current, line = marker.current;
    if (!bar || !line) return;
    const place = (animate: boolean) => {
      const tab = [...bar.querySelectorAll<HTMLElement>('.mobile-bottom-nav-link.active')].find(t => t.offsetParent !== null);
      if (!tab) { line.style.opacity = '0'; return null; }
      line.style.transition = animate && shownOnce.current ? '' : 'none';
      line.style.transform = `translateX(${tab.offsetLeft + tab.offsetWidth / 2}px)`;
      line.style.opacity = '1';
      if (!animate || !shownOnce.current) { void line.offsetWidth; line.style.transition = ''; }
      shownOnce.current = true;
      return tab;
    };
    const tab = place(true);
    const href = tab?.getAttribute('href') ?? null;
    let timer = 0;
    if (tab && href !== lastActive.current && lastActive.current !== null) {
      tab.classList.remove('just'); void tab.offsetWidth; tab.classList.add('just');
      timer = window.setTimeout(() => tab.classList.remove('just'), 1300);
    }
    lastActive.current = href ?? '';
    const onResize = () => place(false);
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); clearTimeout(timer); };
  }, [pathname, user, loading]);

  // The red button: a tap logs a film; press and hold for the quick actions.
  // The sheet opens under the finger, so the click that ends the hold is swallowed: otherwise
  // lifting the finger would close the sheet again, or pick whichever action is under it.
  const startHold = (e: ReactPointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    clearTimeout(hold.current);
    hold.current = window.setTimeout(() => {
      const eat = (ev: MouseEvent) => { ev.preventDefault(); ev.stopPropagation(); };
      window.addEventListener('click', eat, { capture: true, once: true });
      const done = () => setTimeout(() => window.removeEventListener('click', eat, { capture: true }), 400);
      window.addEventListener('pointerup', done, { capture: true, once: true });
      window.addEventListener('pointercancel', done, { capture: true, once: true });
      navigator.vibrate?.(8);
      setQuick(true);
    }, HOLD_MS);
  };
  const stopHold = () => clearTimeout(hold.current);

  return (
    <>
      <nav ref={nav} className={`mobile-bottom-nav${isTucked ? ' is-tucked' : ''}`} aria-label="Primary">
        <div className="mbn-bar" aria-hidden="true">
          <span className="mbn-bar-side" />
          {(loading || user) && (
            <span className={`mbn-bar-notch${loading ? ' for-member' : ''}`}>
              <svg viewBox="0 0 98 40" preserveAspectRatio="none">
                <path className="mbn-fill" d="M0 0C7 0 9 3 11 8 16 27 31 38 49 38S82 27 87 8C89 3 91 0 98 0V40H0Z" />
                <path className="mbn-edge" d="M0 .5C7 .5 9 3 11 8 16 27 31 38 49 38S82 27 87 8C89 3 91 .5 98 .5" />
              </svg>
            </span>
          )}
          {(loading || !user) && <span className={`mbn-bar-flat${loading ? ' for-guest' : ''}`} />}
          <span className="mbn-bar-side" />
        </div>

        {tabs.map(({ href, label, icon: Icon, filled: Filled, primary, only }) => {
          const active = isActive(href);
          const hint = loading ? ` ${only}` : '';
          const scrollUp = (e: React.MouseEvent) => {
            // Already here: a second tap goes back to the top instead of reloading the page.
            if (pathname !== href || e.metaKey || e.ctrlKey) return;
            e.preventDefault();
            const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            window.scrollTo({ top: 0, behavior: reduce ? 'instant' : 'smooth' });
          };
          if (primary) {
            return (
              <div key={`${only}${href}`} className={`mbn-centre${hint}`}>
                <Link
                  href={href}
                  className={`mbn-fab${active ? ' is-active' : ''}`}
                  aria-label={label}
                  aria-current={active ? 'page' : undefined}
                  onPointerDown={startHold}
                  onPointerUp={stopHold}
                  onPointerLeave={stopHold}
                  onPointerCancel={stopHold}
                  onContextMenu={e => { e.preventDefault(); stopHold(); setQuick(true); }}
                  onClick={scrollUp}
                >
                  <Plus strokeWidth={2.4} aria-hidden="true" />
                </Link>
              </div>
            );
          }
          return (
            <Link
              key={`${only}${href}`}
              href={href}
              className={`mobile-bottom-nav-link${active ? ' active' : ''}${hint}`}
              aria-current={active ? 'page' : undefined}
              onClick={scrollUp}
            >
              <span className="mbn-icon" aria-hidden="true">
                <Icon size={24} className="mbn-off" />
                {Filled && <Filled size={24} className="mbn-on" />}
              </span>
              <span>{label}</span>
            </Link>
          );
        })}

        <span ref={marker} className="mbn-marker" aria-hidden="true" />
      </nav>

      {quick && (
        <ActionSheet
          title="Quick actions"
          actions={[
            { label: 'Log a film',  href: '/add',        icon: <Plus size={18} aria-hidden="true" /> },
            { label: 'Score films', href: '/vault/rate', icon: <Gauge size={18} aria-hidden="true" /> },
            { label: 'Search',      icon: <Search size={18} aria-hidden="true" />, onSelect: () => window.dispatchEvent(new Event(OPEN_SEARCH)) },
          ]}
          onClose={() => setQuick(false)}
        />
      )}
    </>
  );
}
