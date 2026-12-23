'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Share, SquarePlus, X } from 'lucide-react';

/** Set once the tip is dismissed or the app is installed: it never comes back. */
const DONE_KEY = 'install_tip_done';
/** Pages opened this visit before the tip may show: not on arrival. */
const AFTER_PAGES = 3;
/** Never over these. */
const QUIET = /^\/(login|vault\/rate|stream\/(?!tmdb\/)[^/]+$)/;

interface InstallPrompt extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches
  || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isPhone = () => window.matchMedia('(max-width: 768px) and (pointer: coarse)').matches;
const done = () => { try { return localStorage.getItem(DONE_KEY) === '1'; } catch { return true; } };

/**
 * A one-time tip, on a phone, in the browser: Phantasm installs to the home screen and then
 * opens full screen like an app. Android gets the browser's own Install prompt; an iPhone gets
 * the two taps it takes in Safari's Share menu.
 */
export default function InstallTip() {
  const pathname = usePathname();
  const [kind, setKind] = useState<'prompt' | 'ios' | null>(null);
  const [show, setShow] = useState(false);
  const deferred = useRef<InstallPrompt | null>(null);
  const pages = useRef<string[]>([]);

  // What this browser can do: the Android prompt arrives as an event; Safari has the Share menu.
  useEffect(() => {
    if (done() || isStandalone() || !isPhone()) return;
    const onPrompt = (e: Event) => { e.preventDefault(); deferred.current = e as InstallPrompt; setKind('prompt'); };
    const onInstalled = () => { try { localStorage.setItem(DONE_KEY, '1'); } catch { /* blocked */ } setShow(false); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    const ios = isIos() ? requestAnimationFrame(() => setKind('ios')) : 0;
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      cancelAnimationFrame(ios);
    };
  }, []);

  // Only once you've looked around a little, and never over the player or a sign-in.
  useEffect(() => {
    // Each page counted once, however often this runs on it.
    if (pages.current.at(-1) !== pathname) pages.current.push(pathname);
    if (!kind || done() || pages.current.length < AFTER_PAGES || QUIET.test(pathname)) return;
    const t = setTimeout(() => setShow(true), 1200);
    return () => clearTimeout(t);
  }, [pathname, kind]);

  if (!show || !kind) return null;

  const close = () => {
    try { localStorage.setItem(DONE_KEY, '1'); } catch { /* blocked */ }
    setShow(false);
  };
  const install = async () => {
    const e = deferred.current;
    if (!e) return close();
    await e.prompt();
    await e.userChoice.catch(() => null);
    deferred.current = null;
    close();
  };

  return (
    <div className="install-tip" role="dialog" aria-labelledby="install-tip-title">
      <Image src="/apple-touch-icon.png" alt="" className="install-tip-icon" width={40} height={40} />
      <div className="install-tip-text">
        <p id="install-tip-title" className="install-tip-title">Put Phantasm on your home screen</p>
        {kind === 'ios' ? (
          <p className="install-tip-steps">
            Tap <Share size={14} aria-label="Share" /> then <span className="install-tip-step"><SquarePlus size={14} aria-hidden="true" /> Add to Home Screen</span>
          </p>
        ) : (
          <p className="install-tip-steps">It opens full screen, like an app.</p>
        )}
      </div>
      {kind === 'prompt' && <button type="button" className="btn-primary install-tip-go" onClick={install}>Install</button>}
      <button type="button" className="icon-btn install-tip-close" aria-label="Not now" onClick={close}><X size={16} aria-hidden="true" /></button>
    </div>
  );
}
