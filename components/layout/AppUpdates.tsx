'use client';

import { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';

const CHECK_EVERY_MS = 15 * 60 * 1000;

async function liveVersion(): Promise<string | null> {
  try {
    const res = await fetch('/api/version', { cache: 'no-store' });
    return res.ok ? ((await res.json()) as { id: string | null }).id : null;
  } catch {
    return null;   // offline: try again later
  }
}

/**
 * Two quiet background jobs for the whole site:
 *  - registers the service worker, which only shows an offline page when there's no connection;
 *  - notices when a newer version has been deployed and offers a reload.
 */
export default function AppUpdates() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    const register = () => { navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {}); };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
    return () => window.removeEventListener('load', register);
  }, []);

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
