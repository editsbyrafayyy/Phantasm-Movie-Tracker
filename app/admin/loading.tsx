import PageHeader from '@/components/ui/PageHeader';
import Sk from '@/components/ui/Sk';
import { CardSkeleton } from '@/components/profile/stats/StatsSkeleton';

const OVERVIEW = ['Members', 'Ratings logged', 'This month', 'Films in catalog', 'Watch Later saves'];

/** Admin while it loads: heading, overview strip, members table, then the first two cards. */
export default function AdminLoading() {
  return (
    <div className="admin-page page-container" aria-busy="true" aria-label="Loading admin">
      <PageHeader title="Admin" accent="tools" subtitle="Members, catalog health and maintenance." />
      <dl className="profile-headline admin-overview" aria-hidden="true">
        {OVERVIEW.map(l => <div key={l} className="profile-headline-item"><dt>{l}</dt><dd><Sk>276</Sk></dd></div>)}
      </dl>
      <div className="admin-grid" aria-hidden="true">
        <section className="stat-card stat-card-wide">
          <p className="stat-card-label">Members</p>
          <div className="admin-table-scroll">
            <table className="admin-table">
              <thead><tr><th>Member</th><th className="is-num">Films</th><th className="is-num">Avg</th><th>Last rated</th><th>Joined</th></tr></thead>
              <tbody>
                {['Rafayyy', 'Friend', 'Member'].map(m => (
                  <tr key={m}>
                    <td><span className="admin-member-name"><Sk>{m}</Sk></span><span className="admin-member-handle"><Sk>@{m}</Sk></span></td>
                    <td className="is-num"><Sk>276</Sk></td><td className="is-num"><Sk>6.6</Sk></td><td><Sk>5 Dec 2026</Sk></td><td><Sk>1 Jun 2026</Sk></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <CardSkeleton title="Recent ratings" size="is-films" />
        <CardSkeleton title="Catalog health" size="is-films" />
      </div>
    </div>
  );
}
