'use client';

import { memo } from 'react';
import TapeStack from '@/components/ui/TapeStack';
import type { HomeCard, VaultGridEntry } from '@/lib/types';

const toTape = ({ id, subgenre, recommend, total, movie: m }: VaultGridEntry): HomeCard => ({
  id, subgenre, recommend, total, title: m.title, year: m.year, runtime: m.runtime_min, poster: m.poster_url ?? m.backdrop_url, streamId: null,
});

/** One group of the vault as stacked tapes. */
export default memo(function VaultShelf({ films }: { films: VaultGridEntry[] }) {
  return <TapeStack films={films.map(toTape)} from="%2Fvault" />;
});
