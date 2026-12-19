import PageHeader from '@/components/ui/PageHeader';
import Sk from '@/components/ui/Sk';
import { CardSkeleton, HeadlineSkeleton } from '@/components/profile/stats/StatsSkeleton';

/** Profile while it loads: your case file, still shut. The page arrives shut too, then opens it. */
export default function ProfileLoading() {
  return (
    <div className="profile-page page-container" aria-busy="true" aria-label="Loading profile">
      <section className="profile-hero casefile is-shut" aria-hidden="true">
        <span className="casefile-tab">Case file</span>
        <span className="casefile-cover"><em>Confidential</em></span>
        <div className="profile-user-header">
          <div className="profile-avatar-wrap"><div className="profile-avatar-trigger-btn skeleton" /></div>
          <div className="profile-info">
            <div className="profile-name-row"><p className="profile-display-name"><Sk>Rafayyy</Sk></p><span className="icon-btn" /></div>
            <p className="profile-meta">
              <span className="profile-username"><Sk>@rafayyy</Sk></span>
              <Sk>Since June 2026</Sk>
              <span className="profile-role-badge skeleton sk for-owner">Owner</span>
            </p>
          </div>
          <span className="btn-secondary profile-admin-link skeleton sk for-owner">Admin</span>
        </div>
        <HeadlineSkeleton labels={['Films rated', 'Average score', 'Hours watched', 'Rated Peak']} />
      </section>

      <section className="profile-section" aria-hidden="true">
        <PageHeader as="section" title="Your" accent="taste" eyebrow="Statistics" className="profile-section-head" />
        <div className="profile-grid">
          <CardSkeleton size="is-year" wide />
          <CardSkeleton size="is-films" title="Your top 10 films" wide />
          <CardSkeleton title="Subgenres" />
          <CardSkeleton title="What you reward" />
        </div>
      </section>
    </div>
  );
}
