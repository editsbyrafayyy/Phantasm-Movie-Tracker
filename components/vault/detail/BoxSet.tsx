import type { HomeCard } from '@/lib/types';
import TapeStack from '@/components/ui/TapeStack';

/** The film's franchise as a stack of tapes in release order, with a gap for the ones not logged. */
export default function BoxSet({ name, films, missing, currentId }: { name: string; films: HomeCard[]; missing: number; currentId: string }) {
  return (
    <section className="vdetail-section">
      <h2 className="vdetail-h2">
        {name}{' '}
        <span className="category-count">{missing > 0 ? `${films.length} of ${films.length + missing}` : `All ${films.length}`}</span>
      </h2>
      <TapeStack films={films} missing={missing} currentId={currentId} />
    </section>
  );
}
