import type { ProfileStats } from '@/lib/profileStats';
import BarList from './BarList';
import DialFull from '@/components/dial/DialFull';
import { DIAL_FIELDS } from '@/lib/dial';
import { decadeLink, subgenreLink, vaultLink } from './vaultLink';

const fmtAvg = (n: number | null) => (n === null ? null : n.toFixed(1));

/** Subgenres: how much you watch each, and how well each scores with you. */
export function SubgenreCard({ data, of }: { data: ProfileStats['subgenres']; of?: string }) {
  if (!data.length) return null;
  const top = data.slice(0, 8);
  const max = top[0].count;
  return (
    <section className="stat-card" aria-labelledby="pstat-subgenres">
      <h3 id="pstat-subgenres" className="stat-card-label">Subgenres</h3>
      <BarList
        noteLabel="Avg"
        rows={top.map(s => ({ name: s.name, pct: (s.count / max) * 100, value: s.count, note: fmtAvg(s.avg), href: subgenreLink(s.name, of) }))}
      />
      {data.length > top.length && (
        <p className="pstat-foot">+ {data.length - top.length} more subgenres</p>
      )}
    </section>
  );
}

/** Rating categories as a share of their maximum — what films earn from you. */
export function CategoryCard({ data, voice = 'you' }: { data: ProfileStats['categories']; voice?: 'you' | 'me' }) {
  if (!data.length) return null;
  // The dial wants categories in scoring order; the bars below stay sorted best-first.
  const avgScores = DIAL_FIELDS.map(f => data.find(c => c.label === f.label)?.avg ?? null);
  return (
    <section className="stat-card" aria-labelledby="pstat-cats">
      <h3 id="pstat-cats" className="stat-card-label">{voice === 'me' ? 'What I reward' : 'What you reward'}</h3>
      <p className="stat-card-desc">{voice === 'me' ? 'My' : 'Your'} average in each category, as a share of what it&rsquo;s worth.</p>
      <DialFull
        scores={avgScores}
        bonus={false}
        total={+avgScores.reduce<number>((n, v) => n + (v ?? 0), 0).toFixed(2)}
        label="Average"
        className="stat-card-dial"
      />
      <BarList rows={data.map(c => ({ name: c.label, pct: c.pct, value: `${c.pct}%` }))} />
    </section>
  );
}

export function DirectorsCard({ data, voice = 'you', of }: { data: ProfileStats['directors']; voice?: 'you' | 'me'; of?: string }) {
  if (!data.length) return null;
  const max = data[0].count;
  return (
    <section className="stat-card" aria-labelledby="pstat-directors">
      <h3 id="pstat-directors" className="stat-card-label">{voice === 'me' ? 'Directors I keep going back to' : 'Directors you keep going back to'}</h3>
      <BarList
        noteLabel="Avg"
        rows={data.map(d => ({ name: d.name, pct: (d.count / max) * 100, value: d.count, note: fmtAvg(d.avg), href: vaultLink({ q: d.name }, of) }))}
      />
    </section>
  );
}

export function DecadesCard({ data, of }: { data: ProfileStats['decades']; of?: string }) {
  if (data.length < 2) return null;
  const max = Math.max(...data.map(d => d.count));
  return (
    <section className="stat-card" aria-labelledby="pstat-decades">
      <h3 id="pstat-decades" className="stat-card-label">Eras</h3>
      <BarList
        noteLabel="Avg"
        rows={data.map(d => ({ name: d.label, pct: (d.count / max) * 100, value: d.count, note: fmtAvg(d.avg), href: decadeLink(d.label, of) }))}
      />
    </section>
  );
}
