import Sk from '@/components/ui/Sk';
import VaultOnboarding from './VaultOnboarding';

const LEGEND = ['Supernatural 25%', 'Slasher 14%', 'Psychological 12%', 'Religious/Occult 11%', 'Thriller 8%', 'Other 29%'];
const OWNER = process.env.NEXT_PUBLIC_OWNER_USERNAME ?? 'Rafayyy';

/**
 * The vault while it loads, built from the vault's own header, toolbar, shelf light and cards.
 * `of`: whose vault was asked for, when the page knows. Friends also get the switch.
 */
export function VaultSkeleton({ count = 12, of }: { count?: number; of?: string }) {
  const switcher = (
    <div className="vault-switch">
      <span className="vault-switch-side"><Sk>{OWNER}&rsquo;s</Sk></span>
      <span className="vault-switch-side"><Sk>Mine</Sk></span>
    </div>
  );
  // Only a friend's own vault can be empty, and then the page is all fixed words.
  const films = of === 'owner' ? '' : ' not-empty';

  return (
    <div className="vault-skeleton" aria-busy="true" aria-label="Loading vault">
      {of !== 'owner' && <div className="for-empty"><VaultOnboarding actions={switcher} /></div>}

      <div className={`vault-content vault-head${films}`}>
        <header className="page-header page-header-page">
          <div className="page-header-text">
            <p className="page-header-eyebrow"><Sk>276 films logged</Sk></p>
            <p className="page-header-title not-friend">The <em className="page-header-accent">vault</em></p>
            <p className="page-header-title for-friend">{of === 'owner' ? `${OWNER}’s` : 'Your'} <em className="page-header-accent">vault</em></p>
          </div>
          <div className="page-header-actions for-friend">{switcher}</div>
        </header>
      </div>

      <div className={`vault-content${films}`} aria-hidden="true">
        <div className="subgenre-makeup">
          <div className="subgenre-makeup-track skeleton" />
          <ul className="subgenre-makeup-legend">
            {LEGEND.map(l => <li key={l}><span className="subgenre-makeup-item"><i className="vault-dot skeleton" /><Sk>{l}</Sk></span></li>)}
          </ul>
        </div>

        <div className="vault-filter-bar has-jumps">
          <div className="vault-toolbar">
            <div className="vault-toolbar-row">
              <div className="vault-search-wrap"><div className="vault-search skeleton sk" /></div>
              <div className="vault-toolbar-controls">
                <div className="vault-sort"><div className="skeleton skel-control" /></div>
                <span className="btn-secondary vault-filters-trigger skeleton sk"><i className="sk-icon" /><span>Filters</span></span>
                <div className="vault-view-toggles">
                  <div className="vault-view-switch">
                    <span className="icon-btn vault-tool-btn skeleton sk" />
                    <span className="icon-btn vault-tool-btn skeleton sk" />
                  </div>
                  <span className="icon-btn vault-tool-btn skeleton sk not-shelf" />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="vault-jumps">
          <div className="vault-jumps-row">
            {['Peak 33', 'Recommended 114', 'Skip 89', 'Garbage 40'].map(j => <span key={j} className="vault-jump"><Sk>{j}</Sk></span>)}
          </div>
        </div>

        <section className="vault-group">
          <span className="tube" />
          <p className="vault-group-head">
            <span className="vault-group-label"><Sk>Peak</Sk></span>
            <span className="vault-group-count"><Sk>33 films</Sk></span>
          </p>
          <ul className="movie-grid vault-movie-grid is-big not-shelf">
            {Array.from({ length: count }).map((_, i) => (
              <li key={i} className="movie-card-item">
                <span className="movie-card">
                  <span className="movie-card-poster skeleton" style={{ display: 'block' }} />
                  <span className="movie-card-caption">
                    <span className="movie-card-title"><Sk>Evil Dead Rise</Sk></span>
                    <span className="movie-card-meta"><span className="movie-card-year"><Sk>2023<span className="movie-card-runtime"> · 1h 36m</span></Sk></span><span className="movie-card-verdict"><Sk>Peak</Sk></span></span>
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <ul className="tape-stack for-shelf">
            {Array.from({ length: 33 }).map((_, i) => <li key={i}><div className="skeleton vault-skel-tape" /></li>)}
          </ul>
        </section>
      </div>
    </div>
  );
}
