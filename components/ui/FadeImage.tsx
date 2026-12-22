'use client';

import Image, { type ImageProps } from 'next/image';
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';

const noSubscribe = () => () => {};

/**
 * next/image whose picture fades in when it arrives instead of popping. Pictures that were in
 * the server's HTML are left alone (hiding them until the page's script runs would only slow the
 * first paint), and so are ones that arrive at once from the cache.
 */
export default function FadeImage({ onLoad, className, ...props }: ImageProps) {
  const hydrating = useSyncExternalStore(noSubscribe, () => false, () => true);
  const [fade] = useState(!hydrating);
  const mountedAt = useRef(0);
  const ref = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    mountedAt.current = performance.now();
    // Already in the cache: shown before the first paint, with no fade.
    const img = ref.current;
    if (img?.complete && img.naturalWidth > 0) img.dataset.loaded = 'now';
  }, []);
  return (
    // eslint-disable-next-line jsx-a11y/alt-text -- alt comes through props
    <Image
      {...props}
      ref={ref}
      className={fade ? `${className ?? ''} fade-img` : className}
      onLoad={e => {
        e.currentTarget.dataset.loaded = performance.now() - mountedAt.current < 80 ? 'now' : 'late';
        onLoad?.(e);
      }}
    />
  );
}
