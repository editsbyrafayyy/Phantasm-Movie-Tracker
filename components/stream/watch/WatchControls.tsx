'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Check, Clapperboard, Download, Lightbulb, LightbulbOff, Maximize2, Minimize2, Plus, Share2, SkipForward } from 'lucide-react';
import MoreMenu from '@/components/ui/MoreMenu';
import { scored, type Logged } from './types';

const noop = () => () => {};

/**
 * Under the video: which source to play from, then the film's actions.
 * Picking a source only calls `onSource`; the player decides what that means.
 */
export default function WatchControls({
  count, active, onSource, nudge,
  trailer, showingTrailer, onTrailer,
  mine, addHref, onDownload, onShare,
  next, lights, onLights,
  fullscreen, onFullscreen,
}: {
  count: number;
  active: number | null;
  onSource: (i: number) => void;
  nudge: boolean;
  trailer: boolean;
  showingTrailer: boolean;
  onTrailer: () => void;
  mine: Logged | null;
  addHref: string;
  onDownload: () => void;
  onShare: () => void;
  /** A show's next episode. */
  next: { href: string; label: string } | null;
  lights: boolean;
  onLights: () => void;
  fullscreen: boolean;
  onFullscreen: () => void;
}) {
  // iPhones can't put a page element full screen, so the button only shows where it works.
  const canFullscreen = useSyncExternalStore(noop, () => !!document.fullscreenEnabled, () => false);
  return (
    <div className="watch-controls">
      {count > 0 && (
        <div className="watch-sources" role="group" aria-labelledby="watch-sources-label">
          <span id="watch-sources-label" className="watch-sources-label">Source</span>
          {Array.from({ length: count }, (_, i) => (
            <button
              key={i}
              type="button"
              className="watch-source"
              aria-pressed={active === i}
              aria-label={`Source ${i + 1}`}
              onClick={() => onSource(i)}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}

      <div className="watch-actions">
        {trailer && (
          <button type="button" className={`btn-secondary${showingTrailer ? ' is-active' : ''}`} aria-pressed={showingTrailer} onClick={onTrailer}>
            <Clapperboard size={16} aria-hidden="true" />
            {showingTrailer ? 'Back to the film' : 'Trailer'}
          </button>
        )}
        {mine ? (
          <Link href={`/vault/${mine.id}`} className="btn-secondary watch-logged">
            <Check size={16} aria-hidden="true" />
            Logged{scored(mine.total) && <span className="watch-logged-score">{mine.total}</span>}
          </Link>
        ) : (
          <Link href={addHref} className="btn-secondary">
            <Plus size={16} aria-hidden="true" />
            Log it
          </Link>
        )}
        {next && (
          <Link href={next.href} className="btn-secondary" scroll={false}>
            <SkipForward size={16} aria-hidden="true" />
            Next: {next.label}
          </Link>
        )}
        <button
          type="button"
          className={`btn-secondary watch-icon-action watch-lights${lights ? ' is-active' : ''}`}
          aria-pressed={lights}
          aria-label="Lights out"
          title={lights ? 'Lights on (Esc)' : 'Lights out'}
          onClick={onLights}
        >
          {lights ? <Lightbulb size={16} aria-hidden="true" /> : <LightbulbOff size={16} aria-hidden="true" />}
        </button>
        {canFullscreen && (
          <button type="button" className="btn-secondary watch-icon-action watch-fullscreen" onClick={onFullscreen} aria-label={fullscreen ? 'Leave full screen' : 'Full screen'} title={fullscreen ? 'Leave full screen' : 'Full screen'}>
            {fullscreen ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
          </button>
        )}
        <MoreMenu
          className="watch-more"
          items={[
            { label: 'Share', icon: <Share2 size={16} aria-hidden="true" />, onSelect: onShare },
            { label: 'Download', icon: <Download size={16} aria-hidden="true" />, onSelect: onDownload },
          ]}
        />
      </div>

      {count > 1 && (
        <p className={`watch-sources-hint${nudge ? ' is-nudging' : ''}`}>
          Black screen or pop-ups? Try the next source. An ad blocker helps too.
        </p>
      )}
    </div>
  );
}
