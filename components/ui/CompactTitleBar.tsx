'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import ResumeLink from '@/components/ui/ResumeLink';

const noSubscribe = () => () => {};

/**
 * Once the page's big title has scrolled up under the top bar, a slim bar slides out from
 * behind it with the name, the score and Watch, so you never have to scroll back up to play.
 * Tapping the name goes back to the top.
 */
export default function CompactTitleBar({ title, score, watch, watchLabel = 'Watch' }: {
  title:       string;
  score?:      number | null;
  watch?:      { href: string; ids: (string | number | null | undefined)[] } | null;
  watchLabel?: string;
}) {
  const [shown, setShown] = useState(false);
  // On the body, so a page transition's transform can't pin it to the page; after hydration.
  const client = useSyncExternalStore(noSubscribe, () => true, () => false);

  useEffect(() => {
    const heading = document.querySelector('.vdetail-title');
    if (!heading) return;
    // Gone once it's above the top bar (56px); not while it's still below the fold on load.
    const io = new IntersectionObserver(
      ([e]) => setShown(!e.isIntersecting && e.boundingClientRect.top < 56),
      { rootMargin: '-56px 0px 0px 0px' },
    );
    io.observe(heading);
    return () => io.disconnect();
  }, []);

  if (!client) return null;
  return createPortal(
    <div className={`title-bar${shown ? ' is-shown' : ''}`} aria-hidden={!shown} inert={!shown}>
      <div className="title-bar-inner">
        <button
          type="button"
          className="title-bar-name"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          title="Back to the top"
        >
          {title}
        </button>
        {score != null && score > 0 && (
          <span className="title-bar-score">{score}<small>/10</small></span>
        )}
        {watch && (
          <ResumeLink href={watch.href} ids={watch.ids} className="btn-primary title-bar-watch">
            {watchLabel}
          </ResumeLink>
        )}
      </div>
    </div>,
    document.body,
  );
}
