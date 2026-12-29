/**
 * A language shows every question of a topic: the ones translated into it, and the
 * source language's wording for the rest. A translated file holds the same questions
 * as the source file of the same name, so one stands in for the other.
 */

/** The language every question exists in, and the one a translation is made from. */
export const SOURCE = "en";

const keyOf = (item: { file: string; id: number }) => `${item.file}#${item.id}`;

/**
 * The questions of `base` (the source language), each replaced by its translation in `own`
 * where there is one. Every question says which language its words are in.
 */
export function overlay<T extends { file: string; id: number }>(base: T[], own: T[], lang: string): (T & { lang: string })[] {
  const mine = new Map(own.map((item) => [keyOf(item), item]));
  return base.map((item) => {
    const translated = mine.get(keyOf(item));
    return translated ? { ...translated, lang } : { ...item, lang: SOURCE };
  });
}

/** The same for the lines of the search list, which start [subject, topic, file, id]. */
export function overlayFound<T extends readonly [string, string, string, number, ...unknown[]]>(base: T[], own: T[]): T[] {
  const place = (line: T) => `${line[0]}/${line[1]}/${line[2]}#${line[3]}`;
  const mine = new Map(own.map((line) => [place(line), line]));
  return base.map((line) => mine.get(place(line)) ?? line);
}
