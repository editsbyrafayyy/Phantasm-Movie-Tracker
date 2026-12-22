'use client';

import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { verdictColor } from './verdict';

export interface JumpTarget {
  key:     string;
  label:   string;
  count:   number;
  /** Index of the group's first film in the sorted list, so a jump can load that far. */
  start:   number;
  /** Stored verdict, for the dot's colour (verdict sort only). */
  verdict?: string | null;
}

/** The id a group's section carries, so the strip can find it. */
export const groupId = (key: string) => `vg-${key.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`;

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * An index of the headings below (Peak, Recommended, Skip, Garbage; or letters, decades…).
 * It sticks under the toolbar, shows which group you are in, and jumps to any of them,
 * loading the films in between first if they haven't been drawn yet.
 */
export default function VaultJumps({ targets, loaded, onNeed }: {
  targets: JumpTarget[];
  /** How many films are drawn so far. */
  loaded:  number;
  /** Ask for at least this many films to be drawn. */
  onNeed:  (count: number) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const [stuck, setStuck] = useState(false);
  const [active, setActive] = useState<string | null>(targets[0]?.key ?? null);
  const pending = useRef<string | null>(null);

  // Desktop: sit under the sticky toolbar, whatever its height (an active-filter row makes it taller).
  useEffect(() => {
    const strip = ref.current;
    const bar = strip?.previousElementSibling as HTMLElement | null;
    if (!strip || !bar) return;
    const ro = new ResizeObserver(() => strip.style.setProperty('--bar-h', `${bar.offsetHeight}px`));
    ro.observe(bar);
    return () => ro.disconnect();
  }, []);

  // Which group you're reading: the last heading that has passed under the strip.
  useEffect(() => {
    const strip = ref.current;
    if (!strip) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const box = strip.getBoundingClientRect();
      // Stuck: sitting exactly at its sticky offset, after some scrolling. The glass band shows then.
      setStuck(window.scrollY > 0 && box.top <= (parseFloat(getComputedStyle(strip).top) || 56) + 0.5);
      const line = box.bottom + 24;
      let current = targets[0]?.key ?? null;
      for (const t of targets) {
        const el = document.getElementById(groupId(t.key));
        if (!el) break;
        if (el.getBoundingClientRect().top <= line) current = t.key; else break;
      }
      if (!pending.current) setActive(current);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); };
  }, [targets]);

  // Keep the active button in view inside the strip (long letter indexes scroll sideways).
  useEffect(() => {
    const btn = ref.current?.querySelector<HTMLElement>('[aria-current="true"]');
    const row = btn?.parentElement;
    if (!btn || !row || row.scrollWidth <= row.clientWidth) return;
    const left = btn.offsetLeft - row.clientWidth / 2 + btn.offsetWidth / 2;
    row.scrollTo({ left, behavior: reduced() ? 'auto' : 'smooth' });
  }, [active]);

  const go = (t: JumpTarget) => {
    const strip = ref.current;
    if (!strip) return;
    pending.current = t.key;
    setActive(t.key);
    if (t.start >= loaded) onNeed(t.start + 24);
    let tries = 0;
    const land = () => {
      const el = document.getElementById(groupId(t.key));
      if (!el) {
        if (++tries < 120) requestAnimationFrame(land); else pending.current = null;
        return;
      }
      const top = parseFloat(getComputedStyle(strip).top) || 56;
      const y = el.getBoundingClientRect().top + window.scrollY - (top + strip.offsetHeight + 12);
      window.scrollTo({ top: Math.max(0, y), behavior: reduced() ? 'auto' : 'smooth' });
      // Let the scroll spy take over once the smooth scroll has settled.
      setTimeout(() => { pending.current = null; }, reduced() ? 0 : 700);
    };
    requestAnimationFrame(land);
  };

  // Phones: the toolbar doesn't stick, so the strip carries a way back to search and filters.
  const find = () => {
    const bar = ref.current?.previousElementSibling as HTMLElement | null;
    const input = document.querySelector<HTMLInputElement>('.vault-search');
    if (!bar) return;
    const y = bar.getBoundingClientRect().top + window.scrollY - 56 - 12;
    window.scrollTo({ top: Math.max(0, y), behavior: reduced() ? 'auto' : 'smooth' });
    // In the tap itself, so phones open the keyboard.
    input?.focus({ preventScroll: true });
  };

  return (
    <nav ref={ref} className={`vault-jumps${stuck ? ' is-stuck' : ''}`} aria-label="Jump to">
      <div className="vault-jumps-row">
        {targets.map(t => {
          const color = verdictColor(t.verdict);
          return (
            <button
              key={t.key}
              type="button"
              className="vault-jump"
              aria-current={active === t.key ? 'true' : undefined}
              style={color ? ({ '--jump': color } as React.CSSProperties) : undefined}
              onClick={() => go(t)}
            >
              {color && <span className="vault-jump-dot" aria-hidden="true" />}
              {t.label}
              <span className="vault-jump-count">{t.count}</span>
            </button>
          );
        })}
      </div>
      <button type="button" className="icon-btn vault-jumps-find" aria-label="Search and filter" onClick={find}>
        <Search size={18} aria-hidden="true" />
      </button>
    </nav>
  );
}
