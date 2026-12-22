import Image from '@/components/ui/FadeImage';
import Link from 'next/link';
import { gridPosterUrl } from '@/components/vault/posterSrc';
import { VERDICT_SHORT, verdictColor } from '@/components/vault/verdict';
import { scored, type NextFilm } from './types';

/** What to watch after this: the best of the vault in the same subgenre, or what's trending. */
export default function UpNext({ films, from, ownerName }: { films: NextFilm[]; from: string | null; ownerName: string }) {
  if (films.length === 0) return null;
  return (
    <section className="watch-next" aria-labelledby="watch-next-heading">
      <div className="watch-section-head">
        <h2 id="watch-next-heading" className="watch-h2">Up next</h2>
        <p className="watch-section-note">{from ? `More ${from} from ${ownerName}’s vault, best first` : 'Trending horror'}</p>
      </div>
      <ul className="watch-next-row" data-row-place="up-next">
        {films.map(f => (
          <li key={f.href}>
            <Link href={f.href} className="watch-next-card">
              <span className="watch-next-poster">
                {f.poster
                  ? <Image src={gridPosterUrl(f.poster) ?? f.poster} alt="" fill sizes="140px" className="detail-cover-img" />
                  : <span className="watch-next-fallback" aria-hidden="true">{f.title.charAt(0)}</span>}
              </span>
              <span className="watch-next-title">{f.title}</span>
              <span className="watch-next-meta">
                {f.recommend && <i className="watch-next-dot" style={{ background: verdictColor(f.recommend) }} aria-hidden="true" />}
                {scored(f.total)
                  ? <span className="watch-next-score">{f.total}</span>
                  : f.recommend ? VERDICT_SHORT[f.recommend] ?? f.recommend : f.year ?? ''}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
