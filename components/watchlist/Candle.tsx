/** How long a film has waited, as a candle: tall when it's new, a stub in a pool of wax after months. */
export default function Candle({ days }: { days: number }) {
  const height = Math.round(8 + 50 * Math.exp(-days / 48));
  return (
    <span className={`candle${height < 18 ? ' is-stub' : ''}`} style={{ '--h': `${height}px` } as React.CSSProperties} aria-hidden="true">
      <span className="candle-glow" />
      <span className="candle-smoke" />
      <span className="candle-flame" />
      <span className="candle-wax" />
    </span>
  );
}
