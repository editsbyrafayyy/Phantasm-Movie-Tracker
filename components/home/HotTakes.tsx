'use client';

import { Film } from 'lucide-react';
import type { HomeCard } from '@/lib/types';
import PageHeader from '@/components/ui/PageHeader';
import IntentLink from '@/components/ui/IntentLink';
import { useNear } from '@/components/ui/useNear';

export interface Take { film: HomeCard; imdb: number }

const at = (score: number) => `${score * 10}%`;

function TakeRow({ take: { film, imdb } }: { take: Take }) {
  const mine = film.total ?? 0;
  const delta = mine - imdb;
  const up = delta > 0;
  return (
    <li>
      <IntentLink
        href={`/vault/${film.id}?from=%2F`}
        className={`take${up ? ' is-up' : ' is-down'}`}
        style={{ '--imdb': at(imdb), '--lo': at(Math.min(mine, imdb)), '--span': at(Math.abs(delta)), '--mine': at(mine) } as React.CSSProperties}
        aria-label={`${film.title}: I gave it ${mine}, IMDb gives it ${imdb.toFixed(1)}, a difference of ${Math.abs(delta).toFixed(1)}`}
      >
        <span className="take-poster" aria-hidden="true">
          {film.poster
            // eslint-disable-next-line @next/next/no-img-element -- already sized by gridPosterUrl
            ? <img src={film.poster} alt="" loading="lazy" draggable={false} />
            : <Film size={16} />}
        </span>
        <span className="take-title">{film.title}</span>
        <span className="take-delta">{up ? '+' : '−'}{Math.abs(delta).toFixed(1)}</span>
        <span className="take-scale" aria-hidden="true">
          <span className="take-link" />
          <span className="take-imdb"><i>{imdb.toFixed(1)}</i></span>
          <span className="take-mine"><i>{mine}</i></span>
        </span>
      </IntentLink>
    </li>
  );
}

/** My score against IMDb's, on one 0–10 line per film. The red mark starts at IMDb's and walks off to mine. */
export default function HotTakes({ takes }: { takes: Take[] }) {
  const [ref, seen] = useNear<HTMLElement>('-120px');
  const groups = [
    { title: 'I liked it more', rows: takes.filter(t => (t.film.total ?? 0) > t.imdb) },
    { title: 'I liked it less', rows: takes.filter(t => (t.film.total ?? 0) < t.imdb) },
  ].filter(g => g.rows.length > 0);

  return (
    <section ref={ref} className={`takes home-section-head${seen ? ' is-seen' : ''}`}>
      <PageHeader
        as="section"
        title="Hot"
        accent="takes"
        subtitle="Where IMDb and I don’t agree, sometimes by a lot."
        actions={
          <p className="takes-legend" aria-hidden="true">
            <span><b className="takes-key is-imdb" />IMDb</span>
            <span><b className="takes-key is-mine" />Me</span>
          </p>
        }
      />
      <div className="takes-groups">
        {groups.map(g => (
          <div key={g.title} className="takes-group">
            <h3 className="takes-group-title">{g.title}</h3>
            <ol className="takes-list">{g.rows.map(t => <TakeRow key={t.film.id} take={t} />)}</ol>
          </div>
        ))}
      </div>
    </section>
  );
}
