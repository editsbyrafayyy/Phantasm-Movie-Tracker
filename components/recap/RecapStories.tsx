'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Copy, RotateCcw } from 'lucide-react';
import { RECOMMEND_COLOR, SUBGENRE_HEX } from '@/lib/config';
import type { Recap } from '@/lib/recap';
import Toast from '@/components/ui/Toast';
import { gridPosterUrl } from '@/components/vault/posterSrc';

interface Slide { key: string; glow: string; body: ReactNode }

interface RecapStoriesProps {
  recap:     Recap;
  /** "Your", or the owner's name for visitors. */
  whose:     string;
  years:     number[];
  of?:       string;
  vaultHref: string;
}

/**
 * The year as a short run of cards, one idea each. Tap the right of a card (or swipe left, or
 * press →) for the next, the left for the one before. Nothing moves on its own.
 */
export default function RecapStories({ recap, whose, years, of, vaultHref }: RecapStoriesProps) {
  const [at, setAt] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const you = whose === 'Your';

  const slides = useMemo<Slide[]>(() => {
    const s: Slide[] = [];
    s.push({
      key: 'intro', glow: '#e63232',
      body: (
        <>
          <p className="recap-kicker">{whose} year in horror</p>
          <p className="recap-huge">{recap.year}</p>
          <p className="recap-accent">in the dark</p>
          <p className="recap-line">{recap.logged} films logged. Tap to look back.</p>
        </>
      ),
    });
    s.push({
      key: 'count', glow: '#7a1616',
      body: (
        <>
          <p className="recap-kicker">{you ? 'You logged' : 'Logged'}</p>
          <p className="recap-huge">{recap.logged}</p>
          <p className="recap-accent">films</p>
          {recap.hours > 0 && <p className="recap-line">That&rsquo;s about <strong>{recap.hours} hours</strong> with the lights off.</p>}
          {recap.avgScore !== null && (
            <p className="recap-line">
              Average score <strong>{recap.avgScore}</strong>
              {recap.vsAllTime ? <> · {recap.vsAllTime > 0 ? `${recap.vsAllTime} above` : `${Math.abs(recap.vsAllTime)} below`} the all-time average</> : null}
            </p>
          )}
        </>
      ),
    });
    if (recap.topSubgenre) {
      s.push({
        key: 'genre', glow: SUBGENRE_HEX[recap.topSubgenre.name] ?? '#e63232',
        body: (
          <>
            <p className="recap-kicker">{you ? 'You lived in' : 'Most watched'}</p>
            <p className="recap-big">{recap.topSubgenre.name}</p>
            <p className="recap-line"><strong>{recap.topSubgenre.count} films</strong>, {recap.topSubgenre.share}% of the year.</p>
          </>
        ),
      });
    }
    if (recap.busiestMonth) {
      s.push({
        key: 'month', glow: '#b3541e',
        body: (
          <>
            <p className="recap-kicker">The busiest month</p>
            <p className="recap-big">{recap.busiestMonth.name}</p>
            <p className="recap-accent">was a bloodbath</p>
            <p className="recap-line"><strong>{recap.busiestMonth.count} films</strong> in one month.</p>
          </>
        ),
      });
    }
    if (recap.best) {
      const poster = gridPosterUrl(recap.best.poster);
      s.push({
        key: 'best', glow: '#e63232',
        body: (
          <>
            <p className="recap-kicker">Film of the year</p>
            {poster && (
              <span className="recap-poster">
                <Image src={poster} alt="" fill sizes="180px" />
              </span>
            )}
            <p className="recap-title">{recap.best.title}</p>
            <p className="recap-line"><strong className="recap-score">{recap.best.total}</strong> / 10{recap.best.year ? ` · ${recap.best.year}` : ''}</p>
          </>
        ),
      });
    }
    const peak = recap.verdicts.find(v => v.label === 'Peak')?.count ?? 0;
    const judged = recap.verdicts.reduce((n, v) => n + v.count, 0);
    if (judged > 0) {
      s.push({
        key: 'verdicts', glow: RECOMMEND_COLOR.Peak ?? '#e63232',
        body: (
          <>
            <p className="recap-kicker">The verdicts</p>
            <p className="recap-huge">{peak}</p>
            <p className="recap-accent">{peak === 1 ? 'film was Peak' : 'films were Peak'}</p>
            <span className="recap-stack" aria-hidden="true">
              {recap.verdicts.map(v => <span key={v.label} style={{ flexGrow: v.count, background: RECOMMEND_COLOR[v.label] }} />)}
            </span>
            <ul className="recap-legend">
              {recap.verdicts.map(v => (
                <li key={v.label}><span style={{ background: RECOMMEND_COLOR[v.label] }} />{v.label} <strong>{v.count}</strong></li>
              ))}
            </ul>
          </>
        ),
      });
    }
    if (recap.director) {
      s.push({
        key: 'director', glow: '#5a2a7a',
        body: (
          <>
            <p className="recap-kicker">{you ? 'You kept going back to' : 'The director of the year'}</p>
            <p className="recap-big">{recap.director.name}</p>
            <p className="recap-line"><strong>{recap.director.count} films</strong> this year.</p>
          </>
        ),
      });
    }
    if (recap.oldest) {
      s.push({
        key: 'oldest', glow: '#6b5a3a',
        body: (
          <>
            <p className="recap-kicker">The oldest one</p>
            <p className="recap-huge">{recap.oldest.year}</p>
            <p className="recap-title">{recap.oldest.title}</p>
            <p className="recap-line">{recap.year - (recap.oldest.year ?? recap.year)} years old, and still scary{recap.oldest.total > 0 ? <> · <strong>{recap.oldest.total}</strong> / 10</> : null}.</p>
          </>
        ),
      });
    }
    s.push({
      key: 'top', glow: '#e63232',
      body: (
        <>
          <p className="recap-kicker">{whose} {recap.year}</p>
          <p className="recap-big">Top five</p>
          {recap.top.length > 0 ? (
            <ol className="recap-top">
              {recap.top.map((f, i) => (
                <li key={f.id}>
                  <span className="recap-top-n">{i + 1}</span>
                  <Link href={`/vault/${f.id}`} className="recap-top-title">{f.title}</Link>
                  <span className="recap-top-score">{f.total}</span>
                </li>
              ))}
            </ol>
          ) : <p className="recap-line">Nothing scored yet this year.</p>}
          <div className="recap-actions">
            <Link href={vaultHref} className="btn-primary">Open the Vault</Link>
            <button type="button" className="btn-secondary" onClick={() => void copySummary()}><Copy size={16} aria-hidden="true" />Copy summary</button>
            <button type="button" className="btn-secondary recap-restart" aria-label="Start again" title="Start again" onClick={() => setAt(0)}><RotateCcw size={16} aria-hidden="true" /></button>
          </div>
        </>
      ),
    });
    return s;

    async function copySummary() {
      const lines = [
        `${whose} ${recap.year} in horror: ${recap.logged} films${recap.hours ? `, ${recap.hours} hours` : ''}.`,
        recap.topSubgenre && `Most watched: ${recap.topSubgenre.name}.`,
        recap.best && `Film of the year: ${recap.best.title} (${recap.best.total}/10).`,
        recap.top.length > 1 && `Top five: ${recap.top.map(f => f.title).join(', ')}.`,
      ].filter(Boolean).join('\n');
      try { await navigator.clipboard.writeText(lines); setToast('Summary copied'); }
      catch { setToast('Couldn’t copy the summary'); }
    }
  }, [recap, whose, you, vaultHref]);

  const last = slides.length - 1;
  const go = useCallback((step: number) => setAt(i => Math.max(0, Math.min(last, i + step))), [last]);

  // Arrow keys and space, anywhere on the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, [role="dialog"]')) return;
      if (e.key === 'ArrowRight' || (e.key === ' ' && !(e.target as HTMLElement).closest('a, button'))) { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  // Swipe sideways, or tap a side. Links and buttons on a card keep working.
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const onPointerDown = (e: React.PointerEvent) => { start.current = { x: e.clientX, y: e.clientY }; swiped.current = false; };
  const onPointerUp = (e: React.PointerEvent) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) { swiped.current = true; go(dx < 0 ? 1 : -1); }
  };
  const onClick = (e: React.MouseEvent) => {
    if (swiped.current) { swiped.current = false; return; }
    if ((e.target as HTMLElement).closest('a, button')) return;
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    go(e.clientX - rect.left < rect.width * 0.3 ? -1 : 1);
  };

  const slide = slides[at];
  return (
    <div className="recap">
      <div
        ref={box}
        className="recap-card"
        style={{ '--glow': slide.glow } as React.CSSProperties}
        role="group"
        aria-roledescription="carousel"
        aria-label={`${whose} ${recap.year} in horror`}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { start.current = null; }}
        onClick={onClick}
      >
        <div className="recap-progress" aria-hidden="true">
          {slides.map((s, i) => <span key={s.key} className={i <= at ? 'is-done' : undefined} />)}
        </div>
        <section key={slide.key} className="recap-slide" aria-roledescription="slide" aria-label={`${at + 1} of ${slides.length}`} aria-live="polite">
          {slide.body}
        </section>
        <button type="button" className="recap-nav is-prev" aria-label="Previous" disabled={at === 0} onClick={() => go(-1)}><ChevronLeft size={20} aria-hidden="true" /></button>
        <button type="button" className="recap-nav is-next" aria-label="Next" disabled={at === last} onClick={() => go(1)}><ChevronRight size={20} aria-hidden="true" /></button>
      </div>

      {years.length > 1 && (
        <nav className="recap-years" aria-label="Other years">
          {years.map(y => (
            <Link key={y} href={`/recap?year=${y}${of ? `&of=${of}` : ''}`} className={`recap-year${y === recap.year ? ' is-active' : ''}`} aria-current={y === recap.year ? 'page' : undefined}>{y}</Link>
          ))}
        </nav>
      )}
      {toast && <Toast message={toast} type={toast.startsWith('Couldn') ? 'error' : 'success'} onDismiss={() => setToast(null)} />}
    </div>
  );
}
