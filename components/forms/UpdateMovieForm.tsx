'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Toast, { type ToastType } from '@/components/ui/Toast';
import { FormFieldsSkeleton } from '@/components/forms/FormSkeleton';
import ScoreReveal    from '@/components/ui/ScoreReveal';
import RatingFormFields, {
  FormSubmitBar, validateRatingForm, type RatingForm, type RatingErrors,
} from '@/components/forms/RatingFormFields';
import { SCORE_FIELDS, computeTotal } from '@/lib/config';
import { DraftNote, clearFormDraft, readFormDraft, sameForm, writeFormDraft } from '@/components/forms/formDraft';
import type { Entry, OmdbSearchHit } from '@/lib/types';

type ScoreSnapshot = Pick<RatingForm, typeof SCORE_FIELDS[number]['key'] | 'bonus'>;
type LoadState = 'loading' | 'ready' | 'not-found' | 'error';

/** Older versions kept only the notes, under this key: still read once, then replaced. */
const noteKey = (id: string) => `vault_draft_note_${id}`;
function readNoteDraft(id: string): string | null {
  try { return localStorage.getItem(noteKey(id)); } catch { return null; }
}
function clearNoteDraft(id: string) {
  try { localStorage.removeItem(noteKey(id)); } catch { /* storage unavailable */ }
}
const draftOf = (id: string) => `update_${id}`;

export default function UpdateMovieForm() {
  const searchParams = useSearchParams();
  const entryId = searchParams.get('id') ?? '';

  if (!entryId) {
    return (
      <div className="empty-state">
        <p className="empty-state-title">No film selected</p>
        <p className="empty-state-body">Open a film in your vault and choose Edit to change its rating.</p>
        <Link href="/vault" className="btn-primary">Go to vault</Link>
      </div>
    );
  }

  return <UpdateMovieFormInner key={entryId} entryId={entryId} />;
}

function UpdateMovieFormInner({ entryId }: { entryId: string }) {
  const router = useRouter();

  const [status,     setStatus]     = useState<LoadState>('loading');
  const [form,       setForm]       = useState<RatingForm | null>(null);
  const [matchedTitle, setMatchedTitle] = useState('');
  const [prevTotal,  setPrevTotal]  = useState<number | null>(null);
  const [prevScores, setPrevScores] = useState<ScoreSnapshot | null>(null);
  const [myEntries,  setMyEntries]  = useState<Pick<Entry, 'id' | 'subgenre' | 'total' | 'movie'>[]>([]);
  const [loading,    setLoading]    = useState(false);
  const [showReveal, setShowReveal] = useState(false);
  const [toast,      setToast]      = useState<{ message: string; type: ToastType } | null>(null);
  const [errors,     setErrors]     = useState<RatingErrors>({});
  /** The entry as saved, to tell a real draft from no changes and to go back to. */
  const [loaded,     setLoaded]     = useState<RatingForm | null>(null);
  const [restored,   setRestored]   = useState(false);
  const touched = useRef(false);

  // Load the entry being edited
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/movies/${entryId}`, { signal: controller.signal })
      .then(async r => {
        if (r.status === 404) { setStatus('not-found'); return; }
        if (!r.ok) { setStatus('error'); return; }
        const data: Entry = await r.json();
        const scores: ScoreSnapshot = {
          atmosphere: data.atmosphere ?? '',
          story:      data.story      ?? '',
          characters: data.characters ?? '',
          pacing:     data.pacing     ?? '',
          visuals:    data.visuals    ?? '',
          thrill:     data.thrill     ?? '',
          sound:      data.sound      ?? '',
          impact:     data.impact     ?? '',
          bonus:      data.bonus      ?? 0,
        };
        const title = data.movie?.title ?? '';
        setPrevTotal(data.total ?? null);
        setPrevScores(scores);
        setMatchedTitle(title);
        const saved: RatingForm = {
          ...scores,
          title,
          omdbId:       data.movie?.omdb_id ?? '',
          subgenre:     data.subgenre      ?? '',
          secondaryTag: data.secondary_tag ?? '',
          recommend:    data.recommend     ?? '',
          notes:        data.notes         ?? '',
        };
        // Unsaved changes from last time come back, with a way to drop them.
        const draft = readFormDraft(draftOf(entryId))?.form
          ?? (readNoteDraft(entryId) !== null ? { ...saved, notes: readNoteDraft(entryId)! } : null);
        const resume = draft && !sameForm(draft, saved) ? draft : null;
        setLoaded(saved);
        setForm(resume ?? saved);
        setRestored(!!resume);
        if (draft?.title && resume) setMatchedTitle(draft.title);
        setStatus('ready');
      })
      .catch(err => {
        if ((err as Error)?.name !== 'AbortError') setStatus('error');
      });
    return () => controller.abort();
  }, [entryId]);

  // The current user's own entries: for the "your average" hint and the next film to score
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/movies', { signal: controller.signal, cache: 'no-cache' })
      .then(r => (r.ok ? r.json() : []))
      .then((data: unknown) => {
        if (Array.isArray(data)) setMyEntries(data as Entry[]);
      })
      .catch(() => { /* hint is optional */ });
    return () => controller.abort();
  }, []);

  const subgenre = form?.subgenre ?? '';
  const subgenreAvg = useMemo(() => {
    if (!subgenre) return null;
    const matches = myEntries.filter(
      e => e.id !== entryId && e.subgenre === subgenre && e.total !== null && e.total > 0,
    );
    if (!matches.length) return null;
    const sum = matches.reduce((acc, e) => acc + (e.total ?? 0), 0);
    return { avg: Math.round((sum / matches.length) * 10) / 10, count: matches.length };
  }, [myEntries, subgenre, entryId]);

  // Working through films logged without a score: the next one down the vault, wrapping at the end.
  const backlog = useMemo(() => {
    const at = myEntries.findIndex(e => e.id === entryId);
    const rest = [...myEntries.slice(at + 1), ...myEntries.slice(0, Math.max(at, 0))].filter(e => !e.total && e.movie);
    return rest.length && !prevTotal ? { next: rest[0], left: rest.length } : null;
  }, [myEntries, entryId, prevTotal]);

  // Keep the draft as you go (a moment after you stop); none when it matches what's saved.
  useEffect(() => {
    if (!touched.current || !form || !loaded || loading) return;
    const t = setTimeout(() => {
      if (sameForm(form, loaded)) clearFormDraft(draftOf(entryId));
      else writeFormDraft(draftOf(entryId), form);
      clearNoteDraft(entryId);
    }, 300);
    return () => clearTimeout(t);
  }, [form, loaded, loading, entryId]);

  function discardDraft() {
    clearFormDraft(draftOf(entryId));
    clearNoteDraft(entryId);
    touched.current = false;
    if (loaded) { setForm(loaded); setMatchedTitle(loaded.title); }
    setErrors({});
    setRestored(false);
  }

  function setField<K extends keyof RatingForm>(key: K, value: RatingForm[K]) {
    touched.current = true;
    setForm(prev => (prev ? { ...prev, [key]: value } : prev));
    if (errors[key]) setErrors(prev => ({ ...prev, [key]: undefined }));
  }

  function handleTitleChange(title: string) {
    touched.current = true;
    setForm(prev => prev ? {
      ...prev,
      title,
      omdbId: prev.omdbId && title.trim() !== matchedTitle.trim() ? '' : prev.omdbId,
    } : prev);
    if (errors.title) setErrors(prev => ({ ...prev, title: undefined }));
  }

  function handleOmdbSelect(hit: OmdbSearchHit) {
    touched.current = true;
    setMatchedTitle(hit.title);
    setForm(prev => (prev ? { ...prev, title: hit.title, omdbId: hit.imdbID } : prev));
    if (errors.title) setErrors(prev => ({ ...prev, title: undefined }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const next = submitter?.value === 'next' ? backlog?.next : null;
    const newErrors = validateRatingForm(form);
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) {
      document.getElementById(newErrors.title ? 'title' : 'subgenre')?.focus();
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/movies/${entryId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(form),
      });
      if (!res.ok) {
        let message = 'Update failed.';
        try {
          const data = await res.json();
          if (data.error) message = data.error;
        } catch { /* keep default */ }
        setToast({ message, type: 'error' });
        setLoading(false);
        return;
      }

      touched.current = false;
      clearFormDraft(draftOf(entryId));
      clearNoteDraft(entryId);
      if (next) router.push(`/update?id=${next.id}`);
      else if (computeTotal(form) > 0) setShowReveal(true);
      else router.push(`/vault/${entryId}`);
    } catch {
      setToast({ message: 'Network error. Try again.', type: 'error' });
      setLoading(false);
    }
  }

  if (status === 'loading') {
    return (
      <div role="status" aria-label="Loading entry">
        <FormFieldsSkeleton />
      </div>
    );
  }

  if (status !== 'ready' || !form) {
    const notFound = status === 'not-found';
    return (
      <div className="empty-state">
        <p className="empty-state-title">{notFound ? 'Entry not found' : 'Could not load entry'}</p>
        <p className="empty-state-body">
          {notFound
            ? 'This rating does not exist or belongs to someone else.'
            : 'Something went wrong loading this rating. Try again in a moment.'}
        </p>
        <Link href="/vault" className="btn-primary">Back to vault</Link>
      </div>
    );
  }

  const total = computeTotal(form);
  const canRestore = prevScores !== null && !!prevTotal && total !== prevTotal;

  return (
    <form onSubmit={handleSubmit} className="movie-form" noValidate>
      {restored && <DraftNote onDiscard={discardDraft} />}
      <RatingFormFields
        form={form}
        errors={errors}
        disabled={loading}
        onField={setField}
        onTitleChange={handleTitleChange}
        onOmdbSelect={handleOmdbSelect}
        onClearMatch={() => { setMatchedTitle(''); setField('omdbId', ''); }}
        subgenreExtra={subgenreAvg && (
          <p className="field-hint">
            Your average for this subgenre: <strong>{subgenreAvg.avg}/10</strong> across {subgenreAvg.count} film{subgenreAvg.count === 1 ? '' : 's'}
          </p>
        )}
      />

      <FormSubmitBar
        total={total}
        loading={loading}
        label={backlog ? 'Save' : 'Save changes'}
        next={backlog && {
          label: 'Save, score next',
          hint: `Next: ${backlog.next.movie.title}. ${backlog.left} film${backlog.left === 1 ? '' : 's'} left without a score.`,
        }}
      >
        {canRestore && (
          <button
            type="button"
            className="link-btn form-restore-btn"
            onClick={() => { touched.current = true; setForm(prev => (prev ? { ...prev, ...prevScores } : prev)); }}
            disabled={loading}
          >
            Restore previous scores ({prevTotal}/10)
          </button>
        )}
      </FormSubmitBar>

      {toast && (
        <Toast message={toast.message} type={toast.type} onDismiss={() => setToast(null)} />
      )}

      {showReveal && (
        <ScoreReveal
          total={total}
          title={form.title}
          recommend={form.recommend}
          isUpdate
          onDone={() => router.push(`/vault/${entryId}`)}
        />
      )}
    </form>
  );
}
