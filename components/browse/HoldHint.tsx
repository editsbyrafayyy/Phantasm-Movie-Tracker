'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Pointer } from 'lucide-react';

const KEY = 'phantasm_hint_hold';
/** BrowseCard fires this when a long press shows a poster's buttons. */
export const HELD_EVENT = 'phantasm:held';

const noSubscribe = () => () => {};
const seen = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return true; } };
const remember = () => { try { localStorage.setItem(KEY, '1'); } catch { /* storage blocked */ } };
// Decided once per page load, so re-renders (and the note it leaves in storage) don't hide it early.
let wantedThisLoad: boolean | null = null;
const wantedNow = () => (wantedThisLoad ??= window.matchMedia('(hover: none)').matches && !seen());

/**
 * Touch screens only, once: posters keep their buttons out of sight until you press and hold,
 * which nobody would guess. Goes away after a long press, a tap on Got it, or 9 seconds.
 */
export default function HoldHint() {
  // Server and first paint: hidden. Then: shown if this is a touch screen that hasn't seen it.
  const wanted = useSyncExternalStore(noSubscribe, wantedNow, () => false);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (!wanted || gone) return;
    remember();
    const done = () => setGone(true);
    const timer = setTimeout(done, 9000);
    window.addEventListener(HELD_EVENT, done);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(HELD_EVENT, done);
      wantedThisLoad = false;   // once shown, not again (even after leaving Stream and coming back)
    };
  }, [wanted, gone]);

  if (!wanted || gone) return null;
  return (
    <div className="hold-hint" role="status">
      <span className="hold-hint-icon" aria-hidden="true"><Pointer size={18} /></span>
      <p>Press and hold a poster for <strong>Watch later</strong> and <strong>Log it</strong>.</p>
      <button type="button" className="btn-secondary" onClick={() => setGone(true)}>Got it</button>
    </div>
  );
}
