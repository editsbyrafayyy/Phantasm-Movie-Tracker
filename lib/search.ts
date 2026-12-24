/**
 * Forgiving text search, shared by every search box in Phantasm.
 *
 * Ignores case, accents and punctuation; treats "&" as "and" and II…IX as 2…9; words can come
 * in any order, the last one half-typed; and a small typo still matches (one wrong letter in a
 * word of 4+, two in a word of 8+). Results are ranked: an exact title beats one that starts
 * with what you typed, which beats a word inside it, which beats a typo, which beats a match
 * in a lesser field (director, cast…).
 */

const ROMAN: Record<string, string> = { ii: '2', iii: '3', iv: '4', vi: '6', vii: '7', viii: '8', ix: '9' };
const ARTICLES = new Set(['the', 'a', 'an']);
/** Words people type for the way they sound: "talk 2 me", "it chapter 2", "u". */
const SOUNDS: Record<string, string[]> = {
  '2': ['to', 'too', 'two'], two: ['2'], '3': ['three'], three: ['3'], '4': ['for', 'four'], four: ['4'],
  u: ['you'], r: ['are'], n: ['and'],
};

/** Lowercase, no accents, "&" → "and", apostrophes dropped ("don't" → "dont"), other punctuation → spaces. */
export function normalize(s: string): string {
  return s
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Tokenising the same titles on every keystroke adds up; keep the recent ones.
const tokenCache = new Map<string, string[]>();
function tokensOf(s: string): string[] {
  let t = tokenCache.get(s);
  if (!t) {
    t = normalize(s).split(' ').filter(Boolean).map(w => ROMAN[w] ?? w);
    if (tokenCache.size > 8000) tokenCache.clear();
    tokenCache.set(s, t);
  }
  return t;
}

/** Edit distance counting a swap of two neighbouring letters as one edit; gives up past `max`. */
export function editDistance(a: string, b: string, max = 2): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev2: number[] = new Array(b.length + 1).fill(0);
  let prev: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur: number[] = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    for (let j = 0; j <= b.length; j++) prev2[j] = prev[j];
    prev = cur;
  }
  return prev[b.length];
}

const allowedTypos = (len: number) => (len >= 8 ? 2 : 1);

/** `q` is `t` with one letter left out. */
function isMissingOne(q: string, t: string): boolean {
  let i = 0;
  while (i < q.length && q[i] === t[i]) i++;
  return q.slice(i) === t.slice(i + 1);
}

/** How well one typed word matches one word of the text: 0 (not at all) to 1 (exactly). */
function wordScore(q: string, t: string): number {
  if (t === q) return 1;
  if (SOUNDS[q]?.includes(t)) return 0.85;
  if (t.startsWith(q)) return q.length === 1 ? 0.5 : 0.9;         // half-typed
  if (q.length < 3) return 0;
  if (q.length === 3) return t.length === 4 && isMissingOne(q, t) ? 0.6 : 0;   // "ded" for "dead"
  if (t.includes(q)) return 0.6;                                    // inside a word ("bound" in "spellbound")
  const max = allowedTypos(q.length);
  const d = editDistance(q, t, max);
  if (d <= max) return 0.8 - 0.15 * d;                              // typo in a whole word
  if (t.length > q.length) {                                        // typo in a half-typed word
    for (const len of [q.length, q.length + 1, q.length - 1]) {
      const dp = editDistance(q, t.slice(0, len), max);
      if (dp <= max) return 0.7 - 0.15 * dp;
    }
  }
  return 0;
}

export interface SearchField {
  text:    string | null | undefined;
  /** How much a match here counts: 1 for the title (the default), less for director, cast, notes. */
  weight?: number;
}

export interface PreparedQuery {
  raw:     string;
  words:   string[];
  /** The query's words run together, for "spiderman" vs "Spider-Man". */
  compact: string;
}

export function prepare(query: string): PreparedQuery {
  const all = tokensOf(query);
  const words = all.length > 1 ? all.filter(w => !ARTICLES.has(w)) : all;
  return { raw: query, words: words.length ? words : all, compact: all.join('') };
}

/**
 * 0 when the item doesn't match; otherwise higher is better. `slack`: how many typed words
 * may match nothing (for suggesting a title when the rest of it is clearly there).
 */
export function score(q: PreparedQuery, fields: SearchField[], slack = 0): number {
  if (!q.words.length) return 1;
  const fieldWords = fields.map(f => (f.text ? tokensOf(f.text) : []));
  let total = 0;
  for (const w of q.words) {
    let best = 0;
    fields.forEach((f, i) => {
      const weight = f.weight ?? 1;
      if (best >= weight) return;
      for (const t of fieldWords[i]) {
        const s = wordScore(w, t) * weight;
        if (s > best) { best = s; if (best >= weight) break; }
      }
    });
    if (!best) {
      // Words typed together that the title spells apart, or the other way round.
      const glued = fields.some((f, i) => (f.weight ?? 1) >= 1 && q.compact.length >= 4 && fieldWords[i].join('').includes(q.compact));
      if (glued) best = 0.8;
      else if (slack-- > 0) continue;
      else return 0;
    }
    total += best;
  }
  let s = total / q.words.length;
  // The title itself: what you typed is the whole title, or how it starts…
  const titleWords = fields[0]?.text ? fieldWords[0].filter((w, i) => i > 0 || !ARTICLES.has(w)) : [];
  const title = titleWords.join(' ');
  const typed = q.words.join(' ');
  if (title && typed) {
    if (title === typed) s += 1;
    else if (title.startsWith(typed)) s += 0.5;
    // …and, between equal matches, the one you've typed more of: "conjring" means The Conjuring
    // before The Conjuring: The Devil Made Me Do It.
    s += 0.2 * Math.min(1, q.words.length / titleWords.length);
  }
  return s;
}

/** The items that match, best first (ties keep their order). */
export function search<T>(items: readonly T[], query: string, fields: (item: T) => SearchField[], limit?: number): T[] {
  const q = prepare(query);
  if (!q.words.length) return limit ? items.slice(0, limit) : [...items];
  const scored: { item: T; s: number; i: number }[] = [];
  items.forEach((item, i) => {
    const s = score(q, fields(item));
    if (s > 0) scored.push({ item, s, i });
  });
  scored.sort((a, b) => b.s - a.s || a.i - b.i);
  const out = scored.map(x => x.item);
  return limit ? out.slice(0, limit) : out;
}

/**
 * Coarse buckets of `score`: lists with their own order (newest, A–Z…) sort by tier first,
 * so clearly better matches lead while similar ones keep the order you picked.
 */
export const tier = (s: number) => Math.floor(s * 4);

/** Does `text` match `query`? */
export function matches(query: string, ...texts: (string | null | undefined)[]): boolean {
  return score(prepare(query), texts.map(text => ({ text }))) > 0;
}

/**
 * `text` split into pieces, marking the words (or the start of a word) the query matched,
 * for <mark>-ing them. Typos mark the whole word.
 */
export function highlight(text: string, query: string): { text: string; hit: boolean }[] {
  const q = prepare(query);
  if (!q.words.length) return [{ text, hit: false }];
  const out: { text: string; hit: boolean }[] = [];
  const push = (t: string, hit: boolean) => {
    if (!t) return;
    const last = out[out.length - 1];
    if (last && last.hit === hit) last.text += t; else out.push({ text: t, hit });
  };
  for (const part of text.split(/(\s+|[-–—:/,.!?()]+)/)) {
    const norm = tokensOf(part)[0];
    if (!norm) { push(part, false); continue; }
    let hitLen = 0;
    for (const w of q.words) {
      const s = wordScore(w, norm);
      if (!s) continue;
      if (norm.startsWith(w) && norm !== w && s >= 0.9) {
        // Half-typed: mark just the letters typed (counted in the original, accents and all).
        let n = 0, k = 0;
        while (k < part.length && n < w.length) { if (normalize(part[k])) n++; k++; }
        hitLen = Math.max(hitLen, k);
      } else {
        hitLen = part.length;
      }
    }
    push(part.slice(0, hitLen), true);
    push(part.slice(hitLen), false);
  }
  return out;
}

/**
 * The likeliest title meant by a query that matched nothing: the candidate closest to it,
 * if it's close enough to be worth suggesting.
 */
export function didYouMean(query: string, candidates: readonly string[]): string | null {
  const q = prepare(query);
  if (!q.words.length || q.compact.length < 3) return null;
  let best: string | null = null, bestScore = 0;
  for (const c of candidates) {
    const s = score(q, [{ text: c }]);
    if (s > bestScore) { bestScore = s; best = c; }
  }
  return bestScore >= 0.5 && best && normalize(best) !== normalize(query) ? best : null;
}
