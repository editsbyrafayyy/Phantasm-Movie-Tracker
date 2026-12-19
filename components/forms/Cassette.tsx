import { SUBGENRE_HEX, SCORE_FIELDS } from '@/lib/config';
import { VERDICT_SHORT } from '@/components/vault/verdict';
import type { RatingForm } from '@/components/forms/RatingFormFields';

/** The film you're logging, as a tape. The label fills in as you type and the reel winds on as you score. */
export default function Cassette({ form, total, poster, year }: { form: RatingForm; total: number; poster: string | null; year: string | null }) {
  const wound = SCORE_FIELDS.filter(f => form[f.key] !== '').length / SCORE_FIELDS.length;
  const reel = (full: number) => ({ '--r': `${17 + full * 15}px`, '--turn': `${wound * 400}deg` }) as React.CSSProperties;
  return (
    <div className="cassette" style={{ '--genre': SUBGENRE_HEX[form.subgenre] ?? '#5c5654' } as React.CSSProperties} aria-hidden="true">
      <div className="cassette-label">
        {/* eslint-disable-next-line @next/next/no-img-element -- search thumbnail, already small */}
        {poster && <img src={poster} alt="" className="cassette-art" />}
        <div className="cassette-text">
          <span className={`cassette-title${form.title.trim() ? '' : ' is-blank'}`}>{form.title.trim() || 'Untitled'}</span>
          <span className="cassette-sub">{[year, form.subgenre.replace(' (Non-Horror)', '')].filter(Boolean).join(' · ') || 'Blank tape'}</span>
        </div>
        {total > 0 && <span className="cassette-score">{total}</span>}
      </div>
      <div className="cassette-window">
        <span className="cassette-reel" style={reel(1 - wound)}><i /></span>
        <span className="cassette-reel" style={reel(wound)}><i /></span>
      </div>
      {form.recommend && <span className={`cassette-sticker is-${form.recommend.toLowerCase()}`}>{VERDICT_SHORT[form.recommend]}</span>}
    </div>
  );
}
