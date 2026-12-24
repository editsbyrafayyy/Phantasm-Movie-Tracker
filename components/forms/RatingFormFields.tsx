'use client';

import type { ReactNode } from 'react';
import OmdbSearchInput from '@/components/forms/OmdbSearchInput';
import ScoreField      from '@/components/ScoreField';
import TurnDial        from '@/components/forms/TurnDial';
import RecommendPills  from '@/components/RecommendPills';
import BonusToggle     from '@/components/BonusToggle';
import { SUBGENRES, SECONDARY_TAGS, SCORE_FIELDS, computeTotal } from '@/lib/config';
import type { MovieFormData, OmdbSearchHit } from '@/lib/types';

export type RatingForm = MovieFormData & { notes: string };
export type RatingErrors = Partial<Record<keyof RatingForm, string>>;

export const NOTES_MAX = 500;

/** Title + subgenre are the only required fields (matches the API contract). */
export function validateRatingForm(form: RatingForm): RatingErrors {
  const errors: RatingErrors = {};
  if (!form.title.trim()) errors.title = 'Enter a title';
  if (!form.subgenre)     errors.subgenre = 'Pick a subgenre';
  return errors;
}

interface RatingFormFieldsProps {
  form:          RatingForm;
  errors:        RatingErrors;
  disabled:      boolean;
  onField:       <K extends keyof RatingForm>(key: K, value: RatingForm[K]) => void;
  onTitleChange: (title: string) => void;
  onOmdbSelect:  (hit: OmdbSearchHit) => void;
  onClearMatch:  () => void;
  /** Marks suggestions already in the vault. */
  inVault?:      (hit: OmdbSearchHit) => boolean;
  /** Rendered under the title field (e.g. duplicate warning). */
  titleExtra?:    ReactNode;
  /** Rendered under the subgenre select (e.g. your average). */
  subgenreExtra?: ReactNode;
  /** Wide screens show the dial beside the form (<ScoreDial aside />), so hide this one there. */
  dialAside?:     boolean;
}

/** The scoring ring. `aside`: the copy that sits beside the form on wide screens. */
export function ScoreDial({ form, disabled, onField, aside = false }: Pick<RatingFormFieldsProps, 'form' | 'disabled' | 'onField'> & { aside?: boolean }) {
  return (
    <div className={`turn-dial-slot${aside ? ' is-aside' : ''}`}>
      <TurnDial
        scores={SCORE_FIELDS.map(f => (form[f.key] === '' ? null : Number(form[f.key])))}
        bonus={form.bonus === 1}
        total={computeTotal(form)}
        onScore={(i, v) => onField(SCORE_FIELDS[i].key, v)}
        disabled={disabled}
      />
      <p className="turn-hint">Tap a category, then drag the ring. Or type exact scores {aside ? 'on the left' : 'below'}.</p>
    </div>
  );
}

/** The shared field set for the add + edit rating forms. */
export default function RatingFormFields({
  form, errors, disabled, onField, onTitleChange, onOmdbSelect, onClearMatch, inVault, titleExtra, subgenreExtra, dialAside = false,
}: RatingFormFieldsProps) {
  return (
    <>
      <div className="form-section">
        <label className="form-label" htmlFor="title">Title <span className="form-required">required</span></label>
        <OmdbSearchInput
          id="title"
          value={form.title}
          onTitleChange={onTitleChange}
          onSelect={onOmdbSelect}
          inVault={inVault}
          disabled={disabled}
          invalid={!!errors.title}
          describedBy={errors.title ? 'title-error' : undefined}
        />
        {errors.title && <p id="title-error" className="field-error">{errors.title}</p>}
        {form.omdbId && (
          <p className="field-hint field-hint-ok">
            Matched — poster and details will be filled in.{' '}
            <button type="button" className="link-btn" onClick={onClearMatch} disabled={disabled}>
              Clear match
            </button>
          </p>
        )}
        {titleExtra}
      </div>

      <div className="form-grid-2">
        <div className="form-section">
          <label className="form-label" htmlFor="subgenre">Subgenre <span className="form-required">required</span></label>
          <select
            id="subgenre"
            className="field-input field-select"
            value={form.subgenre}
            onChange={e => onField('subgenre', e.target.value)}
            disabled={disabled}
            aria-invalid={!!errors.subgenre || undefined}
            aria-describedby={errors.subgenre ? 'subgenre-error' : undefined}
          >
            <option value="">Select…</option>
            {SUBGENRES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          {errors.subgenre && <p id="subgenre-error" className="field-error">{errors.subgenre}</p>}
          {subgenreExtra}
        </div>

        <div className="form-section">
          <label className="form-label" htmlFor="secondary-tag">Secondary tag <span className="form-optional">optional</span></label>
          <select
            id="secondary-tag"
            className="field-input field-select"
            value={form.secondaryTag}
            onChange={e => onField('secondaryTag', e.target.value)}
            disabled={disabled}
          >
            <option value="">None</option>
            {/* Older films can carry a tag that has since left the list */}
            {form.secondaryTag && !(SECONDARY_TAGS as readonly string[]).includes(form.secondaryTag) && (
              <option value={form.secondaryTag}>{form.secondaryTag}</option>
            )}
            {SECONDARY_TAGS.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </div>

      <div className="form-section">
        <p className="form-label" id="recommend-label">Verdict</p>
        <RecommendPills
          value={form.recommend}
          onChange={v => onField('recommend', v)}
          disabled={disabled}
          labelledBy="recommend-label"
        />
      </div>

      <fieldset className="form-section form-fieldset">
        <legend className="form-label">Scores</legend>
        <div className={dialAside ? 'turn-dial-inline' : undefined}>
          <ScoreDial form={form} disabled={disabled} onField={onField} />
        </div>
        <div className="score-grid">
          {SCORE_FIELDS.map(f => (
            <ScoreField
              key={f.key}
              id={`score-${f.key}`}
              label={f.label}
              max={f.max}
              value={form[f.key]}
              onChange={v => onField(f.key, v)}
              disabled={disabled}
            />
          ))}
        </div>
        <BonusToggle
          value={form.bonus}
          onChange={v => onField('bonus', v)}
          disabled={disabled}
        />
      </fieldset>

      <div className="form-section">
        <label className="form-label" htmlFor="notes">Notes</label>
        <div className="notes-wrap">
          <textarea
            id="notes"
            className="field-input notes-textarea"
            value={form.notes}
            onChange={e => onField('notes', e.target.value.slice(0, NOTES_MAX))}
            placeholder="What stood out, a quote, anything…"
            rows={3}
            disabled={disabled}
            maxLength={NOTES_MAX}
          />
          <span className="notes-char-count" aria-hidden="true">{form.notes.length}/{NOTES_MAX}</span>
        </div>
      </div>
    </>
  );
}

interface FormSubmitBarProps {
  total:    number;
  loading:  boolean;
  label:    string;
  /** A second way to save, shown beside the main button. */
  next?:    { label: string; hint: string } | null;
  /** Why the last save didn't go through, shown right by the button. */
  problem?: string | null;
  /** Optional extra control rendered above the bar (e.g. restore previous). */
  children?: ReactNode;
  /** Log a film renders two: `is-inline` under the form, `is-aside` under the dial on wide screens. */
  className?: string;
}

/** Sticky footer: running total + primary action, always in reach on phones. */
export function FormSubmitBar({ total, loading, label, next, problem, children, className }: FormSubmitBarProps) {
  const hasScore = total > 0;
  return (
    <div className={`form-submit-bar${className ? ` ${className}` : ''}`}>
      {problem && <p className="form-submit-problem" role="alert">{problem}</p>}
      {children}
      <div className="form-submit-row">
        <div className="form-total" aria-live="polite">
          <span className="form-total-label">Total</span>
          <span className={`form-total-value${hasScore ? ' is-set' : ''}`}>
            {hasScore ? total : '—'}
            <span className="form-total-denom">/10</span>
          </span>
        </div>
        <button type="submit" className="btn-primary form-submit-btn" disabled={loading}>
          {loading ? 'Saving…' : label}
        </button>
        {next && (
          <button type="submit" name="then" value="next" className="btn-secondary form-submit-btn" disabled={loading || !hasScore}>
            {next.label}
          </button>
        )}
      </div>
      {next && <p className="form-submit-hint">{next.hint}</p>}
    </div>
  );
}
