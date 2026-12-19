import PageHeader from '@/components/ui/PageHeader';
import Sk from '@/components/ui/Sk';

const TITLES = ['The Descent', 'Evil Dead Rise', 'Last Shift', 'When Evil Lurks', 'Passenger', 'The Ritual', 'It Ends', 'Obsession'];

/** A CategoryRow that hasn't loaded: the real heading, grey posters. */
export default function RowSkeleton({ label, heading, className = '' }: {
  label?: string; heading?: { title: string; accent: string; subtitle: string }; className?: string;
}) {
  return (
    <section className={`category-section ${className}`} aria-hidden="true">
      {heading ? (
        <div className="home-section-head">
          <PageHeader as="section" {...heading} actions={<span className="row-skel-nav" />} />
        </div>
      ) : (
        <div className="category-header">
          <div className="category-header-title-group">
            <p className="category-heading">{label}</p>
            <Sk className="category-count">12 films</Sk>
          </div>
          <span className="row-skel-nav" />
        </div>
      )}
      <div className="category-carousel-wrapper">
        <div className="category-scroll-track row-skel-track">
          {TITLES.map(title => (
            <div key={title} className="stream-card">
              <div className="stream-card-poster skeleton" />
              <p className="stream-card-title category-card-title"><Sk>{title}</Sk></p>
              <p className="stream-card-year category-card-meta"><Sk>2021 · 96 min</Sk></p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
