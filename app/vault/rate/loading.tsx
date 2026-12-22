import Sk from '@/components/ui/Sk';
import { SCORE_FIELDS } from '@/lib/config';

/** Stands in for the quick-rate screen: same header, film, synopsis, tracks and bar. */
export default function RateLoading() {
  return (
    <div className="page-container quick-rate-page" aria-busy="true" aria-label="Loading your films">
      <div className="quick-rate">
        <header className="qr-head">
          <span className="icon-btn qr-close skeleton" aria-hidden="true" />
          <h1 className="qr-heading">Score <em className="page-header-accent">the backlog</em></h1>
          <span className="qr-left"><Sk>226 left</Sk></span>
          <span className="qr-progress" style={{ '--p': 0 } as React.CSSProperties} />
        </header>
        <div className="qr-chips" aria-hidden="true">
          {['All 226', 'Peak 30', 'Recommended 99', 'Skip 60', 'Garbage 37'].map(c => (
            <Sk key={c} className="chip">{c}</Sk>
          ))}
        </div>
        <div className="qr-card is-still">
          <div className="qr-film">
            <div className="qr-poster skeleton" />
            <div className="qr-film-text">
              <p className="qr-title"><Sk>Film title here</Sk></p>
              <p className="qr-meta"><Sk>2024 · Director Name · 1h 40m</Sk></p>
              <Sk className="qr-verdict">Recommended</Sk>
            </div>
          </div>
          <p className="qr-plot qr-plot-toggle is-clamped">
            <Sk>A short synopsis of the film sits here, long enough to run across the lines it is given before it is cut off.</Sk>
          </p>
          <div className="qr-scores">
            <div className="qr-scores-head"><span className="qr-label">Scores</span></div>
            {SCORE_FIELDS.map(f => (
              <div key={f.key} className="qr-row">
                <span className="qr-row-label">{f.label}<small>/{f.max}</small></span>
                <span className="qr-track"><span className="qr-rail" /></span>
                <span className="qr-row-value">—</span>
              </div>
            ))}
            <Sk className="bonus-row">Bonus point</Sk>
          </div>
        </div>
        <div className="qr-bar">
          <div className="qr-total"><strong>—</strong><span>/10</span><small>8 to go</small></div>
          <span className="btn-secondary qr-skip skeleton" aria-hidden="true">Skip</span>
          <span className="btn-primary qr-save skeleton" aria-hidden="true">Save &amp; next</span>
        </div>
      </div>
    </div>
  );
}
