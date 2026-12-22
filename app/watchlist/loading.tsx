import PageHeader from '@/components/ui/PageHeader';
import Sk from '@/components/ui/Sk';

const CHIPS = ['All', 'Films', 'TV'];

/** Watch Later while it loads: the real heading, then its toolbar and cards in grey. */
export default function WatchlistLoading() {
  return (
    <div className="page-container watchlist-page" aria-busy="true" aria-label="Loading watchlist">
      <PageHeader
        title="Watch"
        accent="later"
        subtitle={<Sk>11 titles saved. The shorter the candle, the longer it’s waited.</Sk>}
        actions={<>
          <span className="btn-secondary skeleton sk"><i className="sk-icon" />Pick for tonight</span>
          <span className="btn-secondary skeleton sk"><i className="sk-icon" />Edit list</span>
        </>}
      />

      <div className="list-toolbar" aria-hidden="true">
        <div className="list-toolbar-search"><div className="skeleton skel-control" /></div>
        <div className="list-toolbar-chips">
          {CHIPS.map(c => <span key={c} className="chip skeleton sk">{c}</span>)}
        </div>
        <div className="list-toolbar-sort"><div className="skeleton skel-control skel-watchlist-sort" /></div>
      </div>

      <ul className="watchlist-grid" aria-hidden="true">
        {Array.from({ length: 12 }).map((_, i) => (
          <li key={i} className="watchlist-card">
            <div className="watchlist-card-poster skeleton" />
            <div className="watchlist-card-body">
              <div className="watchlist-card-info">
                <span className="watchlist-card-title"><Sk>Evil Dead Rise</Sk></span>
                <div className="watchlist-card-meta"><Sk>2023 Added 5d ago</Sk></div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
