/**
 * The site's own words in the chosen language. English lives in words/en and
 * is part of the site; another language's files are fetched when it is picked,
 * and a phrase it does not have yet is shown in English.
 */

import { Fragment, createContext, useContext } from "react";
import type { ReactNode } from "react";

import cards from "../../../words/en/cards.json";
import common from "../../../words/en/common.json";
import home from "../../../words/en/home.json";
import practice from "../../../words/en/practice.json";
import question from "../../../words/en/question.json";
import saved from "../../../words/en/saved.json";
import search from "../../../words/en/search.json";
import shell from "../../../words/en/shell.json";
import subject from "../../../words/en/subject.json";
import type { Index } from "./bank";
import { SOURCE } from "./overlay";
import { choose, fill, localeOf, pieces } from "./phrase";
import type { Phrase, Values } from "./phrase";

/** One entry a file of words/en: the file's name comes before each of its phrases, as in "home.title". */
const FILES = { cards, common, home, practice, question, saved, search, shell, subject };
type Files = typeof FILES;
export type Key = { [File in keyof Files]: `${File & string}.${keyof Files[File] & string}` }[keyof Files];

const ENGLISH: Record<string, Phrase> = Object.fromEntries(
  Object.entries(FILES).flatMap(([file, phrases]) => Object.entries(phrases as Record<string, Phrase>).map(([key, phrase]) => [`${file}.${key}`, phrase])),
);

/** A language's own words as the site fetches them: its phrases, and its names for subjects, topics and tests. */
export type OwnWords = { lang: string; phrases: Record<string, Phrase>; names: Record<string, string> };

export type Words = {
  /** The language numbers and dates are written in: the chosen one once it has words of its own, else English. */
  locale: string;
  /** A phrase with its values put in. */
  t: (key: Key, values?: Values) => string;
  /** A phrase whose <marks> are drawn by the screen: `wrap.b` gets the text inside <b>...</b>. */
  rich: (key: Key, values: Values | undefined, wrap: Record<string, (text: string) => ReactNode>) => ReactNode;
  /** A number the way the language writes it. */
  num: (value: number) => string;
  /** The name of a group of topics ("Quantitative"), which the catalog keeps in English. */
  group: (name: string) => string;
  /** The index with every subject, topic and test named in the language. */
  index: (index: Index) => Index;
};

export function makeWords(own?: OwnWords): Words {
  const lang = own?.lang ?? SOURCE;
  const locale = own && Object.keys(own.phrases).length ? localeOf(lang) : SOURCE;
  // A phrase the language does not have yet is the English one, with English plural forms.
  const wording = (key: Key, values?: Values) => (own?.phrases[key] !== undefined ? choose(own.phrases[key], values, lang) : choose(ENGLISH[key] ?? key, values, SOURCE));
  const names = own?.names ?? {};
  const named = new WeakMap<Index, Index>();
  return {
    locale,
    t: (key, values) => fill(wording(key, values), values, locale),
    rich: (key, values, wrap) =>
      pieces(wording(key, values)).map((piece, at) => {
        if (typeof piece === "string") return <Fragment key={at}>{fill(piece, values, locale)}</Fragment>;
        const text = fill(piece.text, values, locale);
        return <Fragment key={at}>{wrap[piece.mark] ? wrap[piece.mark](text) : text}</Fragment>;
      }),
    num: (value) => value.toLocaleString(locale),
    group: (name) => names[`group.${name}`] ?? name,
    index: (index) => {
      if (!own || !Object.keys(names).length) return index;
      let out = named.get(index);
      if (!out) {
        out = {
          ...index,
          subjects: index.subjects.map((item) => ({
            ...item,
            name: names[`subject.${item.slug}`] ?? item.name,
            tagline: names[`subject.${item.slug}.tagline`] ?? item.tagline,
            topics: item.topics.map((topic) => ({ ...topic, english: topic.name, name: names[`topic.${item.slug}/${topic.slug}`] ?? topic.name })),
          })),
          tests: index.tests.map((test) => ({
            ...test,
            name: names[`test.${test.slug}`] ?? test.name,
            description: names[`test.${test.slug}.description`] ?? test.description,
            sections: test.sections.map((section) => ({ ...section, label: names[`section.${section.label}`] ?? section.label })),
          })),
        };
        named.set(index, out);
      }
      return out;
    },
  };
}

const WordsContext = createContext<Words>(makeWords());
export const WordsProvider = WordsContext.Provider;

/** The site's words in the chosen language. */
export function useWords(): Words {
  return useContext(WordsContext);
}
