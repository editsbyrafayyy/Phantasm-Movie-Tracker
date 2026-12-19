import ScoreGuide from './ScoreGuide';

/** Where the score would be, on a film that hasn't been rated. */
export default function ScoreBreakdown() {
  return (
    <section className="vdetail-breakdown" aria-labelledby="vdetail-breakdown-heading">
      <h2 id="vdetail-breakdown-heading" className="vdetail-side-title">Score breakdown</h2>
      <p className="vdetail-side-empty">Not scored yet. The breakdown appears once this film is rated.</p>
      <details className="vdetail-howto">
        <summary>How the scoring works</summary>
        <ScoreGuide />
      </details>
    </section>
  );
}
