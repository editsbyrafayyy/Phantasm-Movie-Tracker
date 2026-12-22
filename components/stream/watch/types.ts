/** A logged film, as the player page needs it. */
export type Logged = { id: string; total: number | null; recommend: string | null };

/** A score worth showing: entries logged without one are stored as 0. */
export const scored = (t: number | null): t is number => t !== null && t > 0;

/** Who has logged the film being watched. */
export type LoggedBy = { owner: Logged | null; mine: Logged | null; ownerName: string; isOwner: boolean };

/** A card in the player page's Up next row. */
export type NextFilm = {
  href: string;
  title: string;
  year: number | null;
  poster: string | null;
  total: number | null;
  recommend: string | null;
};
