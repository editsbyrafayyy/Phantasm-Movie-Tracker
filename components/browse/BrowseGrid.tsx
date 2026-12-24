'use client';

import { useCallback, useEffect, useId, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import WatchHistoryRow from '@/components/stream/WatchHistoryRow';
import MoodPanel from './MoodPicker';
import GenreRail, { GenreChips } from './GenreRail';
import BrowseToolbar from './BrowseToolbar';
import BrowseResults from './BrowseResults';
import Static from './Static';
import HoldHint from './HoldHint';
import { getGenreConfig } from './browseGenres';
import { useBrowseFeed, type FeedStart } from './useBrowseFeed';
import { saveStreamPlace, streamPlace } from './streamPlace';

interface BrowseGridProps {
  canSave?:        boolean;
  isUnrestricted?: boolean;
}

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;
const noSubscribe = () => () => {};

export default function BrowseGrid({ canSave = false, isUnrestricted = false }: BrowseGridProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const genres = getGenreConfig(isUnrestricted);

  // Coming back from a title: the same list, as far down as before. Not on a full page load,
  // where the first render has to match the server's. A `?q=` link (quick search) starts a search.
  const hydrating = useSyncExternalStore(noSubscribe, () => false, () => true);
  const [place] = useState(() => (hydrating ? null : streamPlace()));
  const [start] = useState<FeedStart | null>(() => {
    if (place) return place;
    const q = searchParams.get('q')?.trim();
    return q ? { mediaType: searchParams.get('type') === 'tv' ? 'tv' : 'movie', query: q, genre: null, pages: 1 } : null;
  });
  const feed = useBrowseFeed(genres.filterMap, start);
  // A new quick search while already on Stream.
  const urlQuery = searchParams.get('q')?.trim() ?? '';
  const [seenQuery, setSeenQuery] = useState(urlQuery);
  if (seenQuery !== urlQuery) {
    setSeenQuery(urlQuery);
    if (urlQuery) feed.setSearchQuery(urlQuery);
  }
  useBrowserLayoutEffect(() => {
    if (!place) return;
    const go = () => window.scrollTo({ top: place.y, behavior: 'instant' });
    go();
    const id = requestAnimationFrame(go);   // after the router's own scroll handling
    return () => cancelAnimationFrame(id);
  }, [place]);
  const notePlace = (e: React.MouseEvent) => {
    if (!(e.target as Element).closest('a[href]')) return;
    saveStreamPlace({ mediaType: feed.mediaType, query: feed.searchQuery, genre: feed.genre, pages: Math.max(1, feed.page), y: window.scrollY });
  };
  const [moodOpen, setMoodOpen] = useState(false);
  const moodPanelId = useId();
  const closeMood = useCallback(() => setMoodOpen(false), []);

  // canSave doubles as "signed in": guests can browse but the player is members-only.
  // Always one line, so the route skeleton can reserve it.
  const subtitle = feed.genre
    ? genres.descriptions[feed.genre]
    : canSave
      ? genres.descriptions.All
      : <><Link href="/login?next=/stream" className="browse-signin-link">Sign in</Link> to play anything here.</>;

  const trimmedSearch = feed.searchQuery.trim();

  return (
    <div className="browse-layout" onClickCapture={notePlace}>
      <div className="browse-container browse-container--inset">
        <PageHeader
          title="Stream"
          accent="tonight"
          eyebrow={feed.genre ?? undefined}
          subtitle={subtitle}
        />

        {canSave && <WatchHistoryRow />}

        <GenreChips
          items={genres.items}
          genre={feed.genre}
          onSelect={feed.selectGenre}
          isUnrestricted={isUnrestricted}
          wheel={(
            <GenreRail
              items={genres.items}
              descriptions={genres.descriptions}
              genre={feed.genre}
              onSelect={feed.selectGenre}
              isUnrestricted={isUnrestricted}
            />
          )}
        />

        <BrowseToolbar
          mediaType={feed.mediaType}
          onMediaType={feed.setMediaType}
          searchQuery={feed.searchQuery}
          onSearch={feed.setSearchQuery}
          onClearSearch={feed.clearSearch}
          isUnrestricted={isUnrestricted}
          moodOpen={moodOpen}
          onToggleMood={() => setMoodOpen(o => !o)}
          moodPanelId={moodPanelId}
        />
        <MoodPanel id={moodPanelId} open={moodOpen} onClose={closeMood} />

        {trimmedSearch && feed.suggestion && (
          <p className="browse-suggest" role="status">
            Did you mean{' '}
            <button type="button" className="browse-suggest-btn" onClick={() => feed.setSearchQuery(feed.suggestion!)}>
              {feed.suggestion}
            </button>?
          </p>
        )}

        <div className="browse-results-wrap">
          <Static channel={`${feed.mediaType}|${feed.genre ?? ''}`} busy={feed.swapping || feed.initialLoading} quiet={!!trimmedSearch} />
          <BrowseResults
            movies={feed.movies}
            mediaType={feed.moviesType}
            from={pathname}
            canSave={canSave}
            page={feed.page}
            hasMore={feed.hasMore}
            error={feed.error}
            initialLoading={feed.initialLoading}
            swapping={feed.swapping}
            loadingMore={feed.loadingMore}
            isEmpty={feed.isEmpty}
            autoLoadCapped={feed.autoLoadCapped}
            filterLabel={trimmedSearch || feed.genre}
            onClearFilters={feed.clearFilters}
            onRetry={feed.retry}
            onLoadMore={feed.loadMore}
            sentinelRef={feed.sentinelRef}
          />
        </div>
        {canSave && feed.movies.length > 0 && <HoldHint />}
      </div>
    </div>
  );
}
