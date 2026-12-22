import Sk from '@/components/ui/Sk';
import { CastSkeleton } from '@/components/vault/detail/DetailSkeleton';

/**
 * Skeleton for the player page. Mirrors components/stream/VideoPlayerClient.tsx box for box:
 * Back, the 16:9 video, sources and actions | title, facts, plot, genres and cast.
 */
export default function WatchLoading() {
  return (
    <div className="watch-page" aria-busy="true" aria-label="Loading player">
      <div className="watch-layout" aria-hidden="true">
        <span className="vdetail-back watch-back skeleton sk"><i className="sk-icon" />Back</span>

        <div className="watch-main">
          <div className="watch-stage"><div className="skeleton watch-skel-player" /></div>
          <div className="watch-controls">
            <div className="watch-sources">
              <span className="watch-sources-label"><Sk>Source</Sk></span>
              {[1, 2, 3, 4].map(n => <span key={n} className="watch-source skeleton sk">{n}</span>)}
            </div>
            <div className="watch-actions">
              <span className="btn-secondary skeleton sk"><i className="sk-icon" />Trailer</span>
              <span className="btn-secondary skeleton sk"><i className="sk-icon" />Log it</span>
              <span className="btn-secondary watch-skel-icon skeleton sk" />
              <span className="btn-secondary watch-skel-icon watch-fullscreen skeleton sk" />
              <span className="btn-secondary watch-skel-icon skeleton sk" />
            </div>
            <p className="watch-sources-hint"><Sk>Black screen or pop-ups? Try the next source. An ad blocker helps too.</Sk></p>
          </div>
        </div>

        <div className="watch-side">
          <div className="watch-head">
            <div className="watch-titles">
              <p className="watch-title"><Sk>The Descent</Sk></p>
              <p className="watch-facts"><Sk>2005 · 1h 39m · Neil Marshall · 7.2</Sk></p>
            </div>
          </div>
          <div className="watch-rest">
            <p className="watch-plot"><Sk>A caving expedition goes horribly wrong, as the explorers become trapped and ultimately pursued by a strange breed of predators.</Sk></p>
            <div className="vdetail-genre-row watch-genres">
              {['Horror', 'Thriller', 'Adventure'].map(g => <span key={g} className="vdetail-genre is-static skeleton sk">{g}</span>)}
            </div>
            <CastSkeleton />
          </div>
        </div>
      </div>
    </div>
  );
}
