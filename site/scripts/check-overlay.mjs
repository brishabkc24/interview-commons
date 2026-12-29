// Checks how a language is laid over English (src/lib/overlay.ts): a translated
// question takes the place of the English one, and the rest stay in English.
// Then, for the real bank, that no translated question is left out by it.
//
//   node --experimental-strip-types site/scripts/check-overlay.mjs

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { SOURCE, overlay, overlayFound } from "../src/lib/overlay.ts";

let problems = 0;
const expect = (ok, what) => {
  if (ok) return;
  problems += 1;
  console.log(`PROBLEM ${what}`);
};

// Two files of two questions; the second file is translated.
const base = [
  { file: "01", id: 1, text: "one" },
  { file: "01", id: 2, text: "two" },
  { file: "02", id: 1, text: "three" },
  { file: "02", id: 2, text: "four" },
];
const own = [
  { file: "02", id: 1, text: "trois" },
  { file: "02", id: 2, text: "quatre" },
];
const shown = overlay(base, own, "fr");
expect(shown.length === 4, "every question of the topic is shown");
expect(shown.map((item) => item.text).join() === "one,two,trois,quatre", "a translated question takes the place of the English one, in the same order");
expect(shown.map((item) => item.lang).join() === `${SOURCE},${SOURCE},fr,fr`, "each question says which language its words are in");
expect(overlay(base, [], "fr").every((item) => item.lang === SOURCE), "with nothing translated, everything is in English");
expect(overlay(base, base, SOURCE).every((item) => item.lang === SOURCE), "English over English stays English");
expect(base.every((item) => !("lang" in item)), "the lists handed in are left as they were");

const lines = [["aptitude", "ages", "01", 1, "mcq", "How old"], ["aptitude", "ages", "01", 2, "mcq", "How young"]];
const found = overlayFound(lines, [["aptitude", "ages", "01", 2, "mcq", "Quel âge"]]);
expect(found.length === 2 && found[0][5] === "How old" && found[1][5] === "Quel âge", "the search list takes the translated wording where there is one");

// The real bank: every translated question must have an English one to stand in for.
const questions = resolve(dirname(fileURLToPath(import.meta.url)), "../../questions");
const json = (file) => JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
const catalog = json(join(questions, "catalog.json"));
let translated = 0;
for (const { code } of catalog.languages) {
  if (code === SOURCE) continue;
  for (const subject of catalog.subjects) {
    for (const topic of subject.topics) {
      const dir = join(questions, code, subject.slug, topic.slug);
      if (!existsSync(dir)) continue;
      const read = (folder) =>
        existsSync(folder)
          ? readdirSync(folder)
              .filter((name) => name.endsWith(".json"))
              .flatMap((name) => json(join(folder, name)).map((item) => ({ file: name.slice(0, -5), ...item })))
          : [];
      const mine = read(dir);
      const kept = overlay(read(join(questions, SOURCE, subject.slug, topic.slug)), mine, code).filter((item) => item.lang === code);
      translated += kept.length;
      expect(kept.length === mine.length, `${code}/${subject.slug}/${topic.slug}: ${mine.length - kept.length} translated question(s) have no English one of the same file and number`);
    }
  }
}

console.log(problems ? `${problems} problem(s)` : `A language is laid over English as it should be; ${translated} translated question(s) in the bank, none left out.`);
process.exit(problems ? 1 : 0);
