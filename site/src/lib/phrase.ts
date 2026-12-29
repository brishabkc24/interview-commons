/**
 * The site's own words are phrases kept in small files, one folder a language
 * (words/en, words/fr ...). A phrase can hold {places} for values, <b>marks</b>
 * around a piece a screen draws its own way, and one wording per plural form.
 */

/** One wording, or one for each plural form a language has ("one", "other", ...), chosen by the value `n`. */
export type Phrase = string | { [form: string]: string };
export type Values = Record<string, string | number>;

/** The plural forms a phrase may carry; "other" must always be there. */
export const FORMS = ["zero", "one", "two", "few", "many", "other"];

/** The language as the browser knows it, or English when it does not know the code. */
export function localeOf(lang: string): string {
  try {
    return Intl.NumberFormat.supportedLocalesOf(lang).length ? lang : "en";
  } catch {
    return "en";
  }
}

const rules = new Map<string, Intl.PluralRules>();
function formOf(n: number, locale: string): string {
  let rule = rules.get(locale);
  if (!rule) rules.set(locale, (rule = new Intl.PluralRules(localeOf(locale))));
  return rule.select(n);
}

/** The wording that fits: for a phrase with plural forms, the form the language uses for `n`. */
export function choose(phrase: Phrase, values: Values | undefined, locale: string): string {
  if (typeof phrase === "string") return phrase;
  const n = Number(values?.n);
  return (Number.isFinite(n) ? phrase[formOf(n, locale)] : undefined) ?? phrase.other ?? "";
}

/** Puts values into the {places}. A number is written the way the language writes numbers. */
export function fill(text: string, values: Values | undefined, locale: string): string {
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = values?.[name];
    return value === undefined ? whole : typeof value === "number" ? value.toLocaleString(localeOf(locale)) : value;
  });
}

export type Piece = string | { mark: string; text: string };

/** "<b>10</b> of 20" as its pieces: the marked ones, and the plain text between them. */
export function pieces(text: string): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const found of text.matchAll(/<(\w+)>([\s\S]*?)<\/\1>/g)) {
    if (found.index > at) out.push(text.slice(at, found.index));
    out.push({ mark: found[1], text: found[2] });
    at = found.index + found[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

/** The {places} of a wording, in order of name: a translation must keep the same ones. */
export const placesOf = (text: string): string[] => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((found) => found[1]))].sort();
/** The <marks> of a wording, in order of name. */
export const marksOf = (text: string): string[] => [...new Set(pieces(text).flatMap((piece) => (typeof piece === "string" ? [] : [piece.mark])))].sort();
