'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown, Sparkles, X } from 'lucide-react';
import BonusToggle from '@/components/BonusToggle';
import FadeImage from '@/components/ui/FadeImage';
import { SCORE_FIELDS, computeTotal } from '@/lib/config';
import { cameFromApp } from '@/lib/flight';
import { formatRuntime } from '@/components/vault/format';
import { VERDICTS, VERDICT_SHORT, verdictColor } from '@/components/vault/verdict';
import ScoreTrack from './ScoreTrack';
import type { RateFilm, ScoreKey, Scores, Usual } from './rateTypes';

interface QuickRateProps {
  films:  RateFilm[];
  usual:  Usual;
  /** Films already scored, and all films, when the page loaded. */
  scored: number;
  total:  number;
  failed: boolean;
}

interface Saved { film: RateFilm; scores: Scores; bonus: boolean; verdict: string | null; total: number }

const ALL = 'all';

/**
 * Score the films you logged without one, one at a time: the film, a short synopsis to jog your
 * memory, and eight tracks you tap or drag. Save moves straight on to the next; Skip sends the film
 * to the back of the line. Saves go out in the background, so the next film is there at once.
 */
export default function QuickRate({ films, usual, scored, total, failed }: QuickRateProps) {
  const router = useRouter();
  const byId = useMemo(() => new Map(films.map(f => [f.id, f])), [films]);
  const [queue, setQueue] = useState(() => films.map(f => f.id));
  const [done, setDone] = useState<string[]>([]);
  const [filter, setFilter] = useState(ALL);
  const [scores, setScores] = useState<Scores>({});
  const [bonus, setBonus] = useState(false);
  const [verdict, setVerdict] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [plotOpen, setPlotOpen] = useState(false);
  /** The synopsis runs past its lines (measured, so "More" only shows when something's hidden). */
  const [plotCut, setPlotCut] = useState(false);
  const plotRef = useRef<HTMLButtonElement>(null);
  const [turn, setTurn] = useState({ n: 0, dir: 'next' as 'next' | 'back' });
  const [saved, setSaved] = useState<Saved | null>(null);
  const [error, setError] = useState<string | null>(null);

  const doneSet = useMemo(() => new Set(done), [done]);
  const left = queue.filter(id => !doneSet.has(id));
  const shown = filter === ALL ? left : left.filter(id => byId.get(id)?.verdict === filter);
  const film = shown.length ? byId.get(shown[0])! : null;
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const id of left) { const v = byId.get(id)?.verdict ?? ''; c[v] = (c[v] ?? 0) + 1; }
    return c;
  }, [left, byId]);

  const theVerdict = verdict ?? film?.verdict ?? null;
  const preset = theVerdict ? usual[theVerdict] : undefined;
  const filled = SCORE_FIELDS.filter(f => typeof scores[f.key] === 'number').length;
  const complete = filled === SCORE_FIELDS.length;
  const sum = computeTotal({
    ...(Object.fromEntries(SCORE_FIELDS.map(f => [f.key, scores[f.key] ?? ''])) as Record<ScoreKey, number | ''>),
    bonus: bonus ? 1 : 0,
  });

  // A fresh film: clear the form and bring its title back into view.
  const turnTo = (dir: 'next' | 'back', next?: Partial<Saved>) => {
    setScores(next?.scores ?? {});
    setBonus(next?.bonus ?? false);
    setVerdict(next?.verdict ?? null);
    setPicking(false);
    setPlotOpen(false);
    setTurn(t => ({ n: t.n + 1, dir }));
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const patch = (id: string, body: Record<string, unknown>) =>
    fetch(`/api/movies/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(r => { if (!r.ok) throw new Error(String(r.status)); });

  const save = () => {
    if (!film || !complete) return;
    const entry: Saved = { film, scores, bonus, verdict: theVerdict, total: sum };
    setDone(d => [...d, film.id]);
    setSaved(entry);
    setError(null);
    turnTo('next');
    patch(film.id, { ...scores, bonus: bonus ? 1 : 0, ...(theVerdict ? { recommend: theVerdict } : {}) }).catch(() => {
      setDone(d => d.filter(id => id !== film.id));
      setQueue(q => [film.id, ...q.filter(id => id !== film.id)]);
      setSaved(s => (s?.film.id === film.id ? null : s));
      setError(`“${film.title}” didn’t save. It’s back at the front.`);
    });
  };

  const skip = () => {
    if (!film) return;
    setQueue(q => [...q.filter(id => id !== film.id), film.id]);
    turnTo('next');
  };

  // Undo the last save: the film comes back with the scores you gave it, unsaved.
  const undo = () => {
    if (!saved) return;
    const { film: was } = saved;
    setDone(d => d.filter(id => id !== was.id));
    setQueue(q => [was.id, ...q.filter(id => id !== was.id)]);
    if (filter !== ALL && was.verdict !== filter) setFilter(ALL);
    turnTo('back', { scores: saved.scores, bonus: saved.bonus, verdict: saved.verdict === was.verdict ? null : saved.verdict });
    setSaved(null);
    patch(was.id, {
      ...Object.fromEntries(SCORE_FIELDS.map(f => [f.key, ''])), bonus: 0,
      ...(was.verdict ? { recommend: was.verdict } : {}),
    }).catch(() => setError(`Couldn’t undo “${was.title}”. Its score is still saved.`));
  };

  // The saved note stays a few seconds, long enough to undo.
  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(null), 6000);
    return () => clearTimeout(t);
  }, [saved]);

  // Enter saves once all eight are in.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.defaultPrevented || (e.target as Element).closest('button, a, input, textarea')) return;
      if (complete) { e.preventDefault(); save(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Warm the next poster so it's there when you move on.
  const nextPoster = shown.length > 1 ? byId.get(shown[1])?.poster : null;
  useEffect(() => {
    if (!nextPoster) return;
    const img = new Image();
    img.src = nextPoster;
  }, [nextPoster]);

  const close = (e: React.MouseEvent) => {
    if (cameFromApp()) { e.preventDefault(); router.back(); }
  };

  const nowScored = scored + done.length;
  const chips = [ALL, ...VERDICTS.filter(v => counts[v])];
  const meta = film ? [film.year, film.director, formatRuntime(film.runtime)].filter(Boolean).join(' · ') : '';

  useEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (el.classList.contains('is-clamped')) setPlotCut(el.scrollHeight > el.clientHeight + 2);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [film?.id]);

  return (
    <div className="quick-rate">
      <header className="qr-head">
        <Link href="/vault" className="icon-btn qr-close" aria-label="Close" onClick={close}>
          <X size={20} aria-hidden="true" />
        </Link>
        <h1 className="qr-heading">Score <em className="page-header-accent">the backlog</em></h1>
        <span className="qr-left" aria-live="polite">{left.length ? `${left.length} left` : 'Done'}</span>
        <span className="qr-progress" style={{ '--p': total ? nowScored / total : 1 } as React.CSSProperties} role="progressbar" aria-label="Films scored" aria-valuemin={0} aria-valuemax={total} aria-valuenow={nowScored} />
      </header>

      {left.length > 0 && chips.length > 2 && (
        <div className="qr-chips" role="group" aria-label="Show films by verdict">
          {chips.map(v => (
            <button
              key={v}
              type="button"
              className={`chip${filter === v ? ' is-active' : ''}`}
              aria-pressed={filter === v}
              onClick={() => { if (v !== filter) { setFilter(v); turnTo('next'); } }}
            >
              {v === ALL ? 'All' : VERDICT_SHORT[v]}
              <span className="qr-chip-count">{v === ALL ? left.length : counts[v]}</span>
            </button>
          ))}
        </div>
      )}

      {failed ? (
        <div className="empty-state" role="alert">
          <p className="empty-state-title">Couldn’t load your films</p>
          <p className="empty-state-body">Refresh the page to try again.</p>
        </div>
      ) : !film ? (
        <div className="empty-state qr-done">
          <p className="empty-state-title">{left.length ? `No ${VERDICT_SHORT[filter]} films left` : 'All caught up'}</p>
          <p className="empty-state-body">
            {left.length
              ? `${left.length} more still need a score.`
              : done.length
                ? `You scored ${done.length} film${done.length === 1 ? '' : 's'} just now. Every film in your vault has a score.`
                : 'Every film in your vault has a score.'}
          </p>
          {left.length
            ? <button type="button" className="btn-secondary" onClick={() => setFilter(ALL)}>Show all</button>
            : <Link href="/vault" className="btn-primary">Back to the vault</Link>}
        </div>
      ) : (
        <div key={turn.n} className={`qr-card is-${turn.dir}`}>
          <div className="qr-film">
            <div className="qr-poster">
              {film.poster
                ? <FadeImage src={film.poster} alt="" fill sizes="96px" priority />
                : <span className="qr-poster-blank" aria-hidden="true">{film.title.slice(0, 1)}</span>}
            </div>
            <div className="qr-film-text">
              <h2 className="qr-title">{film.title}</h2>
              {meta && <p className="qr-meta">{meta}{film.tv ? ' · Series' : ''}</p>}
              <button
                type="button"
                className="qr-verdict"
                style={{ '--v': verdictColor(theVerdict) ?? 'var(--text-muted)' } as React.CSSProperties}
                aria-expanded={picking}
                onClick={() => setPicking(p => !p)}
              >
                {theVerdict ? VERDICT_SHORT[theVerdict] : 'No verdict'}
                <ChevronDown size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          {picking && (
            <div className="qr-verdicts" role="group" aria-label="Verdict">
              {VERDICTS.map(v => (
                <button
                  key={v}
                  type="button"
                  className={`chip${theVerdict === v ? ' is-active' : ''}`}
                  style={{ '--v': verdictColor(v) } as React.CSSProperties}
                  aria-pressed={theVerdict === v}
                  onClick={() => { setVerdict(v === film.verdict ? null : v); setPicking(false); }}
                >
                  {VERDICT_SHORT[v]}
                </button>
              ))}
            </div>
          )}

          {film.plot && (
            // The whole synopsis is the toggle: a few lines to jog your memory, the rest on a tap.
            <button
              ref={plotRef}
              type="button"
              className={`qr-plot qr-plot-toggle${plotOpen ? '' : ' is-clamped'}${plotCut || plotOpen ? '' : ' is-whole'}`}
              aria-expanded={plotCut || plotOpen ? plotOpen : undefined}
              disabled={!plotCut && !plotOpen}
              onClick={() => setPlotOpen(o => !o)}
            >
              {film.plot}
              <span className="qr-plot-more" aria-hidden="true">{plotOpen ? 'Less' : 'More'}</span>
            </button>
          )}

          <div className="qr-scores">
            <div className="qr-scores-head">
              <span className="qr-label">Scores</span>
              {preset && filled === 0 && (
                <button type="button" className="qr-usual" onClick={() => setScores(preset)}>
                  <Sparkles size={14} aria-hidden="true" />
                  Start from your usual {VERDICT_SHORT[theVerdict!]}
                </button>
              )}
              {filled > 0 && (
                <button type="button" className="qr-usual" onClick={() => setScores({})}>Clear</button>
              )}
            </div>
            {SCORE_FIELDS.map(f => (
              <ScoreTrack
                key={f.key}
                label={f.label}
                max={f.max}
                value={scores[f.key] ?? null}
                onChange={v => setScores(s => ({ ...s, [f.key]: v }))}
              />
            ))}
            <BonusToggle value={bonus ? 1 : 0} onChange={v => setBonus(v === 1)} />
            <Link href={`/update?id=${film.id}`} className="qr-full">Notes, tags and exact scores are in the full form</Link>
          </div>
        </div>
      )}

      {film && (
        <div className="qr-bar">
          {(saved || error) && (
            <p className={`qr-note${error ? ' is-error' : ''}`} role="status">
              {error ?? <>Saved <strong>{saved!.film.title}</strong> · {saved!.total}</>}
              {!error && <button type="button" className="qr-undo" onClick={undo}>Undo</button>}
              {error && <button type="button" className="qr-undo" onClick={() => setError(null)}>OK</button>}
            </p>
          )}
          <div className="qr-total">
            <strong>{filled ? sum : '—'}</strong><span>/10</span>
            <small>{complete ? 'Ready' : `${SCORE_FIELDS.length - filled} to go`}</small>
          </div>
          <button type="button" className="btn-secondary qr-skip" onClick={skip}>Skip</button>
          <button type="button" className="btn-primary qr-save" onClick={save} disabled={!complete}>
            Save &amp; next
          </button>
        </div>
      )}
    </div>
  );
}
