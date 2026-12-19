'use client';

import { useNear } from '@/components/ui/useNear';

/** The tube over a shelf. It catches once, the first time you reach it, then stays on. */
export default function StripLight({ dying = false }: { dying?: boolean }) {
  const [ref, reached] = useNear<HTMLSpanElement>('-90px');
  return (
    <span ref={ref} className={`tube${reached ? ' is-on' : ''}${dying ? ' is-dying' : ''}`} aria-hidden="true">
      <span className="tube-light" />
      <span className="tube-wash" />
    </span>
  );
}
