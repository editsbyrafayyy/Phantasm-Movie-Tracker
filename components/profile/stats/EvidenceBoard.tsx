'use client';

import { useEffect, useRef, useState } from 'react';
import { Film } from 'lucide-react';
import IntentLink from '@/components/ui/IntentLink';
import { useNear } from '@/components/ui/useNear';
import type { Exhibit } from '@/lib/evidence';

interface Strand { d: string; len: number; x: number; y: number; why: string; down: boolean }

/**
 * My ten best films pinned to a board, red string running from each to the next one it has
 * something in common with. The rows wind back and forth (CSS), so each film hangs next to the one
 * it leads to. The string is measured from the pins, so it fits any screen width; it draws itself
 * once, when the board comes into view. Where it drops to the next row it goes behind the photo.
 */
export default function EvidenceBoard({ exhibits }: { exhibits: Exhibit[] }) {
  const [wrapRef, seen] = useNear<HTMLElement>('-160px');
  const boardRef = useRef<HTMLOListElement>(null);
  const [strands, setStrands] = useState<Strand[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const measure = () => {
      const o = board.getBoundingClientRect();
      const pins = [...board.querySelectorAll('.exhibit-pin')].map(p => {
        const r = p.getBoundingClientRect();
        return { x: r.x + r.width / 2 - o.x, y: r.y + r.height / 2 - o.y };
      });
      setSize({ w: o.width, h: o.height });
      setStrands(pins.slice(0, -1).flatMap((a, i) => {
        const b = pins[i + 1], why = exhibits[i]?.link;
        if (!b || !why) return [];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const down = Math.abs(b.x - a.x) < 60;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, sag = down ? 0 : Math.min(14, len * .07);
        return [{
          d: `M${a.x.toFixed(1)},${a.y.toFixed(1)} Q${mx.toFixed(1)},${(my + sag * 2).toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`,
          len: len * 1.03, why, down,
          // Over the string; beside it, towards the board's edge, where it drops a row.
          x: down ? b.x + (b.x > o.width / 2 ? 12 : -12) : mx, y: down ? b.y - 30 : my - 19,
        }];
      }));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(board);
    return () => ro.disconnect();
  }, [exhibits]);

  if (exhibits.length < 3) return null;
  return (
    <section ref={wrapRef} className={`evidence${seen ? ' is-seen' : ''}`} aria-labelledby="evidence-heading">
      <h2 id="evidence-heading" className="evidence-title">My top {exhibits.length}, <em>connected</em></h2>
      <ol className="evidence-board" ref={boardRef}>
        {exhibits.map((x, i) => (
          <li key={x.id} className={`exhibit at-${i % 10}`} style={{ '--i': i } as React.CSSProperties}>
            <IntentLink href={`/vault/${x.id}?from=%2Ftaste`} className="exhibit-photo" aria-label={`Number ${x.rank}: ${x.title}, ${x.total} out of 10${x.link ? `. Linked to ${exhibits[i + 1].title}: ${x.link}` : ''}`}>
              <span className="exhibit-art">
                {/* eslint-disable-next-line @next/next/no-img-element -- already sized by gridPosterUrl */}
                {x.poster ? <img src={x.poster} alt="" loading="lazy" draggable={false} /> : <Film size={22} />}
              </span>
              <span className="exhibit-title">{x.title}</span>
              <span className="exhibit-meta"><b>#{x.rank}</b>{x.total}</span>
            </IntentLink>
            <span className="exhibit-pin" aria-hidden="true" />
          </li>
        ))}
        {size.w > 0 && (
          <li className="evidence-strings" aria-hidden="true">
            {[true, false].map(down => (
              <svg key={String(down)} className={down ? 'is-behind' : undefined} viewBox={`0 0 ${size.w} ${size.h}`} width={size.w} height={size.h}>
                {strands.map((s, i) => s.down === down && <path key={i} d={s.d} style={{ '--len': s.len, '--i': i } as React.CSSProperties} />)}
              </svg>
            ))}
            {strands.map((s, i) => (
              <span key={i} className={`evidence-tag${s.down ? (s.x > size.w / 2 ? ' is-right' : ' is-left') : ''}`} style={{ '--room': `${(s.x > size.w / 2 ? size.w - s.x : s.x) + 8}px`, left: s.x, top: s.y, '--i': i } as React.CSSProperties}>{s.why}</span>
            ))}
          </li>
        )}
      </ol>
    </section>
  );
}
