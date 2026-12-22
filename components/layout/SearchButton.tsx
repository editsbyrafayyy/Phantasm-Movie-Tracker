'use client';

import { Search } from 'lucide-react';

/** Event that opens the quick search (GlobalShortcuts listens); Ctrl/⌘K does the same. */
export const OPEN_SEARCH = 'phantasm:search';

/** The quick search, one tap away in the top bar: films in the vault, Stream, and every page. */
export default function SearchButton() {
  return (
    <button
      type="button"
      className="icon-btn navbar-search"
      aria-label="Search"
      aria-keyshortcuts="Control+K Meta+K"
      data-tip="Search · Ctrl K"
      onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH))}
    >
      <Search size={18} aria-hidden="true" />
    </button>
  );
}
