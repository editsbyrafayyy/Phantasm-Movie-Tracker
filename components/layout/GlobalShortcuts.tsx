'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/layout/AuthProvider';
import { OPEN_SEARCH } from './SearchButton';

// Modal bodies load on first open so they stay out of every page's initial bundle.
const CommandPaletteModal    = dynamic(() => import('./CommandPaletteModal'), { ssr: false });
const KeyboardShortcutsModal = dynamic(() => import('./KeyboardShortcutsModal'), { ssr: false });

/** Opens roulette on the home page, or navigates there with a flag the trigger reads. */
export function openRoulette(push: (href: string) => void) {
  const trigger = document.querySelector<HTMLButtonElement>('[data-action="roulette"]');
  if (trigger) trigger.click();
  else push('/?roulette=1');
}

function isTypingTarget(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

/** Global keyboard shortcuts + the command palette and shortcuts help dialogs. */
export default function GlobalShortcuts() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const closePalette = useCallback(() => setPaletteOpen(false), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);
  const shuffle = useCallback(() => openRoulette(href => router.push(href)), [router]);

  useEffect(() => {
    let lastKey = '';
    let lastKeyTime = 0;

    function onKeyDown(e: KeyboardEvent) {
      // Ctrl/Cmd+K works everywhere, including inside inputs.
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setHelpOpen(false);
        setPaletteOpen(o => !o);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;

      if (e.key === '?') {
        e.preventDefault();
        setPaletteOpen(false);
        setHelpOpen(o => !o);
        return;
      }

      // Single-key shortcuts are inert while any dialog is open.
      if (document.querySelector('[role="dialog"]')) return;

      // "/" searches, as it does on most sites.
      if (e.key === '/') {
        e.preventDefault();
        setPaletteOpen(true);
        return;
      }

      const key = e.key.toLowerCase();
      const now = Date.now();

      if (lastKey === 'g' && now - lastKeyTime < 800) {
        const dest: Record<string, string | undefined> = {
          h: '/',
          v: '/vault',
          s: user ? '/profile' : undefined,
        };
        lastKey = '';
        if (dest[key]) {
          e.preventDefault();
          router.push(dest[key]);
        }
        return;
      }

      if (key === 'r') {
        e.preventDefault();
        openRoulette(href => router.push(href));
        return;
      }

      lastKey = key;
      lastKeyTime = now;
    }

    function openSearch() {
      setHelpOpen(false);
      setPaletteOpen(true);
    }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(OPEN_SEARCH, openSearch);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(OPEN_SEARCH, openSearch);
    };
  }, [router, user]);

  // Tooltips ([data-tip]) hang below their button, centred. Near an edge of the window that
  // would cut them off, so as the pointer (or keyboard focus) arrives, check the room they
  // have and flip them above or slide them in from the edge.
  useEffect(() => {
    if (!window.matchMedia('(hover: hover)').matches) return;
    const fit = (target: EventTarget | null, from: EventTarget | null) => {
      const el = (target as Element | null)?.closest?.<HTMLElement>('[data-tip]');
      if (!el || (from instanceof Node && el.contains(from))) return;
      const tip = getComputedStyle(el, '::after');
      const w = (parseFloat(tip.width) || 0) + 4;
      const h = (parseFloat(tip.height) || 26) + 4;
      const r = el.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      if (el.dataset.tipAlign !== 'end') {
        const left = r.left + r.width / 2 - w / 2;
        if (left < 8) el.dataset.tipX = 'start';
        else if (left + w > vw - 8) el.dataset.tipX = 'end';
        else delete el.dataset.tipX;
      }
      if (r.bottom + 8 + h > window.innerHeight - 8) el.dataset.tipY = 'above';
      else delete el.dataset.tipY;
    };
    const over = (e: PointerEvent) => fit(e.target, e.relatedTarget);
    const focus = (e: FocusEvent) => fit(e.target, null);
    document.addEventListener('pointerover', over, { passive: true });
    document.addEventListener('focusin', focus);
    return () => { document.removeEventListener('pointerover', over); document.removeEventListener('focusin', focus); };
  }, []);

  return (
    <>
      {paletteOpen && <CommandPaletteModal onClose={closePalette} onShuffle={shuffle} />}
      {helpOpen && <KeyboardShortcutsModal onClose={closeHelp} signedIn={!!user} owner={profile?.role === 'owner'} />}
    </>
  );
}
