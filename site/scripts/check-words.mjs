// Checks the site's own words (words/<language>/*.json) and how a phrase is put together
// (src/lib/phrase.ts). English is the source: another language may hold any of its phrases,
// with the same {places}, the same <marks> and the plural forms that language has.
//
//   node --experimental-strip-types site/scripts/check-words.mjs            check
//   node --experimental-strip-types site/scripts/check-words.mjs --write    rewrite words/en/names.json from the catalog

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { FORMS, choose, fill, marksOf, pieces, placesOf } from "../src/lib/phrase.ts";

const here = dirname(fileURLToPath(import.meta.url));
const wordsDir = resolve(here, "../../words");
const json = (file) => JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
const catalog = json(resolve(here, "../../questions/catalog.json"));

let problems = 0;
const expect = (ok, what) => {
  if (ok) return;
  problems += 1;
  console.log(`PROBLEM ${what}`);
};

// How a phrase is put together.
expect(fill("{n} of {all}", { n: 1234, all: "ten" }, "en") === "1,234 of ten", "a number is written the English way in English");
expect(fill("{n}", { n: 1234 }, "de") === "1.234", "a number is written the way the language writes it");
expect(fill("{missing} stays", {}, "en") === "{missing} stays", "a place with no value is left as it is");
expect(choose({ one: "{n} card", other: "{n} cards" }, { n: 1 }, "en") === "{n} card", "one thing takes the form for one");
expect(choose({ one: "{n} card", other: "{n} cards" }, { n: 0 }, "en") === "{n} cards", "none takes the form for many in English");
expect(choose({ one: "{n} carte", other: "{n} cartes" }, { n: 0 }, "fr") === "{n} carte", "none takes the form for one in French");
expect(choose({ other: "cards" }, { n: 1 }, "en") === "cards", "a missing form falls back to the general one");
expect(choose("plain", undefined, "en") === "plain", "a plain phrase is itself");
expect(JSON.stringify(pieces("<b>10</b> of 20 <a>more</a>")) === JSON.stringify([{ mark: "b", text: "10" }, " of 20 ", { mark: "a", text: "more" }]), "marks are split from the plain text around them");
expect(placesOf("{b} and {a} and {a}").join() === "a,b" && marksOf("<b>x</b> <a>y</a>").join() === "a,b", "places and marks are listed once each");

// The names the catalog gives, as a translator finds them in words/en/names.json.
const names = {};
for (const subject of catalog.subjects) {
  names[`subject.${subject.slug}`] = subject.name;
  names[`subject.${subject.slug}.tagline`] = subject.tagline;
  for (const topic of subject.topics) {
    names[`topic.${subject.slug}/${topic.slug}`] = topic.name;
    if (topic.group) names[`group.${topic.group}`] = topic.group;
  }
}
for (const test of catalog.tests) {
  names[`test.${test.slug}`] = test.name;
  names[`test.${test.slug}.description`] = test.description;
  for (const section of test.sections) names[`section.${section.label}`] = section.label;
}
const namesFile = join(wordsDir, "en", "names.json");
const namesText = `${JSON.stringify(names, null, 2)}\n`;
if (process.argv.includes("--write")) {
  writeFileSync(namesFile, namesText);
  console.log(`wrote ${Object.keys(names).length} name(s) to words/en/names.json`);
}
expect(existsSync(namesFile) && readFileSync(namesFile, "utf8").replace(/\r\n/g, "\n") === namesText, "words/en/names.json is not what the catalog gives: run this script with --write");

// One language's files as { "file.key": phrase }, names.json apart.
function held(code) {
  const dir = join(wordsDir, code);
  const phrases = {};
  let named = {};
  for (const name of readdirSync(dir).filter((file) => file.endsWith(".json")).sort()) {
    let content;
    try {
      content = json(join(dir, name));
    } catch (error) {
      expect(false, `words/${code}/${name}: not valid JSON (${error.message})`);
      continue;
    }
    if (name === "names.json") named = content;
    else for (const [key, phrase] of Object.entries(content)) phrases[`${name.slice(0, -5)}.${key}`] = phrase;
  }
  return { phrases, names: named };
}
const wordings = (phrase) => (typeof phrase === "string" ? [phrase] : Object.values(phrase));
const shapeOf = (phrase) => `${placesOf(wordings(phrase).join(" ")).join()} | ${marksOf(wordings(phrase).join(" ")).join()}`;

const english = held("en");
for (const [key, phrase] of Object.entries(english.phrases)) {
  const ok = typeof phrase === "string" ? phrase.trim() !== "" : phrase && typeof phrase === "object" && typeof phrase.other === "string" && Object.entries(phrase).every(([form, text]) => FORMS.includes(form) && typeof text === "string" && text.trim() !== "");
  expect(ok, `words/en: "${key}" must be a wording, or wordings by plural form with "other" among them`);
  if (ok && typeof phrase !== "string") expect(new Set(Object.values(phrase).map((text) => shapeOf(text))).size === 1, `words/en: the plural forms of "${key}" must hold the same {places} and <marks>`);
}

// Every English phrase is used by the site, so none is left to translate for nothing.
const source = [];
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) walk(join(dir, entry.name));
    else if (/\.tsx?$/.test(entry.name)) source.push(readFileSync(join(dir, entry.name), "utf8"));
  }
};
walk(resolve(here, "../src"));
const code = source.join("\n");
for (const key of Object.keys(english.phrases)) expect(code.includes(`"${key}"`), `words/en: "${key}" is not used anywhere in site/src`);

// Every other language: only phrases English has, shaped the same way.
const report = [];
for (const entry of readdirSync(wordsDir, { withFileTypes: true })) {
  const lang = entry.name;
  if (!entry.isDirectory() || lang === "en") continue;
  expect(catalog.languages.some((language) => language.code === lang), `words/${lang}: this language is not in questions/catalog.json, so the site would not show it`);
  const own = held(lang);
  let forms = ["other"];
  try {
    forms = new Intl.PluralRules(lang).resolvedOptions().pluralCategories;
  } catch {
    expect(false, `words/${lang}: "${lang}" is not a language code`);
  }
  for (const [key, phrase] of Object.entries(own.phrases)) {
    const source = english.phrases[key];
    if (source === undefined) {
      expect(false, `words/${lang}: "${key}" is not a phrase of words/en`);
      continue;
    }
    if (typeof source === "string") expect(typeof phrase === "string" && phrase.trim() !== "", `words/${lang}: "${key}" must be one wording, as in English`);
    else {
      const ok = phrase && typeof phrase === "object" && typeof phrase.other === "string" && Object.entries(phrase).every(([form, text]) => forms.includes(form) && typeof text === "string" && text.trim() !== "");
      expect(ok, `words/${lang}: "${key}" needs a wording for "other", and may have ${forms.filter((form) => form !== "other").join(", ") || "no other form"}`);
      if (!ok) continue;
    }
    for (const text of wordings(phrase)) expect(typeof text !== "string" || shapeOf(text) === shapeOf(wordings(source)[0]), `words/${lang}: "${key}" must keep the same {places} and <marks> as English (${shapeOf(wordings(source)[0]) || "none"})`);
  }
  for (const [key, name] of Object.entries(own.names)) expect(names[key] !== undefined && typeof name === "string" && name.trim() !== "", `words/${lang}/names.json: "${key}" is not a name the catalog has, or is empty`);
  report.push(`${lang}: ${Object.keys(own.phrases).length} of ${Object.keys(english.phrases).length} phrases, ${Object.keys(own.names).length} of ${Object.keys(names).length} names`);
}

console.log(problems ? `${problems} problem(s)` : `The site's words are in order: ${Object.keys(english.phrases).length} English phrase(s), ${Object.keys(names).length} name(s). ${report.length ? report.join("; ") : "No other language has words yet."}`);
process.exit(problems ? 1 : 0);
