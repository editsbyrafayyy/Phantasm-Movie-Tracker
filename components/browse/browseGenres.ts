// Genre taxonomy for the /stream discovery feed.
// Restricted users see horror subgenres; unrestricted users see every genre.

// Horror sub-genre labels
export const GENRE_ITEMS = [
  'All',
  'Slasher',
  'Psychological',
  'Supernatural & Ghosts',
  'Occult & Demonic',
  'Folk Horror',
  'Creature Feature',
  'Zombie',
  'Vampire',
  'Found Footage',
  'Body Horror',
  'Gothic Horror',
  'Survival Horror',
  'Sci-Fi Horror',
  'Horror Comedy',
  'Gore & Extreme',
  'Haunted House',
  'Cult Classic',
];

export const ALL_GENRES_ITEMS = [
  'All',
  'Action',
  'Adventure',
  'Animation & Anime',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Fantasy',
  'Sci-Fi',
  'Romance',
  'Thriller',
  'Slasher',
  'Psychological',
  'Supernatural & Ghosts',
  'Occult & Demonic',
  'Folk Horror',
  'Creature Feature',
  'Zombie',
  'Vampire',
  'Found Footage',
  'Body Horror',
  'Gothic Horror',
  'Survival Horror',
  'Sci-Fi Horror',
  'Horror Comedy',
  'Gore & Extreme',
  'Haunted House',
  'Cult Classic',
];

export interface GenreFilterConfig {
  genres?: string;
  keywords?: string;
  withoutGenres?: string;
  /** Leave out films too few people have rated: they're how off-topic titles crept in. */
  minVotes?: number;
  /** TMDB order; popularity when not given. */
  sort?: 'popularity.desc' | 'vote_count.desc' | 'vote_average.desc';
  /** Only films released on or before this date (YYYY-MM-DD). */
  releasedBefore?: string;
}

// Every horror row requires Horror (27), and its keywords are TMDB's own, looked up by name
// (`npm run check:genres` prints each keyword's name and the films a row brings up).
// Keywords are OR-ed: a film needs any one of them.
export const GENRE_FILTER_MAP: Record<string, GenreFilterConfig> = {
  'Slasher': {
    genres: '27',
    keywords: '12339|305666|302068|10714',            // slasher, masked killer, final girl, serial killer
    minVotes: 50,
  },
  'Psychological': {
    genres: '27',
    keywords: '295907|12565|3298|41329|6255|267689',  // psychological horror / thriller, hallucination, mental illness, insanity, gaslighting
    minVotes: 50,
  },
  'Supernatural & Ghosts': {
    genres: '27',
    keywords: '162846|10224|256183|3350|163186|198331', // ghost, haunting, supernatural horror, poltergeist, séance, vengeful spirit
    minVotes: 50,
  },
  'Occult & Demonic': {
    genres: '27',
    keywords: '156174|9712|161261|2626|15001|3099|40931|6158|4720', // occult, possession, demonic possession, exorcism, demon, satanism, witchcraft, cult, ritual
    minVotes: 50,
  },
  'Folk Horror': {
    genres: '27',
    keywords: '209568|178856|155071|287097|177894|162745', // folk horror, folklore, pagan, pagan cult, witch hunt, ritual sacrifice
    minVotes: 25,
  },
  'Creature Feature': {
    genres: '27',
    keywords: '158126|1299|11100|33696|3888|15097|161791|12564|12616', // creature feature, monster, giant monster, sea monster, giant spider, shark, kaiju, werewolf, dinosaur
    minVotes: 50,
  },
  'Zombie': {
    genres: '27',
    keywords: '12377|186565',                         // zombie, zombie apocalypse
    minVotes: 50,
  },
  'Vampire': {
    genres: '27',
    keywords: '3133',                                 // vampire
    minVotes: 50,
  },
  'Found Footage': {
    genres: '27',
    keywords: '163053|11800|322394',                  // found footage, mockumentary, horror mockumentary
    minVotes: 40,
  },
  'Body Horror': {
    genres: '27',
    keywords: '283085|2766|157634|4884|233300',       // body horror, mutation, parasite, infection, genetic mutation
    minVotes: 40,
  },
  'Gothic Horror': {
    genres: '27',
    keywords: '15032|33505|221882|179433|8250|190821', // gothic horror, gothic, gothic romance, haunted castle, victorian england, family curse
    minVotes: 25,
  },
  'Survival Horror': {
    genres: '27',
    keywords: '50009|10349|18029|3593|9743|15378|14903', // survival horror, survival, trapped, wilderness, stranded, backwoods, home invasion
    minVotes: 50,
  },
  'Sci-Fi Horror': {
    genres: '27,878',
    keywords: '9951|1612|4565|10125|320052|220392|215959', // alien, spacecraft, dystopia, mad scientist, space horror, alien parasites, cosmic horror
    minVotes: 50,
  },
  'Horror Comedy': {
    genres: '27,35',
    minVotes: 50,
  },
  'Gore & Extreme': {
    genres: '27',
    keywords: '10292|344603|384154|13006|193698|262404|189921', // gore, splatter, splatter horror, torture, torture porn, extreme violence, video nasty
    minVotes: 50,
  },
  'Haunted House': {
    genres: '27',
    keywords: '3358|230191|179433|3350',              // haunted house, haunted, haunted castle, poltergeist
    minVotes: 50,
  },
  'Cult Classic': {
    genres: '27',
    keywords: '11034|11532|2804|189921|285961',       // b movie, grindhouse, exploitation, video nasty, low budget
    minVotes: 80,
    sort: 'vote_count.desc',
    releasedBefore: '2005-12-31',
  },
};

export const ALL_GENRES_FILTER_MAP: Record<string, GenreFilterConfig> = {
  ...GENRE_FILTER_MAP,
  'Action': { genres: '28' },
  'Adventure': { genres: '12' },
  'Animation & Anime': { genres: '16' },
  'Comedy': { genres: '35' },
  'Crime': { genres: '80' },
  'Documentary': { genres: '99' },
  'Drama': { genres: '18' },
  'Fantasy': { genres: '14' },
  'Sci-Fi': { genres: '878' },
  'Romance': { genres: '10749' },
  'Thriller': { genres: '53' },
};

export const GENRE_DESCRIPTIONS: Record<string, string> = {
  'All': 'Popular horror and thriller titles, newest and most-watched first.',
  'Slasher': 'Masked killers, body counts and final girls.',
  'Psychological': 'Paranoia, unreliable narrators and minds coming apart.',
  'Supernatural & Ghosts': 'Hauntings, apparitions and poltergeists.',
  'Occult & Demonic': 'Cults, rituals, possessions and exorcisms.',
  'Folk Horror': 'Pagan rites and isolated rural communities.',
  'Creature Feature': 'Monsters, predators and things from elsewhere.',
  'Zombie': 'Outbreaks, the undead and what is left after.',
  'Vampire': 'Bloodsuckers, old and new.',
  'Found Footage': 'Recovered tapes, handheld POV and mockumentaries.',
  'Body Horror': 'Mutation, infection and decay.',
  'Gothic Horror': 'Old houses, family curses and period dread.',
  'Survival Horror': 'Traps, wilderness and staying alive.',
  'Sci-Fi Horror': 'Space, aliens and technology gone wrong.',
  'Horror Comedy': 'Horror played for laughs.',
  'Gore & Extreme': 'Splatter and shock. Not for everyone.',
  'Haunted House': 'Houses that do not want you there.',
  'Cult Classic': 'Midnight movies, grindhouse and B-movies.',
};

export const ALL_GENRE_DESCRIPTIONS: Record<string, string> = {
  ...GENRE_DESCRIPTIONS,
  'All': 'Popular films and series across every genre.',
  'Action': 'Stunts, fights and chases.',
  'Adventure': 'Quests, journeys and expeditions.',
  'Animation & Anime': 'Animated features and anime series.',
  'Comedy': 'Satire, rom-coms and slapstick.',
  'Crime': 'Heists, detectives and the underworld.',
  'Documentary': 'True stories, history and nature.',
  'Drama': 'Character-driven stories.',
  'Fantasy': 'Magic, myths and other worlds.',
  'Sci-Fi': 'Space, time travel and the future.',
  'Romance': 'Love stories.',
  'Thriller': 'Conspiracies, suspense and twists.',
};

export interface GenreConfig {
  items:        string[];
  filterMap:    Record<string, GenreFilterConfig>;
  descriptions: Record<string, string>;
}

const RESTRICTED: GenreConfig   = { items: GENRE_ITEMS, filterMap: GENRE_FILTER_MAP, descriptions: GENRE_DESCRIPTIONS };
const UNRESTRICTED: GenreConfig = { items: ALL_GENRES_ITEMS, filterMap: ALL_GENRES_FILTER_MAP, descriptions: ALL_GENRE_DESCRIPTIONS };

/** Stable (module-level) config object so hooks can depend on it safely. */
export function getGenreConfig(isUnrestricted: boolean): GenreConfig {
  return isUnrestricted ? UNRESTRICTED : RESTRICTED;
}
