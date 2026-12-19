const OWNER = process.env.NEXT_PUBLIC_OWNER_USERNAME ?? 'Rafayyy';

/** The parts of /taste that never change, shared with its loading screen. */
export const TASTE_HEADER = {
  title:    `${OWNER}’s`,
  accent:   'taste',
  eyebrow:  'My ratings, in numbers',
  subtitle: 'Everything on this page is pulled from my own ratings. It started as a Google Sheet I used to track horror movies with friends, and ended up as whatever this is now.',
};
export const TASTE_HEADLINE = ['Films in the vault', 'Average score', 'Hours watched', 'Rated Peak'];
