import type { Metadata } from 'next';
import { getOwnerEntries } from '@/lib/data';
import { computeProfileStats } from '@/lib/profileStats';
import { TASTE_HEADER, TASTE_HEADLINE } from './copy';
import PageHeader      from '@/components/ui/PageHeader';
import CalendarHeatmap from '@/components/stats/CalendarHeatmap';
import YearCard        from '@/components/profile/stats/YearCard';
import TopTenRow       from '@/components/profile/stats/TopTenRow';
import EvidenceBoard   from '@/components/profile/stats/EvidenceBoard';
import { evidence }    from '@/lib/evidence';
import HotTakes        from '@/components/profile/stats/HotTakes';
import HabitsCard      from '@/components/profile/stats/HabitsCard';
import VerdictBar      from '@/components/profile/stats/VerdictBar';
import ScoreGuide      from '@/components/vault/detail/ScoreGuide';
import { SubgenreCard, CategoryCard, DirectorsCard, DecadesCard } from '@/components/profile/stats/TasteCards';
import type { Entry } from '@/lib/types';

const OWNER = process.env.NEXT_PUBLIC_OWNER_USERNAME ?? 'Rafayyy';

// Refresh alongside the owner's cached entries.
export const revalidate = 300;

export const metadata: Metadata = {
  title: `${OWNER}’s taste — Phantasm`,
  description: 'How I rate horror: my top 10, the subgenres I keep coming back to, and where IMDb and I disagree.',
};

/** Public read-only stats for the owner's collection — the profile page's stats, for everyone. */
export default async function TastePage() {
  const entries = (await getOwnerEntries()) as unknown as Entry[];
  const stats = computeProfileStats(entries);
  const exhibits = evidence(entries);

  const headline = [
    { label: TASTE_HEADLINE[0], value: stats.logged },
    { label: TASTE_HEADLINE[1], value: stats.rated ? stats.avgScore.toFixed(1) : '—' },
    { label: TASTE_HEADLINE[2], value: stats.hoursWatched.toLocaleString('en-GB') },
    { label: TASTE_HEADLINE[3], value: stats.peakCount },
  ];

  return (
    <div className="profile-page page-container taste-page">
      <PageHeader {...TASTE_HEADER} />

      {entries.length > 0 ? (
        <>
          <section className="profile-hero taste-hero" aria-label="At a glance">
            <dl className="profile-headline">
              {headline.map(h => (
                <div key={h.label} className="profile-headline-item">
                  <dt>{h.label}</dt>
                  <dd>{h.value}</dd>
                </div>
              ))}
            </dl>
            <VerdictBar verdicts={stats.verdicts} of="owner" />
          </section>

          <EvidenceBoard exhibits={exhibits} />

          <section className="profile-section" aria-label="Statistics">
            <div className="profile-grid">
              {/* The films are on the board; this is only here once a series has been scored. */}
              <TopTenRow films={exhibits.length < 3 ? stats.topRated : []} series={stats.topSeries} voice="me" />
              {/* Two balanced columns: each card is as tall as it needs, with no gaps beside short ones. */}
              <div className="stat-columns">
                <HotTakes above={stats.hotTakes.above} below={stats.hotTakes.below} voice="me" />
                <SubgenreCard data={stats.subgenres} of="owner" />
                <CategoryCard data={stats.categories} voice="me" />
                <DirectorsCard data={stats.directors} voice="me" of="owner" />
                <DecadesCard data={stats.decades} of="owner" />
                <HabitsCard pace={stats.pace} runtime={stats.runtime} />
                <section className="stat-card" aria-labelledby="taste-scoring">
                  <h3 id="taste-scoring" className="stat-card-label">How I score</h3>
                  <ScoreGuide />
                </section>
              </div>
              {stats.year && <YearCard data={stats.year} recapHref={`/recap?year=${stats.year.year}&of=owner`} />}
              <CalendarHeatmap year={new Date().getFullYear()} dates={entries.map(e => e.created_at)} />
            </div>
          </section>
        </>
      ) : (
        <div className="empty-state">
          <p className="empty-state-title">The vault is silent</p>
          <p className="empty-state-body">I haven&rsquo;t rated anything yet. Check back soon.</p>
        </div>
      )}

    </div>
  );
}
