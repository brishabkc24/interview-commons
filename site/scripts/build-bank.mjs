// Turns the question files into what the website loads: one index of subjects and
// topics with their counts, and one bundle of questions for each topic and language.
//
//   node site/scripts/build-bank.mjs      writes site/public/bank/
//
// The website has no server: these files are all it reads.

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const questions = resolve(here, "../../questions");
const wordsDir = resolve(here, "../../words");
const out = resolve(here, "../public/bank");
const json = (file) => JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
const folders = (dir) => readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);

const catalog = json(join(questions, "catalog.json"));
rmSync(out, { recursive: true, force: true });

let total = 0;
const counts = new Map(); // "subject/topic" -> { mcq: {en: 3}, qa: {en: 2} }; "mcq" counts every kind the site can mark
const credit = new Map(); // who sent in a file: from names like ada-01.json
const OURS = /^(cards-|multi-|tf-|num-|order-)?\d+$/; // the files the bank started with
// The start of a question's wording for the search list: code, drawings and formula marks taken out.
const brief = (text) =>
  text
    .replace(/```[a-z0-9+#-]*\n[\s\S]*?\n```/g, " ")
    .replace(/\[\[fig[^\]]*\]\]/g, " ")
    .replace(/^\|.*$/gm, " ")
    .replace(/[`$]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 150);
for (const { code } of catalog.languages) {
  const found = [];
  for (const subject of catalog.subjects) {
    for (const topic of subject.topics) {
      const dir = join(questions, code, subject.slug, topic.slug);
      let names = [];
      try {
        names = readdirSync(dir).filter((name) => name.endsWith(".json")).sort();
      } catch {
        continue; // nothing in this language for this topic yet
      }
      const bundle = [];
      for (const name of names) {
        const stem = name.slice(0, -5);
        if (!OURS.test(stem)) {
          const who = stem.replace(/-\d+$/, "");
          credit.set(who, (credit.get(who) ?? new Set()).add(`${code}/${subject.slug}/${topic.slug}/${name}`));
        }
        for (const item of json(join(dir, name))) {
          bundle.push({ file: stem, ...item });
          found.push([subject.slug, topic.slug, stem, item.id, item.kind, brief(item.text)]);
        }
      }
      if (!bundle.length) continue;
      const count = counts.get(`${subject.slug}/${topic.slug}`) ?? { mcq: {}, qa: {} };
      for (const item of bundle) {
        const sort = item.kind === "qa" ? "qa" : "mcq";
        count[sort][code] = (count[sort][code] ?? 0) + 1;
      }
      counts.set(`${subject.slug}/${topic.slug}`, count);
      mkdirSync(join(out, code, subject.slug), { recursive: true });
      writeFileSync(join(out, code, subject.slug, `${topic.slug}.json`), JSON.stringify(bundle));
      total += bundle.length;
    }
  }
  if (found.length) writeFileSync(join(out, code, "search.json"), JSON.stringify(found));
}

// A folder the catalog does not list would be left out without a word: say so.
for (const code of folders(questions)) {
  if (!catalog.languages.some((language) => language.code === code)) console.warn(`not in catalog.json, left out: questions/${code}`);
}

// The site's own words in each language but English, which is part of the site itself: one file a language,
// its phrases under "file.key" and its names for subjects, topics and tests from names.json.
const words = {};
for (const { code } of catalog.languages) {
  const dir = join(wordsDir, code);
  if (code === "en" || !existsSync(dir)) continue;
  const phrases = {};
  let names = {};
  for (const name of readdirSync(dir).filter((file) => file.endsWith(".json")).sort()) {
    const held = json(join(dir, name));
    if (name === "names.json") names = held;
    else for (const [key, phrase] of Object.entries(held)) phrases[`${name.slice(0, -5)}.${key}`] = phrase;
  }
  const count = Object.keys(phrases).length + Object.keys(names).length;
  if (!count) continue;
  mkdirSync(join(out, "words"), { recursive: true });
  writeFileSync(join(out, "words", `${code}.json`), JSON.stringify({ phrases, names }));
  words[code] = count;
}

const index = {
  languages: catalog.languages,
  subjects: catalog.subjects.map((subject) => ({
    ...subject,
    topics: subject.topics.map((topic) => ({ ...topic, ...(counts.get(`${subject.slug}/${topic.slug}`) ?? { mcq: {}, qa: {} }) })),
  })),
  tests: catalog.tests,
  contributors: [...credit].map(([name, files]) => ({ name, files: files.size })).sort((a, b) => b.files - a.files || a.name.localeCompare(b.name)),
  words,
};
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "index.json"), JSON.stringify(index));
console.log(`bank: ${total} question(s) in ${catalog.languages.length} language(s), ${counts.size} topic(s)`);
