import type { RatingForm } from './RatingFormFields';
import { BLANK_FORM } from './blankForm';

/**
 * Unsaved work on Log a film and Update score, kept on this device so a closed tab, a reload
 * or a stray Back doesn't lose it. Drafts older than two weeks are ignored.
 */
const PREFIX = 'vault_draft_';
const MAX_AGE = 14 * 24 * 60 * 60 * 1000;

export interface FormDraft<Extra = undefined> { form: RatingForm; extra?: Extra; at: number }

export function readFormDraft<Extra = undefined>(key: string): FormDraft<Extra> | null {
  try {
    const d = JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null') as FormDraft<Extra> | null;
    if (!d?.form || Date.now() - d.at > MAX_AGE) return null;
    return { ...d, form: { ...BLANK_FORM, ...d.form } };
  } catch { return null; }
}

export function writeFormDraft<Extra>(key: string, form: RatingForm, extra?: Extra) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify({ form, extra, at: Date.now() })); } catch { /* storage full or blocked */ }
}

export function clearFormDraft(key: string) {
  try { localStorage.removeItem(PREFIX + key); } catch { /* storage blocked */ }
}

/** Same answers in every field (key order doesn't matter). */
export function sameForm(a: RatingForm, b: RatingForm): boolean {
  return (Object.keys(BLANK_FORM) as (keyof RatingForm)[]).every(k => String(a[k] ?? '') === String(b[k] ?? ''));
}

/** "Draft restored · Discard", shown above a form that picked up where it was left. */
export function DraftNote({ onDiscard }: { onDiscard: () => void }) {
  return (
    <div className="draft-note" role="status">
      <span>Draft restored. Pick up where you left off.</span>
      <button type="button" className="draft-note-discard" onClick={onDiscard}>Discard</button>
    </div>
  );
}
