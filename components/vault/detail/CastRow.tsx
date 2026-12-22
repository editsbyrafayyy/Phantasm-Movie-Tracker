import Image from '@/components/ui/FadeImage';
import Link from 'next/link';
import type { Movie } from '@/lib/types';

type CastItem = NonNullable<Movie['cast_list']>[number] | string;

function parseCast(item: CastItem): { name: string; character: string | null; profilePath: string | null } {
  let parsed: CastItem = item;
  if (typeof item === 'string') {
    try { parsed = JSON.parse(item); } catch { parsed = item; }
  }
  if (typeof parsed === 'string') return { name: parsed, character: null, profilePath: null };
  return { name: parsed.name, character: parsed.character ?? null, profilePath: parsed.profile_path ?? null };
}

/**
 * Horizontal cast strip (cached TMDB cast on the movie row). `elsewhere`: how many other films in
 * the vault each name is in; those names link to a vault search for them.
 */
export default function CastRow({ cast, elsewhere, vaultOf = '' }: { cast: Movie['cast_list']; elsewhere?: Record<string, number>; vaultOf?: string }) {
  if (!cast || cast.length === 0) return null;
  return (
    <section className="vdetail-section" aria-labelledby="detail-cast-heading">
      <h2 id="detail-cast-heading" className="vdetail-h2">Cast</h2>
      <ul className="cast-row" data-row-place="cast">
        {cast.map((item, i) => {
          const { name, character, profilePath } = parseCast(item as CastItem);
          const more = elsewhere?.[name] ?? 0;
          const card = (
            <>
              <div className="cast-avatar">
                {profilePath ? (
                  <Image src={profilePath} alt="" fill className="detail-cover-img" sizes="64px" />
                ) : (
                  <span aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
                )}
              </div>
              <div className="cast-info">
                <p className="cast-name">{name}</p>
                {character && <p className="cast-character">{character}</p>}
                {more > 0 && <p className="cast-more">{more} more here</p>}
              </div>
            </>
          );
          return (
            <li key={`${name}-${i}`}>
              {more > 0
                ? <Link href={`/vault?${vaultOf}q=${encodeURIComponent(name)}`} prefetch={false} className="cast-card is-link">{card}</Link>
                : <div className="cast-card">{card}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
