import Sk from '@/components/ui/Sk';

/** The four headline numbers and the verdict bar, with their real labels. */
export function HeadlineSkeleton({ labels }: { labels: string[] }) {
  return (
    <>
      <dl className="profile-headline">
        {labels.map(l => <div key={l} className="profile-headline-item"><dt>{l}</dt><dd><Sk>276</Sk></dd></div>)}
      </dl>
      <div className="profile-verdicts">
        <div className="stat-stack-bar skeleton" />
        <ul className="stat-legend">
          {['Peak 33', 'Yes 114', 'No 89', 'Garbage 40'].map(v => (
            <li key={v} className="stat-legend-item"><span className="stat-legend-dot skeleton" /><Sk>{v}</Sk></li>
          ))}
        </ul>
      </div>
    </>
  );
}

/** One stats card: a real title where it's always the same, then an empty body of about the right height. */
export function CardSkeleton({ title, size = '', wide = false }: { title?: string; size?: 'is-year' | 'is-films' | ''; wide?: boolean }) {
  return (
    <section className={`stat-card skel-stat-card ${size}${wide ? ' stat-card-wide' : ''}`}>
      <p className="stat-card-label">{title ?? <Sk>Loading this one</Sk>}</p>
      <div className="skeleton skel-stat-body" />
    </section>
  );
}
