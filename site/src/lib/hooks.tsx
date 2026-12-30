import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { DependencyList, ReactNode } from "react";

import { SOURCE, loadIndex, loadWords } from "./bank";
import type { Index } from "./bank";
import { SITE_NAME } from "./brand";
import { directionOf } from "./direction";
import { useStore } from "./store";
import { WordsProvider, makeWords } from "./words";

export type Loaded<T> = { data: T | undefined; error: string | undefined; loading: boolean; reload: () => void };

/** Loads something when the screen opens and again when `deps` change. A late answer for old deps is dropped. */
export function useLoad<T>(load: () => Promise<T>, deps: DependencyList): Loaded<T> {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [round, setRound] = useState(0);
  const loader = useRef(load);
  loader.current = load;

  useEffect(() => {
    let current = true;
    setState((before) => ({ data: before.data, loading: true }));
    loader.current().then(
      (data) => current && setState({ data, loading: false }),
      (error: unknown) => current && setState({ error: error instanceof Error ? error.message : "Something went wrong.", loading: false }),
    );
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, round]);

  const reload = useCallback(() => setRound((n) => n + 1), []);
  return { data: state.data, error: state.error, loading: state.loading, reload };
}

const BankContext = createContext<Loaded<Index> | null>(null);

/**
 * Gives the screens the bank's index and the site's words. When the chosen language has words of
 * its own they are fetched, and the index then names its subjects, topics and tests in that language.
 */
export function BankProvider({ children }: { children: ReactNode }) {
  const loaded = useLoad(loadIndex, []);
  const { data, error, loading, reload } = loaded;
  const { lang } = useStore();
  const chosen = data?.languages.some((language) => language.code === lang) ? lang : SOURCE;
  const wanted = chosen !== SOURCE && (data?.words?.[chosen] ?? 0) > 0 ? chosen : "";
  // A language whose words cannot be fetched is shown in English, as it would be without any.
  const own = useLoad(() => (wanted ? loadWords(wanted).catch(() => undefined) : Promise.resolve(undefined)), [wanted]);
  const words = useMemo(() => makeWords(wanted && own.data?.lang === wanted ? own.data : undefined), [wanted, own.data]);
  const bank = useMemo(() => ({ data: data && words.index(data), error, loading, reload }), [data, error, loading, reload, words]);
  return (
    <BankContext.Provider value={bank}>
      <WordsProvider value={words}>{children}</WordsProvider>
    </BankContext.Provider>
  );
}

export function useBank(): Loaded<Index> {
  const value = useContext(BankContext);
  if (!value) throw new Error("useBank must be used inside BankProvider");
  return value;
}

/** The language questions are shown in: the one chosen, or English if the bank no longer has it. */
export function useLang(): string {
  const { lang } = useStore();
  const bank = useBank();
  return bank.data && !bank.data.languages.some((language) => language.code === lang) ? "en" : lang;
}

/** A question shown in another language than the one chosen: that language, or nothing when it is in the chosen one. */
export function useForeign(question: { lang: string } | undefined): { code: string; name: string; dir: "rtl" | "ltr"; chosen: string } | undefined {
  const lang = useLang();
  const languages = useBank().data?.languages ?? [];
  if (!question) return undefined;
  const nameOf = (code: string) => languages.find((language) => language.code === code)?.name ?? code;
  return question.lang === lang ? undefined : { code: question.lang, name: nameOf(question.lang), dir: directionOf(languages, question.lang), chosen: nameOf(lang) };
}

/** The text direction of the language questions are shown in. */
export function useDir(): "rtl" | "ltr" {
  const lang = useLang();
  return directionOf(useBank().data?.languages ?? [], lang);
}

/** The name of a question's topic as the chosen language has it, for the small label over a question. */
export function useTopicName(): (question: { subject: string; topic: string; topicName: string }) => string {
  const index = useBank().data;
  return useMemo(() => {
    const names = new Map<string, string>();
    for (const subject of index?.subjects ?? []) for (const topic of subject.topics) names.set(`${subject.slug}/${topic.slug}`, topic.name);
    return (question) => names.get(`${question.subject}/${question.topic}`) ?? question.topicName;
  }, [index]);
}

export function useTitle(title: string): void {
  useEffect(() => {
    document.title = title ? `${title} · ${SITE_NAME}` : SITE_NAME;
  }, [title]);
}
