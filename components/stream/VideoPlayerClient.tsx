'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, X } from 'lucide-react';
import WatchBack from './watch/WatchBack';
import WatchControls from './watch/WatchControls';
import WatchEpisodes from './watch/WatchEpisodes';
import UpNext from './watch/UpNext';
import DownloadDialog from './watch/DownloadDialog';
import WatchNudge from './watch/WatchNudge';
import { useShare } from '@/components/ui/useShare';
import { WatchHead, WatchRest } from './watch/WatchInfo';
import type { LoggedBy, NextFilm } from './watch/types';

interface CastMember {
  name: string;
  character?: string | null;
  profile_path: string | null;
}

interface ServerSource {
  id: string;
  name: string;
  url: string;
}

interface Props {
  sources:      ServerSource[];
  title:        string;
  type:         'movie' | 'tv';
  imdbId:       string;
  tmdbId?:      string | null;
  poster_url?:  string | null;
  backdrop_url?: string | null;
  plot?:        string | null;
  cast_list?:   CastMember[] | string[] | null;
  genre_tags?:  string[] | null;
  year?:        number | null;
  director?:    string | null;
  runtime_min?: number | null;
  imdb_rating?: number | null;
  status?:      string;
  aired?:       string;
  trailerKey?:  string;
  playlist:     string[]; // array of movie IDs in this slideshow
  currentId:    string;
  season?:      number;
  episode?:     number;
  seasons?: {
    air_date?: string;
    episode_count?: number;
    id: number;
    name: string;
    overview?: string;
    poster_path?: string | null;
    season_number: number;
    vote_average?: number;
  }[];
  /** Who has logged this film, for the verdict beside the title. */
  logged?:      LoggedBy;
  upNext?:      NextFilm[];
  /** The subgenre Up next is drawn from; null when it's trending films instead. */
  upNextFrom?:  string | null;
  /** Where Back goes when you didn't arrive from inside the app. */
  backHref?:    string;
  /** The page to share: the film's vault page when it has one. */
  shareHref?:   string;
}

export default function VideoPlayerClient({
  sources,
  title,
  type,
  imdbId,
  tmdbId,
  poster_url,
  plot,
  cast_list,
  genre_tags,
  year,
  director,
  imdb_rating,
  runtime_min,
  status = 'Released',
  aired = '',
  trailerKey = '',
  playlist = [],
  currentId,
  season = 1,
  episode = 1,
  seasons = [],
  logged,
  upNext = [],
  upNextFrom = null,
  backHref = '/stream',
  shareHref,
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const [sourceIdx, setSourceIdx] = useState(0);
  const [showTrailer, setShowTrailer] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Fullscreen event listeners
  useEffect(() => {
    const handler = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handler);
    document.addEventListener('webkitfullscreenchange', handler);
    document.addEventListener('mozfullscreenchange', handler);
    document.addEventListener('msfullscreenchange', handler);
    return () => {
      document.removeEventListener('fullscreenchange', handler);
      document.removeEventListener('webkitfullscreenchange', handler);
      document.removeEventListener('mozfullscreenchange', handler);
      document.removeEventListener('msfullscreenchange', handler);
    };
  }, []);

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      const el = playerContainerRef.current;
      if (!el) return;
      if (el.requestFullscreen) {
        el.requestFullscreen();
      } else if ((el as any).webkitRequestFullscreen) {
        (el as any).webkitRequestFullscreen();
      } else if ((el as any).mozRequestFullScreen) {
        (el as any).mozRequestFullScreen();
      } else if ((el as any).msRequestFullscreen) {
        (el as any).msRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if ((document as any).webkitExitFullscreen) {
        (document as any).webkitExitFullscreen();
      } else if ((document as any).mozCancelFullScreen) {
        (document as any).mozCancelFullScreen();
      } else if ((document as any).msExitFullscreen) {
        (document as any).msExitFullscreen();
      }
    }
  }

  // TV episode list state
  const [episodes, setEpisodes] = useState<any[]>([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [activeSeason, setActiveSeason] = useState(season);
  const [watchedEpisodes, setWatchedEpisodes] = useState<Record<string, boolean>>({});
  const [showFallback, setShowFallback] = useState(false);

  // Fallback timer for server sources
  useEffect(() => {
    setShowFallback(false);
    const t = setTimeout(() => setShowFallback(true), 4000);
    return () => clearTimeout(t);
  }, [sourceIdx, showTrailer]);

  // Sync activeSeason when season prop changes (e.g. on URL navigation)
  useEffect(() => {
    setActiveSeason(season);
  }, [season]);

  // Fetch episodes for the active season
  useEffect(() => {
    if (type !== 'tv' || !tmdbId) return;
    setEpisodesLoading(true);
    fetch(`/api/tmdb/tv/${tmdbId}/season/${activeSeason}`)
      .then(res => res.json())
      .then(data => {
        setEpisodes(data.episodes || []);
        setEpisodesLoading(false);
      })
      .catch(err => {
        console.error(err);
        setEpisodesLoading(false);
      });
  }, [tmdbId, activeSeason, type]);

  // Load watched state from localStorage on mount/id change
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(`watched:${tmdbId || imdbId}`);
      if (stored) {
        try {
          setWatchedEpisodes(JSON.parse(stored));
        } catch (e) {
          console.error(e);
        }
      } else {
        setWatchedEpisodes({});
      }
    }
  }, [tmdbId, imdbId]);

  // Write to watch history on mount so the Stream Hub can surface "Pick up where you left off"
  useEffect(() => {
    if (typeof window === 'undefined' || !title) return;
    const HISTORY_KEY = 'vault_watch_history';
    const MAX_ITEMS   = 20;
    const TTL_MS      = 30 * 24 * 60 * 60 * 1000; // 30 days
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      const existing: Array<{ id: string; title: string; poster_url: string | null; type: string; watchedAt: number }> =
        raw ? JSON.parse(raw) : [];
      // Remove stale (>30d) and the current id if already present
      const now = Date.now();
      const filtered = existing.filter(
        e => (now - e.watchedAt) < TTL_MS && e.id !== (tmdbId || imdbId)
      );
      const next = [
        { id: tmdbId || imdbId, title, poster_url: poster_url ?? null, type, watchedAt: now },
        ...filtered,
      ].slice(0, MAX_ITEMS);
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    } catch { /* silent — never break the player */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imdbId, tmdbId]); // only re-run if the movie changes

  // Listen for video progress postMessages from supported embed providers
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentMediaId = tmdbId || imdbId;
    if (!currentMediaId) return;

    const handleMessage = (event: MessageEvent) => {
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (!data || typeof data !== 'object') return;

        let curTime: number | undefined;
        let dur: number | undefined;
        let prog: number | undefined;

        if (typeof data.currentTime === 'number' && typeof data.duration === 'number') {
          curTime = data.currentTime;
          dur = data.duration;
        } else if (typeof data.time === 'number' && typeof data.duration === 'number') {
          curTime = data.time;
          dur = data.duration;
        } else if (typeof data.progress === 'number') {
          prog = data.progress <= 1 ? Math.round(data.progress * 100) : Math.round(data.progress);
        } else if (typeof data.percentage === 'number') {
          prog = Math.round(data.percentage);
        }

        if (curTime && dur && dur > 0) {
          prog = Math.round((curTime / dur) * 100);
        }

        if (typeof prog === 'number' && prog > 0) {
          const HISTORY_KEY = 'vault_watch_history';
          const raw = localStorage.getItem(HISTORY_KEY);
          if (raw) {
            const list: Array<{ id: string; [key: string]: any }> = JSON.parse(raw);
            const idx = list.findIndex(e => e.id === currentMediaId);
            if (idx !== -1) {
              list[idx].progress = prog;
              if (curTime) list[idx].currentTime = curTime;
              if (dur) list[idx].duration = dur;
              if (prog >= 85) {
                list[idx].completed = true;
              }
              localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
            }
          }
        }
      } catch { /* ignore malformed postMessages */ }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [tmdbId, imdbId]);

  const syncWatchHistoryCompletion = (isComplete: boolean) => {
    try {
      const currentMediaId = tmdbId || imdbId;
      if (!currentMediaId) return;
      const HISTORY_KEY = 'vault_watch_history';
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) {
        const list: Array<{ id: string; [key: string]: any }> = JSON.parse(raw);
        const idx = list.findIndex(e => e.id === currentMediaId);
        if (idx !== -1) {
          list[idx].completed = isComplete;
          if (isComplete) list[idx].progress = 100;
          localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
        }
      }
    } catch { /* ignore */ }
  };

  const toggleWatched = (s: number, epNum: number) => {
    const key = `${s}:${epNum}`;
    const newWatched = { ...watchedEpisodes, [key]: !watchedEpisodes[key] };
    setWatchedEpisodes(newWatched);
    localStorage.setItem(`watched:${tmdbId || imdbId}`, JSON.stringify(newWatched));

    const totalEps = episodes.length;
    const watchedEpsCount = episodes.filter(ep => newWatched[`${activeSeason}:${ep.episode_number}`]).length;
    const isShowComplete = totalEps > 0 && (watchedEpsCount / totalEps) >= 0.85;
    syncWatchHistoryCompletion(isShowComplete);
  };

  const seasonEpisodesCount = episodes.length;
  const isAllWatched = seasonEpisodesCount > 0 && episodes.every(ep => watchedEpisodes[`${activeSeason}:${ep.episode_number}`]);

  const toggleSelectAll = () => {
    const willWatch = !isAllWatched;
    const newWatched = { ...watchedEpisodes };
    episodes.forEach(ep => {
      newWatched[`${activeSeason}:${ep.episode_number}`] = willWatch;
    });
    setWatchedEpisodes(newWatched);
    localStorage.setItem(`watched:${tmdbId || imdbId}`, JSON.stringify(newWatched));
    syncWatchHistoryCompletion(willWatch);
  };

  const failed = sources.length === 0;
  const currentSource = sources[sourceIdx];

  // Resolve active URL
  const embedUrl = currentSource?.url ?? '';

  // Parse playlist positions
  const currentIdx = playlist.indexOf(currentId);
  const prevId = currentIdx > 0 ? playlist[currentIdx - 1] : null;

  // ── The page around the video ──────────────────────────────────────────
  const { share, toastEl } = useShare();

  // Lights out: everything but the video fades back. Esc brings it back.
  const [lights, setLights] = useState(false);
  useEffect(() => {
    if (!lights) return;
    const root = document.documentElement;
    root.classList.add('lights-out');
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setLights(false); };
    window.addEventListener('keydown', onKey);
    return () => { root.classList.remove('lights-out'); window.removeEventListener('keydown', onKey); };
  }, [lights]);

  // A show: the episode after any given one, by the season lengths TMDB gives.
  const episodesIn = useCallback((n: number) =>
    seasons.find(x => x.season_number === n)?.episode_count ?? (n === activeSeason ? episodes.length : 0),
  [seasons, activeSeason, episodes.length]);
  const after = useCallback((s: number, e: number) => {
    if (e < episodesIn(s)) return { s, e: e + 1 };
    if (seasons.some(x => x.season_number === s + 1)) return { s: s + 1, e: 1 };
    return null;
  }, [episodesIn, seasons]);
  const typeParam = searchParams.get('type');
  const episodeHref = (s: number, e: number) => `/stream/${currentId}?s=${s}&e=${e}${typeParam ? `&type=${typeParam}` : ''}`;
  const nextUp = type === 'tv' ? after(season, episode) : null;
  const next = nextUp && {
    href: episodeHref(nextUp.s, nextUp.e),
    label: nextUp.s === season ? `E${nextUp.e}` : `S${nextUp.s} · E${nextUp.e}`,
  };
  // Where you'd pick up: the episode after the last one ticked, unless that's the one playing.
  const continueAt = useMemo(() => {
    if (type !== 'tv') return null;
    let last: [number, number] | null = null;
    for (const [k, on] of Object.entries(watchedEpisodes)) {
      if (!on) continue;
      const [s, e] = k.split(':').map(Number);
      if (!last || s > last[0] || (s === last[0] && e > last[1])) last = [s, e];
    }
    const n = last && after(last[0], last[1]);
    return n && !(n.s === season && n.e === episode) ? n : null;
  }, [type, watchedEpisodes, after, season, episode]);
  // A finished episode is ticked off for you.
  const markEpisodeDone = useCallback(() => {
    setWatchedEpisodes(prev => {
      const key = `${season}:${episode}`;
      if (prev[key]) return prev;
      const marked = { ...prev, [key]: true };
      try { localStorage.setItem(`watched:${tmdbId || imdbId}`, JSON.stringify(marked)); } catch { /* storage blocked */ }
      return marked;
    });
  }, [season, episode, tmdbId, imdbId]);
  const addHref = imdbId ? `/add?omdbId=${imdbId}&title=${encodeURIComponent(title)}` : `/add?tmdbId=${tmdbId || ''}&title=${encodeURIComponent(title)}`;

  return (
    <div className="watch-page">
      <div className="watch-layout">
        <WatchBack href={backHref} />

        <div className="watch-main">
          <div className="watch-stage">
              {/* 16:9 Video Player Wrap */}
              <div 
                ref={playerContainerRef}
                className="watch-iframe-container" 
                style={{ position: 'relative', width: '100%', aspectRatio: '16/9', background: '#000', borderRadius: 12, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.06)', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}
              >
            
                {/* Playlist Nav Chevrons */}
                {prevId && (
                  <button 
                    onClick={() => { setShowTrailer(false); router.push(`/stream/${prevId}`); }}
                    className="watch-nav-btn left"
                    style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', width: 44, height: 44, borderRadius: '50%', background: 'rgba(0,0,0,0.6)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 10, transition: 'all 0.2s' }}
                    aria-label="Previous movie"
                  >
                    <ChevronLeft size={24} />
                  </button>
                )}

                {/* Video Iframe */}
                {failed ? (
                  <div className="watch-unavailable" style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                    <p>No streams are available for this title right now.</p>
                  </div>
                ) : (
                  <iframe
                    key={showTrailer ? `trailer-${trailerKey}` : embedUrl}
                    src={showTrailer ? `https://www.youtube.com/embed/${trailerKey}?autoplay=1` : embedUrl}
                    className="watch-iframe"
                    style={{ width: '100%', height: '100%', border: 'none' }}
                    allow="autoplay; fullscreen; encrypted-media; picture-in-picture; clipboard-write"
                    allowFullScreen
                    referrerPolicy="origin"
                    title={title}
                  />
                )}

                {/* Trailer overlay header */}
                {showTrailer && (
                  <div style={{ position: 'absolute', top: 16, left: 16, background: 'rgba(0,0,0,0.85)', padding: '6px 12px', borderRadius: 6, display: 'flex', alignItems: 'center', gap: 8, border: '1px solid rgba(255,255,255,0.15)', zIndex: 12 }}>
                    <span style={{ fontSize: 12, color: 'var(--red)', fontWeight: 700 }}>NOW PLAYING: Official Trailer</span>
                    <button 
                      onClick={() => setShowTrailer(false)} 
                      style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: 0 }}
                      aria-label="Close trailer"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>
          </div>

          <WatchNudge
            historyId={tmdbId || imdbId}
            type={type}
            title={title}
            mine={logged?.mine ?? null}
            addHref={addHref}
            season={season}
            episode={episode}
            next={next}
            onEpisodeDone={markEpisodeDone}
          />

          <WatchControls
            count={sources.length}
            active={showTrailer ? null : sourceIdx}
            onSource={i => { setSourceIdx(i); setShowTrailer(false); }}
            nudge={showFallback && !showTrailer}
            trailer={!!trailerKey}
            showingTrailer={showTrailer}
            onTrailer={() => setShowTrailer(!showTrailer)}
            mine={logged?.mine ?? null}
            addHref={addHref}
            onDownload={() => setShowDownloadModal(true)}
            onShare={() => void share(title, shareHref ?? backHref)}
            next={next}
            lights={lights}
            onLights={() => setLights(l => !l)}
            fullscreen={isFullscreen}
            onFullscreen={toggleFullscreen}
          />

          {type === 'tv' && (
            <WatchEpisodes
              seasons={seasons}
              season={activeSeason}
              onSeason={setActiveSeason}
              episodes={episodes}
              loading={episodesLoading}
              watched={watchedEpisodes}
              onToggle={toggleWatched}
              allWatched={isAllWatched}
              onToggleAll={toggleSelectAll}
              playing={{ season, episode }}
              episodeHref={episodeHref}
              resume={continueAt && { href: episodeHref(continueAt.s, continueAt.e), label: `S${continueAt.s} · E${continueAt.e}` }}
            />
          )}

          <UpNext films={upNext} from={upNextFrom} ownerName={logged?.ownerName ?? 'Rafayyy'} />
        </div>

        <div className="watch-side">
          <WatchHead
            title={title}
            type={type}
            year={year}
            runtime={runtime_min}
            director={director}
            rating={imdb_rating}
            status={status}
            aired={aired}
            logged={logged}
          />
          <WatchRest plot={plot} genres={genre_tags} cast={cast_list as CastMember[] | null | undefined} />
        </div>
      </div>

      {showDownloadModal && <DownloadDialog title={title} year={year} onClose={() => setShowDownloadModal(false)} />}
      {toastEl}
    </div>
  );
}
