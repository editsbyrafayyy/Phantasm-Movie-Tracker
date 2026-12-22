'use client';

import { useEffect } from 'react';
import { setHint } from '@/lib/visitorHints';

/** Remembers something the server knows about the visitor, so the next loading screen can match it. */
export default function SetHint({ name, on }: { name: 'friend'; on: boolean }) {
  useEffect(() => setHint(name, on), [name, on]);
  return null;
}
