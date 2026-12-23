import Sk from '@/components/ui/Sk';
import { GENRE_ITEMS } from './browseGenres';

export function BrowseGridSkeleton({ count = 18 }: { count?: number }) {
  return (
    <div className="browse-grid" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="browse-card-skeleton">
          <div className="skeleton browse-card-skeleton-poster" style={{ animationDelay: `${i * 35}ms` }} />
          <div className="skeleton browse-card-skeleton-line" />
          <div className="skeleton browse-card-skeleton-line is-short" />
        </div>
      ))}
    </div>
  );
}

/** Stream while it loads. The dial starts on "All", so the rest only ever runs on from there. */
export default function BrowseSkeleton() {
  return (
    <div className="browse-layout" aria-busy="true" aria-label="Loading">
      <div className="browse-container browse-container--inset">
        <header className="page-header page-header-page">
          <div className="page-header-text">
            <p className="page-header-title">Stream <em className="page-header-accent">tonight</em></p>
            <p className="page-header-sub"><Sk>Popular horror and thriller titles, newest and most-watched first.</Sk></p>
          </div>
        </header>

        <div className="genre-dial genre-dial--skeleton" aria-hidden="true">
          <div className="genre-dial-head">
            <p className="genre-dial-label"><Sk>Subgenre</Sk> <span className="genre-dial-current">All</span></p>
            <span className="genre-wheel-btn skeleton sk"><i className="sk-icon" />Spin the wheel</span>
          </div>
          <div className="genre-dial-window">
            <div className="genre-dial-track">
              {GENRE_ITEMS.slice(0, 8).map(g => <span key={g} className="genre-dial-item"><Sk>{g}</Sk></span>)}
            </div>
            <span className="genre-dial-needle" />
          </div>
        </div>

        <div className="browse-toolbar" aria-hidden="true">
          <div className="skeleton browse-skel-segmented" />
          <div className="skeleton browse-skel-search" />
          <div className="skeleton browse-skel-button" />
        </div>

        <div className="browse-results-wrap">
          <BrowseGridSkeleton />
        </div>
      </div>
    </div>
  );
}
