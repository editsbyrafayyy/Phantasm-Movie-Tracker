import type { Ref } from 'react';

/**
 * Two dark doors over the film's backdrop. They part on their own after a second (CSS, so it
 * works before any script runs); `openDoors` brings that forward to the moment the image arrives.
 * `shut` keeps them closed with light in the crack, for the loading screen.
 */
export default function Doors({ ref, shut = false }: { ref?: Ref<HTMLDivElement>; shut?: boolean }) {
  return (
    <div ref={ref} className={`vdetail-doors${shut ? ' is-shut' : ''}`} aria-hidden="true">
      <span className="vdetail-door is-left" />
      <span className="vdetail-door is-right" />
    </div>
  );
}

export function openDoors(el: HTMLElement | null) {
  el?.getAnimations?.({ subtree: true }).forEach(a => {
    const wait = Number(a.effect?.getTiming().delay ?? 0);
    if (Number(a.currentTime ?? 0) < wait) a.currentTime = wait;
  });
}
