/** Search the whole bank by its wording. The list of questions is fetched once, when this screen first opens. */

import { useDeferredValue, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { Empty, ErrorNote, Skeleton } from "../components/States";
import { loadSearch } from "../lib/bank";
import type { Found } from "../lib/bank";
import { useBank, useDir, useLang, useLoad, useTitle } from "../lib/hooks";

const MOST = 60;
const KIND: Record<string, string> = { mcq: "Multiple choice", multi: "Choose all", tf: "True or false", num: "Type the number", order: "Put in order", qa: "Card" };

export function Search() {
  const bank = useBank();
  const lang = useLang();
  const dir = useDir();
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const asked = useDeferredValue(query);
  const loaded = useLoad(() => loadSearch(lang), [lang]);
  useTitle("Search");

  const names = useMemo(() => {
    const map = new Map<string, string>();
    for (const subject of bank.data?.subjects ?? []) for (const topic of subject.topics) map.set(`${subject.slug}/${topic.slug}`, `${subject.name} · ${topic.name}`);
    return map;
  }, [bank.data]);

  const { rows, total } = useMemo(() => {
    const words = asked.toLowerCase().split(/\s+/).filter((word) => word.length > 1);
    if (!words.length || !loaded.data) return { rows: [] as Found[], total: 0 };
    const hits = loaded.data.filter((row) => {
      const text = `${row[5]} ${names.get(`${row[0]}/${row[1]}`) ?? ""}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
    return { rows: hits.slice(0, MOST), total: hits.length };
  }, [asked, loaded.data, names]);

  return (
    <>
      <header className="head">
        <h1>Search</h1>
      </header>
      <div className="searchbox">
        <label className="visually-hidden" htmlFor="search">
          Search the questions
        </label>
        <input
          id="search"
          className="input"
          type="search"
          autoFocus
          autoComplete="off"
          placeholder="Try: deadlock, compound interest, left join"
          value={query}
          onChange={(event) => setParams(event.target.value ? { q: event.target.value } : {}, { replace: true })}
        />
      </div>
      {loaded.error ? (
        <ErrorNote message={loaded.error} onRetry={loaded.reload} />
      ) : !loaded.data ? (
        <Skeleton rows={5} />
      ) : !asked.trim() ? (
        <p className="muted searchnote">{loaded.data.length.toLocaleString("en")} questions and cards to search. It looks at the start of each question and at topic names.</p>
      ) : !rows.length ? (
        <Empty title="Nothing found.">Try fewer words, or a topic name.</Empty>
      ) : (
        <>
          <p className="muted searchnote" role="status">
            {total > MOST ? `Showing the first ${MOST} of ${total.toLocaleString("en")} found.` : `${total} found.`}
          </p>
          <ul className="rows">
            {rows.map(([subject, topic, file, id, kind, text]) => (
              <li key={`${subject}/${topic}/${file}#${id}`} data-exam={subject}>
                <Link className="row" to={`/q/${subject}/${topic}/${file}/${id}`}>
                  <span dir={dir} className="row__title row__title--small clip">{text}</span>
                  <span className="row__text">
                    {names.get(`${subject}/${topic}`)} · {KIND[kind]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
