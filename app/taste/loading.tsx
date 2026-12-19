import PageHeader from '@/components/ui/PageHeader';
import Sk from '@/components/ui/Sk';
import { HeadlineSkeleton } from '@/components/profile/stats/StatsSkeleton';
import { TASTE_HEADER, TASTE_HEADLINE } from './copy';

/** Taste while it loads: the real heading, the numbers, and the board with its photos still blank. */
export default function TasteLoading() {
  return (
    <div className="profile-page page-container taste-page" aria-busy="true" aria-label="Loading">
      <PageHeader {...TASTE_HEADER} />

      <section className="profile-hero taste-hero" aria-hidden="true">
        <HeadlineSkeleton labels={TASTE_HEADLINE} />
      </section>

      <section className="evidence" aria-hidden="true">
        <p className="evidence-title">My top 10, <em>connected</em></p>
        <ol className="evidence-board">
          {Array.from({ length: 10 }).map((_, i) => (
            <li key={i} className={`exhibit at-${i}`}>
              <span className="exhibit-photo is-blank">
                <span className="exhibit-art" />
                <span className="exhibit-title"><Sk>Last Shift</Sk></span>
                <span className="exhibit-meta"><Sk>#{i + 1}</Sk><Sk>8.5</Sk></span>
              </span>
              <span className="exhibit-pin" />
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
