import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { DependencyList, ReactNode } from "react";

import { loadIndex } from "./bank";
import type { Index } from "./bank";
import { SITE_NAME } from "./brand";
import { directionOf } from "./direction";
import { useStore } from "./store";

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

export function BankProvider({ children }: { children: ReactNode }) {
  const loaded = useLoad(loadIndex, []);
  return <BankContext.Provider value={loaded}>{children}</BankContext.Provider>;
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

export function useTitle(title: string): void {
  useEffect(() => {
    document.title = title ? `${title} · ${SITE_NAME}` : SITE_NAME;
  }, [title]);
}
