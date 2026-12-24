'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { RefreshCw, X } from 'lucide-react';
import { useAuth } from '@/components/layout/AuthProvider';

const CHECK_EVERY_MS = 15 * 60 * 1000;

async function liveVersion(): Promise<string | null> {
  try {
    const res = await fetch('/api/version', { cache: 'no-store' });
    return res.ok ? ((await res.json()) as { id: string | null }).id : null;
  } catch {
    return null;   // offline: try again later
  }
}

const PAGES_FOR_KEY = 'offline_pages_for';
const isVaultPage = (path: string) => path === '/vault' || (/^\/vault\/[\w-]+$/.test(path) && path !== '/vault/rate');

/** Tell the service worker something, once it's running (never, in development). */
function tellWorker(message: { type: string; url?: string }) {
  navigator.serviceWorker?.ready.then(reg => reg.active?.postMessage(message)).catch(() => {});
}

/**
 * Quiet background jobs for the whole site:
 *  - registers the service worker (public/sw.js): an offline page, and your Vault without signal;
 *  - in the installed app, asks it to keep each Vault page you open, and to forget them all
 *    when a different person signs in or you sign out;
 *  - notices when a newer version has been deployed and offers a reload.
 */
export default function AppUpdates() {
  const [ready, setReady] = useState(false);
  const pathname = usePathname();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    const register = () => { navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {}); };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
    return () => window.removeEventListener('load', register);
  }, []);

  // Kept pages belong to whoever was signed in when they were kept.
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || loading || !('serviceWorker' in navigator)) return;
    const now = user?.id ?? 'guest';
    try {
      const before = localStorage.getItem(PAGES_FOR_KEY);
      if (before && before !== now) tellWorker({ type: 'forget-pages' });
      localStorage.setItem(PAGES_FOR_KEY, now);
    } catch { /* storage blocked */ }
  }, [user?.id, loading]);

  // In the installed app, a Vault page opened without a full page load is kept for offline too.
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || loading || !isVaultPage(pathname) || !('serviceWorker' in navigator)) return;
    if (!window.matchMedia('(display-mode: standalone)').matches && !(navigator as { standalone?: boolean }).standalone) return;
    const t = setTimeout(() => tellWorker({ type: 'keep-page', url: pathname }), 3000);
    return () => clearTimeout(t);
  }, [pathname, loading]);

  useEffect(() => {
    let baseline: string | null | undefined;
    let last = 0;
    let stopped = false;
    const check = async () => {
      if (stopped || document.visibilityState !== 'visible') return;
      last = Date.now();
      const id = await liveVersion();
      if (stopped || !id) return;
      if (baseline === undefined) baseline = id;
      else if (id !== baseline) setReady(true);
    };
    // The first look sets the baseline; after that, on coming back to the tab and every 15 minutes.
    const first = setTimeout(check, 4000);
    const timer = setInterval(check, CHECK_EVERY_MS);
    const onVisible = () => { if (Date.now() - last > 60_000) check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  if (!ready) return null;
  return (
    <div className="update-bar" role="status">
      <RefreshCw size={16} aria-hidden="true" />
      <p>A new version of Phantasm is ready.</p>
      <button type="button" className="btn-primary" onClick={() => window.location.reload()}>Reload</button>
      <button type="button" className="icon-btn" aria-label="Later" onClick={() => setReady(false)}><X size={16} aria-hidden="true" /></button>
    </div>
  );
}
