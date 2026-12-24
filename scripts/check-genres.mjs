/**
 * Prints what each Stream genre row brings up, so a wrong keyword shows at a glance.
 * For every row: each keyword's TMDB name, how many films the row matches, and its top 10.
 *
 *   npm run check:genres            (Node 23.6 or later; reads TMDB_API_KEY from the environment or .env.local)
 */
import { readFileSync } from 'node:fs';
// Node runs the TypeScript file directly (type stripping); it has no imports of its own.
const { GENRE_FILTER_MAP } = await import('../components/browse/browseGenres.ts');

function readKey() {
  if (process.env.TMDB_API_KEY) return process.env.TMDB_API_KEY;
  try {
    const line = readFileSync('.env.local', 'utf8').split('\n').find(l => l.startsWith('TMDB_API_KEY='));
    return line?.slice('TMDB_API_KEY='.length).trim().replace(/^["']|["']$/g, '');
  } catch { return undefined; }
}

const KEY = readKey();
if (!KEY) { console.error('TMDB_API_KEY is not set (environment or .env.local).'); process.exit(1); }

async function tmdb(path) {
  const url = `https://api.themoviedb.org/3${path}`;
  let res = await fetch(url, { headers: { Authorization: `Bearer ${KEY}`, accept: 'application/json' } });
  if (!res.ok) res = await fetch(`${url}${path.includes('?') ? '&' : '?'}api_key=${KEY}`);
  return res.ok ? res.json() : null;
}

const names = new Map();
const today = new Date().toISOString().slice(0, 10);
let problems = 0;

for (const [row, f] of Object.entries(GENRE_FILTER_MAP)) {
  const keywords = (f.keywords ?? '').split('|').filter(Boolean);
  for (const id of keywords) {
    if (!names.has(id)) names.set(id, String((await tmdb(`/keyword/${id}`))?.name ?? 'MISSING'));
  }
  const q = new URLSearchParams({
    with_genres: f.genres ?? '27',
    without_genres: '16,10751',
    include_adult: 'false',
    sort_by: f.sort ?? 'popularity.desc',
    'primary_release_date.lte': f.releasedBefore ?? today,
  });
  if (f.keywords) q.set('with_keywords', f.keywords);
  if (f.minVotes) q.set('vote_count.gte', String(f.minVotes));
  const d = await tmdb(`/discover/movie?${q}`);
  const films = d?.results ?? [];
  const notHorror = films.filter(m => !m.genre_ids.includes(27)).length;
  const missing = keywords.filter(id => names.get(id) === 'MISSING');
  if (missing.length || notHorror || films.length < 10) problems++;
  console.log(`\n${row}  ·  ${d?.total_results ?? '?'} films${missing.length ? `  ·  MISSING KEYWORDS ${missing.join(', ')}` : ''}${notHorror ? `  ·  ${notHorror} NOT HORROR` : ''}`);
  if (keywords.length) console.log(`  keywords: ${keywords.map(id => `${id} ${names.get(id)}`).join(', ')}`);
  console.log(`  top: ${films.slice(0, 10).map(m => `${m.title} (${(m.release_date ?? '').slice(0, 4)})`).join('; ')}`);
}

console.log(problems ? `\n${problems} row(s) need a look.` : '\nEvery row looks right.');
process.exit(problems ? 1 : 0);
