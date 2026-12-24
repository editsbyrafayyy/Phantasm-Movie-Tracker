import { highlight } from '@/lib/search';

/** `text` with the parts that matched `query` marked (forgiving: typos mark the whole word). */
export default function Marked({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  return (
    <>
      {highlight(text, query).map((part, i) =>
        part.hit ? <mark key={i} className="search-hit">{part.text}</mark> : <span key={i}>{part.text}</span>,
      )}
    </>
  );
}
