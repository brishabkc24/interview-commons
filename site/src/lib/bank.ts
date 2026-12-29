/**
 * The question bank as the website reads it: plain files made by
 * scripts/build-bank.mjs. One index of subjects and topics, then one bundle of
 * questions for each topic, fetched when it is first wanted and kept.
 */

import { SOURCE, overlay, overlayFound } from "./overlay";

export { SOURCE };
export type Language = { code: string; name: string; rtl?: boolean };
export type Counts = Record<string, number>; // language code -> how many
/**
 * `mcq` and `qa` say how many questions a language shows, which is the same in every language:
 * one with no translation yet is shown in English. `own` says how many are in the language's own words.
 */
export type Topic = { slug: string; name: string; group?: string; mcq: Counts; qa: Counts; own: { mcq: Counts; qa: Counts }; /** Its English name, once `name` is in another language. */ english?: string };
export type Subject = { slug: string; name: string; tagline: string; topics: Topic[] };
/** A part of a timed test. Without a subject of its own it draws on the test's subject. */
export type Section = { label: string; subject?: string; group?: string; count: number };
export type TestSpec = { slug: string; name: string; subject: string; minutes: number; description: string; sections: Section[] };
export type Contributor = { name: string; files: number };
/** `words` says how many of the site's own phrases each language other than English has; none listed means none. */
export type Index = { languages: Language[]; subjects: Subject[]; tests: TestSpec[]; contributors: Contributor[]; words?: Counts };
/** mcq: one right option. multi: choose all that apply. tf: true or false. num: type the number. order: put in order. qa: a card. */
export type Kind = "mcq" | "multi" | "tf" | "num" | "order" | "qa";
/** In counts and pools there are two sorts: questions the site can mark ("mcq") and cards ("qa"). */
export type Sort = "mcq" | "qa";
export const sortOf = (kind: Kind): Sort => (kind === "qa" ? "qa" : "mcq");
/** What someone gave as their answer: an option, a set of options, true or false, a typed number, or an order. */
export type Given = number | number[] | boolean | string;

export type Question = {
  /** Where the question lives, the same in every language: "aptitude/percentages/03#7". */
  uid: string;
  /** The language its words are in: the one asked for, or English where it has no translation yet. */
  lang: string;
  subject: string;
  topic: string;
  topicName: string;
  file: string;
  id: number;
  kind: Kind;
  difficulty: number;
  text: string;
  options: string[];
  /** mcq: the right option. multi: the right options. tf: true or false. num: the number. order and qa: nothing. */
  answer: number | number[] | boolean | null;
  unit?: string;
  explanation: string;
};

/** The number someone typed, or NaN: "1,250", " 62 " and "37.5" are numbers; "abc" is not. */
export function typedNumber(text: string): number {
  const tidy = text.replace(/[\s,]/g, "").replace("−", "-");
  return tidy === "" || !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(tidy) ? NaN : Number(tidy);
}

/** Whether what was given is the right answer. Nothing given is never right. */
export function isRight(question: Question, given: Given | null | undefined): boolean {
  if (given === null || given === undefined) return false;
  switch (question.kind) {
    case "mcq":
    case "tf":
      return given === question.answer;
    case "multi": {
      const right = question.answer as number[];
      return Array.isArray(given) && given.length === right.length && [...given].sort((a, b) => a - b).every((place, at) => place === right[at]);
    }
    case "num": {
      const value = typeof given === "string" ? typedNumber(given) : NaN;
      const right = question.answer as number;
      return Math.abs(value - right) <= 1e-6 * Math.max(1, Math.abs(right));
    }
    case "order":
      return Array.isArray(given) && given.length === question.options.length && given.every((place, at) => place === at);
    default:
      return false;
  }
}

/** Whether an answer has been given at all: an empty box or no ticks is a blank. */
export function isGiven(question: Question, given: Given | null | undefined): given is Given {
  if (given === null || given === undefined) return false;
  if (question.kind === "num") return typeof given === "string" && given.trim() !== "";
  if (question.kind === "multi") return Array.isArray(given) && given.length > 0;
  return true;
}

const BASE = `${import.meta.env.BASE_URL}bank/`;

async function fetchJson<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(BASE + path);
  } catch {
    throw new Error("Could not reach the site. Check your connection and try again.");
  }
  if (!response.ok) throw new Error(`Could not load the questions (${response.status}).`);
  return (await response.json()) as T;
}

/** The index as the files give it: each topic counted by the language its files are written in. */
type RawIndex = Omit<Index, "subjects"> & { subjects: (Omit<Subject, "topics"> & { topics: Omit<Topic, "own">[] })[] };

/** Gives every language the full count of each topic, and keeps what is really in each as `own`. */
export function withFallback(raw: RawIndex): Index {
  const spread = (counts: Counts): Counts => Object.fromEntries(raw.languages.map(({ code }) => [code, counts[SOURCE] ?? 0]));
  return {
    ...raw,
    subjects: raw.subjects.map((subject) => ({
      ...subject,
      topics: subject.topics.map((topic) => ({ ...topic, own: { mcq: topic.mcq, qa: topic.qa }, mcq: spread(topic.mcq), qa: spread(topic.qa) })),
    })),
  };
}

let index: Promise<Index> | undefined;
export function loadIndex(): Promise<Index> {
  index ??= fetchJson<RawIndex>("index.json").then(withFallback, (error) => {
    index = undefined; // so "Try again" really tries again
    throw error;
  });
  return index;
}

const bundles = new Map<string, Promise<Question[]>>();

type Stored = Omit<Question, "uid" | "lang" | "subject" | "topic" | "topicName">;

/**
 * Every question of one topic as one language shows it: in that language where it is translated,
 * in English where it is not. A topic the bank does not hold gives an empty list.
 */
export function loadTopic(all: Index, lang: string, subject: string, topic: string): Promise<Question[]> {
  const key = `${lang}/${subject}/${topic}`;
  let bundle = bundles.get(key);
  if (!bundle) {
    const found = all.subjects.find((item) => item.slug === subject)?.topics.find((item) => item.slug === topic);
    if (!found || !((found.mcq[lang] ?? 0) + (found.qa[lang] ?? 0))) return Promise.resolve([]);
    const stored = (code: string) => fetchJson<Stored[]>(`${code}/${subject}/${topic}.json`);
    const translated = lang !== SOURCE && (found.own.mcq[lang] ?? 0) + (found.own.qa[lang] ?? 0) > 0;
    bundle = Promise.all([stored(SOURCE), translated ? stored(lang) : []]).then(
      ([base, own]) =>
        overlay(base, own, lang).map((item) => ({
          ...item,
          options: item.options ?? [],
          answer: item.answer ?? null,
          uid: `${subject}/${topic}/${item.file}#${item.id}`,
          subject,
          topic,
          topicName: found.english ?? found.name,
        })),
      (error) => {
        bundles.delete(key);
        throw error;
      },
    );
    bundles.set(key, bundle);
  }
  return bundle;
}

export const subjectOf = (uid: string) => uid.split("/", 1)[0];
export const topicOf = (uid: string) => uid.split("/")[1] ?? "";

/** The questions with these uids, in the order asked for. One that has since left the bank is skipped. */
export async function loadByUids(all: Index, lang: string, uids: string[]): Promise<Question[]> {
  const topics = [...new Set(uids.map((uid) => `${subjectOf(uid)}/${topicOf(uid)}`))];
  const loaded = await Promise.all(topics.map((key) => loadTopic(all, lang, ...(key.split("/") as [string, string]))));
  const byUid = new Map(loaded.flat().map((question) => [question.uid, question]));
  return uids.flatMap((uid) => byUid.get(uid) ?? []);
}

export function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export type Scope = { subject: string; topic?: string; topics?: string[]; group?: string; level?: number };

/** The topics a scope covers that hold something of this sort in this language. */
export function topicsIn(all: Index, lang: string, scope: Scope, kind: Sort): Topic[] {
  const subject = all.subjects.find((item) => item.slug === scope.subject);
  return (subject?.topics ?? []).filter(
    (topic) =>
      (!scope.topic || topic.slug === scope.topic) &&
      (!scope.topics?.length || scope.topics.includes(topic.slug)) &&
      (!scope.group || topic.group === scope.group) &&
      (topic[kind][lang] ?? 0) > 0,
  );
}

/** Up to `most` topics drawn without putting any back, a big topic more likely than a small one. */
function drawTopics(topics: Topic[], lang: string, kind: Sort, most: number): Topic[] {
  const left = [...topics];
  const drawn: Topic[] = [];
  while (left.length && drawn.length < most) {
    let at = Math.random() * left.reduce((sum, topic) => sum + (topic[kind][lang] ?? 0), 0);
    const pick = left.findIndex((topic) => (at -= topic[kind][lang] ?? 0) <= 0);
    drawn.push(...left.splice(pick < 0 ? left.length - 1 : pick, 1));
  }
  return drawn;
}

/**
 * A pool of questions to choose from. A single topic gives all of it; a whole subject or group
 * gives a handful of its topics, so a mixed set costs a few small downloads rather than the lot.
 */
export async function loadPool(all: Index, lang: string, scope: Scope, kind: Sort, spread = 8): Promise<Question[]> {
  const topics = drawTopics(topicsIn(all, lang, scope, kind), lang, kind, scope.topic ? 1 : spread);
  const loaded = await Promise.all(topics.map((topic) => loadTopic(all, lang, scope.subject, topic.slug)));
  return loaded.flat().filter((question) => sortOf(question.kind) === kind && (!scope.level || question.difficulty === scope.level));
}

/** A number from a piece of text, steady from one visit to the next. */
export function seedOf(text: string): number {
  let seed = 0;
  for (let at = 0; at < text.length; at++) seed = (Math.imul(seed, 31) + text.charCodeAt(at)) | 0;
  return seed >>> 0;
}

/** Random numbers from a seed: the same seed gives the same run, on every device. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Today's challenge: ten questions chosen by the date alone, so everyone who opens the site on
 * the same day gets the same ten. Topics are drawn by the date, then one question from each.
 */
export async function dailySet(all: Index, lang: string, day: string, count = 10): Promise<Question[]> {
  const random = seeded(seedOf(`daily|${day}`));
  const topics = all.subjects.flatMap((subject) => subject.topics.filter((topic) => (topic.mcq[lang] ?? 0) >= 20).map((topic) => ({ subject: subject.slug, topic: topic.slug })));
  const drawn: typeof topics = [];
  while (topics.length && drawn.length < count) drawn.push(...topics.splice(Math.floor(random() * topics.length), 1));
  const picks = drawn.map(() => random());
  const loaded = await Promise.all(drawn.map((item) => loadTopic(all, lang, item.subject, item.topic)));
  return loaded.flatMap((bundle, at) => {
    const marked = bundle.filter((question) => question.kind !== "qa");
    return marked.length ? [marked[Math.floor(picks[at] * marked.length)]] : [];
  });
}

/** A language's own words for the site's buttons and headings, and its names for subjects, topics and tests. */
export function loadWords(lang: string): Promise<{ lang: string; phrases: Record<string, string | Record<string, string>>; names: Record<string, string> }> {
  return fetchJson<{ phrases: Record<string, string | Record<string, string>>; names: Record<string, string> }>(`words/${lang}.json`).then((own) => ({ lang, phrases: own.phrases ?? {}, names: own.names ?? {} }));
}

/** One line of the search list: [subject, topic, file, id, kind, the start of the wording]. */
export type Found = [string, string, string, number, Kind, string];

let search: Promise<Found[]> | undefined;
let searchLang = "";
/** The search list as one language shows it: its own wording where a question is translated, English for the rest. */
export function loadSearch(lang: string): Promise<Found[]> {
  if (!search || searchLang !== lang) {
    searchLang = lang;
    // A language with no file yet has no list of its own; that is not an error.
    const own = lang === SOURCE ? [] : fetchJson<Found[]>(`${lang}/search.json`).catch(() => []);
    search = Promise.all([fetchJson<Found[]>(`${SOURCE}/search.json`), own]).then(
      ([base, mine]) => overlayFound(base, mine),
      (error) => {
        search = undefined;
        throw error;
      },
    );
  }
  return search;
}

/**
 * The next set to work on: questions never seen come first, then the ones last answered wrong,
 * then the rest, each group in a fresh order. `last` says how each question went the last time.
 * Within a group, questions in the language `prefer` come before the ones shown in English.
 */
export function nextSet(pool: Question[], last: Record<string, 0 | 1>, count: number, prefer?: string): Question[] {
  const seen = (question: Question) => (last[question.uid] === undefined ? 0 : last[question.uid] === 0 ? 1 : 2);
  const rank = (question: Question) => seen(question) * 2 + (prefer && question.lang !== prefer ? 1 : 0);
  return shuffled(pool)
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, count);
}
