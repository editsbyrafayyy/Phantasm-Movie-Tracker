/**
 * Puts you back where you were on Stream. Opening a title notes the type, genre or search,
 * how many pages had loaded and the scroll position on this history entry; the browser's Back
 * (or the title page's own back button, which goes back) restores them. Arriving any other way
 * starts at the top.
 */
import type { MediaType } from './useBrowseFeed';

const KEY = 'stream_place';

export interface StreamPlace {
  mediaType: MediaType;
  query:     string;
  genre:     string | null;
  pages:     number;
  y:         number;
}

export function saveStreamPlace(place: StreamPlace) {
  window.history.replaceState({ ...window.history.state, [KEY]: place }, '');
}

export function streamPlace(): StreamPlace | null {
  const place = window.history.state?.[KEY] as StreamPlace | undefined;
  return place && (place.mediaType === 'movie' || place.mediaType === 'tv') ? place : null;
}
