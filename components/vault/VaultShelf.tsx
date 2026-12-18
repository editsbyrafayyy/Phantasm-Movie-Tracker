'use client';

import { useMemo, useState } from 'react';
import Tape from '@/components/ui/Tape';
import type { HomeCard, VaultGridEntry } from '@/lib/types';
import type { ShelfItem } from './vaultQuery';

const toTape = ({ id, subgenre, recommend, total, movie: m }: VaultGridEntry): HomeCard => ({
  id, subgenre, recommend, total, title: m.title, year: m.year, runtime: m.runtime_min, poster: m.poster_url ?? m.backdrop_url, streamId: null,
});

/** The whole vault as tape spines, wrapping onto as many planks as it takes. */
export default function VaultShelf({ items, count }: { items: ShelfItem[]; count: number }) {
  const [out, setOut] = useState<string | null>(null);
  const tapes = useMemo(() => items.map(i => ('divider' in i ? i : { tape: toTape(i.entry) })), [items]);
  return (
    <ul className="vault-shelf" data-tapes aria-label={`${count} films`}>
      {tapes.map(i => ('divider' in i
        ? (
          <li key={i.divider.key} className="shelf-tab">
            <span className="shelf-tab-label">{i.divider.label}</span>
            {i.divider.sub && <span className="shelf-tab-sub">{i.divider.sub}</span>}
          </li>
        )
        : <li key={i.tape.id}><Tape film={i.tape} from="%2Fvault" out={out === i.tape.id} onOut={setOut} /></li>
      ))}
    </ul>
  );
}
