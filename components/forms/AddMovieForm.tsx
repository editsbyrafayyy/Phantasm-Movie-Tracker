'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Cassette from '@/components/forms/Cassette';
import TapeIn from '@/components/forms/TapeIn';
import RatingFormFields, {
  ScoreDial,
  FormSubmitBar, validateRatingForm, type RatingForm, type RatingErrors,
} from '@/components/forms/RatingFormFields';
import { BLANK_FORM } from '@/components/forms/blankForm';
import { DraftNote, clearFormDraft, readFormDraft, sameForm, writeFormDraft } from '@/components/forms/formDraft';
import { VERDICT_SHORT } from '@/components/vault/verdict';
import { computeTotal } from '@/lib/config';
import type { OmdbSearchHit } from '@/lib/types';

/**
 * Reads ?title / ?omdbId / ?tmdbId once and keys the form on them, so a new
 * prefill (e.g. "Log this film" from another page) resets the form cleanly.
 */
export default function AddMovieForm() {
  const searchParams = useSearchParams();
  const title  = searchParams.get('title') ?? '';
  const omdbId = searchParams.get('omdbId') ?? '';
  const tmdbId = searchParams.get('tmdbId') ?? '';
  // `type=tv` marks a series — TMDB movie and TV ids overlap.
  const tmdbTag = searchParams.get('type') === 'tv' ? 'tmdbtv' : 'tmdb';
  const ref    = omdbId || (tmdbId ? `${tmdbTag}:${tmdbId}` : '');
  return <AddMovieFormInner key={`${title}|${ref}`} initialTitle={title} initialRef={ref} />;
}

interface VaultTitle { id: string; title: string; ref: string[]; total: number | null }

const DRAFT = 'add';
interface AddDraftExtra { matchedTitle: string; match: { poster: string | null; year: string | null } }

function AddMovieFormInner({ initialTitle, initialRef }: { initialTitle: string; initialRef: string }) {
  const router = useRouter();
  const [form, setForm] = useState<RatingForm>(() => ({ ...BLANK_FORM, title: initialTitle, omdbId: initialRef }));
  // Title the current omdbId belongs to — editing away from it drops the match.
  const [matchedTitle, setMatchedTitle] = useState(initialRef ? initialTitle : '');
  const [loading,    setLoading]    = useState(false);
  /** Where the saved film lives, once it's saved. */
  const [savedAt,    setSavedAt]    = useState<string | null>(null);
  /** What the search result showed for the matched film. */
  const [match,      setMatch]      = useState<{ poster: string | null; year: string | null }>({ poster: null, year: null });
  const [errors,     setErrors]     = useState<RatingErrors>({});
  const [problem,    setProblem]    = useState<string | null>(null);
  const [vaultTitles, setVaultTitles] = useState<VaultTitle[]>([]);
  const [restored,   setRestored]   = useState(false);
  /** Set once you've changed something, so opening the page never overwrites an older draft. */
  const touched = useRef(false);

  // Coming back to an empty Log a film picks up the film you were part way through.
  useEffect(() => {
    if (initialTitle || initialRef) return;           // a link that names a film wins
    const draft = readFormDraft<AddDraftExtra>(DRAFT);
    if (!draft || sameForm(draft.form, BLANK_FORM)) return;
    const id = requestAnimationFrame(() => {
      setForm(draft.form);
      if (draft.extra) { setMatchedTitle(draft.extra.matchedTitle); setMatch(draft.extra.match); }
      setRestored(true);
    });
    return () => cancelAnimationFrame(id);
  }, [initialTitle, initialRef]);

  // Keep the draft as you go (a moment after you stop typing).
  useEffect(() => {
    if (!touched.current || savedAt) return;
    const t = setTimeout(() => {
      if (sameForm(form, BLANK_FORM)) clearFormDraft(DRAFT);
      else writeFormDraft<AddDraftExtra>(DRAFT, form, { matchedTitle, match });
    }, 300);
    return () => clearTimeout(t);
  }, [form, matchedTitle, match, savedAt]);

  function discardDraft() {
    clearFormDraft(DRAFT);
    touched.current = false;
    setForm({ ...BLANK_FORM });
    setMatchedTitle('');
    setMatch({ poster: null, year: null });
    setErrors({});
    setProblem(null);
    setRestored(false);
  }

  // Load the user's own titles once for the duplicate check
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/movies', { signal: controller.signal })
      .then(r => (r.ok ? r.json() : []))
      .then((data: unknown) => {
        if (!Array.isArray(data)) return;
        type Row = { id: string; total?: number | null; movie?: { title?: string; omdb_id?: string | null; tmdb_id?: number | null; media_type?: string | null } | null };
        setVaultTitles(data.map((e: Row) => ({
          id: e.id,
          title: e.movie?.title?.toLowerCase().trim() ?? '',
          // The ways a picked film is keyed in the form: its IMDb id, or tmdb:/tmdbtv: and its TMDB id.
          ref: [
            e.movie?.omdb_id ?? '',
            e.movie?.tmdb_id ? `${e.movie.media_type === 'tv' ? 'tmdbtv' : 'tmdb'}:${e.movie.tmdb_id}` : '',
          ].filter(Boolean),
          total: e.total ?? null,
        })));
      })
      .catch(() => { /* aborted or offline — duplicate check is best-effort */ });
    return () => controller.abort();
  }, []);

  // Already logged? Known as soon as a film is picked (by its id), or once the title matches exactly.
  const duplicate = useMemo(() => {
    if (form.omdbId) {
      const byId = vaultTitles.find(e => e.ref.includes(form.omdbId));
      if (byId) return byId;
    }
    const q = form.title.toLowerCase().trim();
    if (q.length < 3) return null;
    return vaultTitles.find(e => e.title === q) ?? null;
  }, [form.title, form.omdbId, vaultTitles]);

  const total = computeTotal(form);

  function setField<K extends keyof RatingForm>(key: K, value: RatingForm[K]) {
    touched.current = true;
    setForm(prev => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors(prev => ({ ...prev, [key]: undefined }));
  }

  function handleTitleChange(title: string) {
    touched.current = true;
    setForm(prev => ({
      ...prev,
      title,
      omdbId: prev.omdbId && title.trim() !== matchedTitle.trim() ? '' : prev.omdbId,
    }));
    if (errors.title) setErrors(prev => ({ ...prev, title: undefined }));
  }

  function handleOmdbSelect(hit: OmdbSearchHit) {
    touched.current = true;
    setMatchedTitle(hit.title);
    setMatch({ poster: hit.poster, year: hit.year || null });
    setForm(prev => ({ ...prev, title: hit.title, omdbId: hit.imdbID }));
    if (errors.title) setErrors(prev => ({ ...prev, title: undefined }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const newErrors = validateRatingForm(form);
    setErrors(newErrors);
    setProblem(Object.values(newErrors).length ? `${Object.values(newErrors).join(', then ').replace(', then P', ', then p')} before saving.` : null);
    if (Object.keys(newErrors).length > 0) {
      document.getElementById(newErrors.title ? 'title' : 'subgenre')?.focus();
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/add-movie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        let errMessage = 'Could not add the film.';
        try {
          const err = await res.json();
          if (err.error) errMessage = err.error;
        } catch { /* use defaults */ }

        if (res.status === 409)      errMessage = 'This film is already in your vault.';
        else if (res.status === 429) errMessage = 'Too many requests. Wait a moment and try again.';
        else if (res.status === 401) errMessage = 'Your session has expired. Sign in again.';
        setProblem(errMessage);
        setLoading(false);
        return;
      }
      const saved = await res.json().catch(() => null) as { entry?: { id?: string } } | null;
      const href = saved?.entry?.id ? `/vault/${saved.entry.id}` : '/vault';
      router.prefetch(href);
      clearFormDraft(DRAFT);
      setSavedAt(href);
    } catch {
      setProblem('Could not reach the server. Check your connection and try again.');
      setLoading(false);
    }
  }

  const shown = form.omdbId ? match : { poster: null, year: null };
  const tape = <Cassette form={form} total={total} poster={shown.poster} year={shown.year} />;

  return (
    <form onSubmit={handleSubmit} className="movie-form has-tape" noValidate>
      {restored && <DraftNote onDiscard={discardDraft} />}
      <RatingFormFields
        form={form}
        errors={errors}
        disabled={loading}
        onField={setField}
        onTitleChange={handleTitleChange}
        onOmdbSelect={handleOmdbSelect}
        onClearMatch={() => { setMatchedTitle(''); setField('omdbId', ''); }}
        inVault={hit => vaultTitles.some(e => e.ref.includes(hit.imdbID) || (e.title === hit.title.toLowerCase().trim() && !hit.imdbID.startsWith('tt')))}
        dialAside
        titleExtra={duplicate && (
          <div className="form-notice" role="status">
            <span>
              Already in your vault{duplicate.total ? <>, scored <strong>{duplicate.total}</strong></> : null}.
            </span>
            <Link href={`/update?id=${duplicate.id}`} className="form-notice-link">Update your score</Link>
            <Link href={`/vault/${duplicate.id}`} className="form-notice-link">View entry</Link>
          </div>
        )}
      />

      <div className="label-maker">
        {tape}
        <ScoreDial form={form} disabled={loading} onField={setField} aside />
        <FormSubmitBar total={total} loading={loading} label="Add to vault" problem={problem} className="is-aside" />
      </div>

      <FormSubmitBar total={total} loading={loading} label="Add to vault" problem={problem} className="is-inline" />

      {savedAt && (
        <TapeIn title={form.title} reading={total > 0 ? total.toFixed(2) : form.recommend ? VERDICT_SHORT[form.recommend] : 'Logged'} onDone={() => router.push(savedAt)}>
          {tape}
        </TapeIn>
      )}
    </form>
  );
}
