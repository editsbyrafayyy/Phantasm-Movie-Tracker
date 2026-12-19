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

/** Stream while it loads. Both genre dials start on "All", so the rest only ever runs on from there. */
export default function BrowseSkeleton() {
  return (
    <div className="browse-layout" aria-busy="true" aria-label="Loading">
      <aside className="browse-genre-rail browse-genre-rail--skeleton" aria-hidden="true">
        <p className="browse-genre-rail-label"><Sk>Horror subgenre</Sk></p>
        <div className="browse-genre-rail-wheel">
          <div className="browse-skel-wheel">
            {GENRE_ITEMS.slice(0, 8).map((g, i) => <p key={g} style={{ opacity: 1 - i * 0.13 }}><Sk>{g}</Sk></p>)}
          </div>
        </div>
        <p className="browse-genre-active-label">All</p>
      </aside>

      <div className="browse-container browse-container--inset">
        <header className="page-header page-header-page">
          <div className="page-header-text">
            <p className="page-header-title">Stream</p>
            <p className="page-header-sub"><Sk>Popular horror and thriller titles, newest and most-watched first.</Sk></p>
          </div>
        </header>

        {/* Phones only (the rail replaces it on desktop) */}
        <div className="genre-dial genre-dial--skeleton" aria-hidden="true">
          <p className="genre-dial-label"><Sk>Subgenre</Sk> <span className="genre-dial-current">All</span></p>
          <div className="genre-dial-window">
            <div className="genre-dial-track">
              {GENRE_ITEMS.slice(0, 4).map(g => <span key={g} className="genre-dial-item"><Sk>{g}</Sk></span>)}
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
