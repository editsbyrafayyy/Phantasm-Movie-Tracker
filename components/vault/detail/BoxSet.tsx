import type { HomeCard } from '@/lib/types';
import TapeRail from '@/components/ui/TapeRail';

/** The film's franchise as a boxed set of tapes in release order, with gaps for the ones not logged. */
export default function BoxSet({ name, films, missing, currentId }: { name: string; films: HomeCard[]; missing: number; currentId: string }) {
  return (
    <TapeRail
      className="vdetail-section is-box"
      films={films}
      missing={missing}
      currentId={currentId}
      label={name}
      heading={<h2 className="vdetail-h2">{name}</h2>}
      count={
        <span className="category-count">
          {missing > 0 ? `${films.length} of ${films.length + missing}` : `All ${films.length}`}
        </span>
      }
    />
  );
}
