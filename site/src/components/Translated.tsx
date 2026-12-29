/**
 * In a language other than English: how much of what is listed is in that
 * language so far, and the way to help. English shows nothing.
 */

import type { Topic } from "../lib/bank";
import { SOURCE } from "../lib/bank";
import { GUIDE } from "../lib/brand";
import { useBank, useLang } from "../lib/hooks";

/** How many of these topics' questions and cards are in a language's own words. */
export const ownCount = (topics: Topic[], lang: string) => topics.reduce((sum, topic) => sum + (topic.own.mcq[lang] ?? 0) + (topic.own.qa[lang] ?? 0), 0);

export function Translated({ topics }: { topics: Topic[] }) {
  const lang = useLang();
  const languages = useBank().data?.languages ?? [];
  if (lang === SOURCE) return null;
  const name = languages.find((language) => language.code === lang)?.name ?? lang;
  const own = ownCount(topics, lang);
  const all = topics.reduce((sum, topic) => sum + (topic.mcq[lang] ?? 0) + (topic.qa[lang] ?? 0), 0);
  return (
    <p className="translated">
      <span>
        <strong>{own.toLocaleString("en")}</strong> of {all.toLocaleString("en")} questions and cards {own === 1 ? "is" : "are"} in {name} so far. The rest are shown in
        English.
      </span>{" "}
      <a href={`${GUIDE}#translate-a-file`} target="_blank" rel="noreferrer">
        Help translate
      </a>
    </p>
  );
}
