import RowSkeleton from '@/components/browse/RowSkeleton';
import Sk from '@/components/ui/Sk';

/**
 * Home while it loads: the hero, then whatever this visitor gets first. Guests see the notice and
 * "Start here", friends their own logs, the owner the must-watch row.
 */
// In a (group) folder so it stays this page's own: one level up, it would cover every page on the site.
export default function Loading() {
  return (
    <div className="browse-page home-page" aria-busy="true" aria-label="Loading">
      <div className="hero-carousel">
        <div className="hero-placeholder">
          <div className="hero-content">
            <p className="hero-eyebrow"><Sk>My top rated · 276 films</Sk></p>
            <p className="hero-title"><Sk>Evil Dead Rise</Sk></p>
            <div className="hero-score-row">
              <span className="skeleton hero-skel-dial hero-dial" />
              <span className="hero-score"><Sk>9</Sk></span>
              <span className="hero-score-denom"><Sk>/ 10</Sk></span>
            </div>
            <p className="hero-meta"><Sk>2023 · Lee Cronin · 96 min</Sk></p>
            <div className="hero-actions">
              <span className="btn-watch skeleton sk for-member"><i className="sk-icon" />Watch now</span>
              <span className="btn-edit skeleton sk">View details</span>
            </div>
          </div>
        </div>
      </div>

      <div className="guest-notice-banner for-guest" aria-hidden="true">
        <p className="guest-notice-text">
          <Sk>You&apos;re looking at my horror collection. Every film I&apos;ve watched, and exactly how I scored it.</Sk>
        </p>
        <span className="btn-secondary guest-notice-link skeleton sk">See Rafayyy&rsquo;s taste</span>
      </div>

      <div className="member-corner for-friend"><RowSkeleton label="Your recent logs" /></div>

      <section className="category-section recently-viewed-section for-recent" aria-hidden="true">
        <div className="category-header">
          <div className="category-header-title-group">
            <p className="category-heading">Recently viewed</p>
            <Sk className="category-count">10 films</Sk>
          </div>
          <div className="category-header-actions"><span className="text-btn"><Sk>Clear</Sk></span></div>
        </div>
        <div className="recently-viewed-row">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="recently-viewed-card">
              <div className="skeleton recently-viewed-poster" />
              <p className="recently-viewed-title"><Sk>Last Shift</Sk></p>
              <p className="recently-viewed-year"><Sk>2014</Sk></p>
            </div>
          ))}
        </div>
      </section>

      <RowSkeleton className="for-guest" heading={{ title: 'Start', accent: 'here', subtitle: 'First time here? I’d start with these.' }} />
      <RowSkeleton className="for-member" label="Must watch" />
    </div>
  );
}
