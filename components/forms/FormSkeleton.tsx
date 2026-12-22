import PageHeader from '@/components/ui/PageHeader';
import Sk from '@/components/ui/Sk';
import Cassette from './Cassette';
import { BLANK_FORM } from './blankForm';
import { SCORE_FIELDS } from '@/lib/config';

const Field = ({ label, note, hint }: { label: string; note?: 'required' | 'optional'; hint?: string | false }) => (
  <div className="form-section">
    <p className="form-label">{label} {note && <span className={`form-${note}`}>{note}</span>}</p>
    <div className="skeleton skel-field" />
    {hint && <p className="field-hint"><Sk>{hint}</Sk></p>}
  </div>
);

/**
 * The rating form while it loads (RatingFormFields + FormSubmitBar): real labels, grey fields.
 * `tape`: with the blank cassette beside it, as on Log a film. Without it, this is the edit form,
 * whose film is already matched and whose subgenre already has an average.
 */
export function FormFieldsSkeleton({ tape = false }: { tape?: boolean }) {
  return (
    <div className={`movie-form${tape ? ' has-tape' : ''}`} aria-busy="true" aria-hidden="true">
      <Field label="Title" note="required" hint={!tape && 'Matched — poster and details will be filled in. Clear match'} />

      <div className="form-grid-2">
        <Field label="Subgenre" note="required" hint={!tape && 'Your average for this subgenre: 6.5/10 across 12 films'} />
        <Field label="Secondary tag" note="optional" />
      </div>

      <div className="form-section">
        <p className="form-label">Verdict</p>
        <div className="pill-row">
          {[0, 1, 2, 3].map(i => <div key={i} className="skeleton skel-form-pill" />)}
        </div>
      </div>

      <div className="form-section form-fieldset">
        <p className="form-label">Scores</p>
        <div className={tape ? 'turn-dial-inline' : undefined}>
          <TurnSkeleton />
        </div>
        <div className="score-grid">
          {SCORE_FIELDS.map(f => (
            <div key={f.key} className="score-entry">
              <p className="form-label score-entry-label">{f.label}</p>
              <div className="skeleton skel-form-score" />
            </div>
          ))}
        </div>
        <div className="skeleton skel-form-bonus" />
      </div>

      <div className="form-section">
        <p className="form-label">Notes</p>
        <div className="skeleton skel-form-notes" />
      </div>

      {tape && (
        <div className="label-maker">
          <Cassette form={BLANK_FORM} total={0} poster={null} year={null} />
          <TurnSkeleton aside />
        </div>
      )}

      <div className="form-submit-bar">
        <div className="form-submit-row">
          <div className="form-total">
            <span className="form-total-label">Total</span>
            <span className="form-total-value">—<span className="form-total-denom">/10</span></span>
          </div>
          <div className="skeleton skel-form-submit" />
        </div>
      </div>
    </div>
  );
}

function TurnSkeleton({ aside = false }: { aside?: boolean }) {
  return (
    <div className={`turn-dial-slot${aside ? ' is-aside' : ''}`}>
      <div className="turn-dial">
        <div className="skel-turn"><i /></div>
        <div className="skel-turn-readout" />
      </div>
      <p className="turn-hint">Tap a category, then drag the ring. Or type exact scores {aside ? 'on the left' : 'below'}.</p>
    </div>
  );
}

/** Route loading state for /add and /update: the page's own heading + the form placeholder. */
export default function FormSkeleton({ page }: { page: 'add' | 'update' }) {
  const add = page === 'add';
  return (
    <div className={`page-container form-page${add ? ' is-wide' : ''}`} aria-busy="true" aria-label="Loading form">
      {add
        ? <PageHeader title="Log" accent="a film" subtitle="Only the title and subgenre are required." />
        : <PageHeader title="Edit" accent="rating" />}
      <FormFieldsSkeleton tape={add} />
    </div>
  );
}
