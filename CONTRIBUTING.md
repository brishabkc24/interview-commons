# Contributing to Interview Commons

Thanks for helping. There are four ways to help, and the first three need no
coding at all.

| I want to... | What to do |
| --- | --- |
| Add questions | Write ten questions in one new file and open a pull request. See [Add questions](#add-questions). |
| Translate | Translate one file of ten questions into your language. See [Translate a file](#translate-a-file). |
| Report a wrong question | Use "Report a mistake" under the question on the website. See [Report a wrong question](#report-a-wrong-question). |
| Fix a bug or build a feature | See [Change the code](#change-the-code). |

New here? Pick an issue labelled
[good first issue](https://github.com/brishabkc24/interview-commons/labels/good%20first%20issue).

## Before you start

These keep work from being done twice and reviews quick.

1. **Claim the issue.** Comment "I'll take this" on it before you start. The
   first comment holds it. If someone else has claimed it, pick another.
2. **One at a time.** Hold one issue and one open pull request at a time. When
   yours is merged, take the next.
3. **A claim lasts seven days.** With no pull request by then, the issue is
   open to others again.
4. **It must be your own work.** Tools may help you, AI assistants included,
   but you must have read, run and understood everything you send, and you
   answer the review yourself. Say in the pull request how you tried it.
5. **No unattended agents.** A pull request opened by a bot or an automated
   agent, or with commits not under your own account, is closed.

A pull request that skips these may be closed with a pointer back here. Open
it again once it fits.

## Add questions

**The quick way:** open the
[Write questions](https://brishabkc24.github.io/interview-commons/#/write)
page on the site. Pick a topic, fill in the form for each of your ten
questions, and it builds the file, checks it as you type, and opens GitHub
with the file filled in. Then it is two clicks: **Commit changes** and
**Create pull request**. The steps below do the same thing by hand.

The question bank is plain JSON under `questions/`. Every batch is its own
small file, so two people never edit the same file.

### 1. Make the file

Fork the repository, then add **one new file**:

```
questions/en/<subject>/<topic>/<your-github-name>-01.json
```

For example `questions/en/sql/sql-queries/ada-01.json`. Use `-02`, `-03` for
later batches in the same topic. The subject and topic must be folders that
already exist; the full list is in [`questions/catalog.json`](questions/catalog.json).

| Subject | Folder |
| --- | --- |
| Aptitude | `aptitude` |
| Programming | `programming` |
| Data Structures and Algorithms | `data-structures` |
| SQL and Databases | `sql` |
| Operating Systems | `operating-systems` |
| Networking | `networking` |
| System Design | `system-design` |
| Security | `security` |
| Web Development | `web` |
| Software Engineering | `software-engineering` |
| HR and Behavioural | `hr` |

To propose a topic that is missing, open a "New questions" issue first.

Everything can be done in the browser: open the topic's folder on GitHub,
choose **Add file → Create new file**, paste the questions, and GitHub offers
to open the pull request.

### 2. Write the questions

The file is one JSON array of ten questions. A question looks like this:

```json
[
  {
    "id": 1,
    "kind": "mcq",
    "difficulty": 1,
    "text": "Which SQL clause filters groups after GROUP BY has been applied?",
    "options": ["WHERE", "HAVING", "ORDER BY", "DISTINCT"],
    "answer": 1,
    "explanation": "HAVING filters groups; WHERE filters rows before they are grouped."
  }
]
```

`answer` counts from zero, so `1` means the second option. Number the
questions 1 to 10 with `id`.

Multiple choice is one of six kinds. A file may instead hold "choose all that
apply" (`multi`), true or false (`tf`), "type the number" (`num`), "put in
order" (`order`) or interview cards with a model answer (`qa`): one kind to a
file. Questions can carry code blocks, tables, formulas and line drawings. The
full format is in [`questions/FORMAT.md`](questions/FORMAT.md).

The rules that matter most:

1. **Write the questions yourself.** Do not copy wording from past papers,
   books, apps or websites.
2. **Write for readers anywhere in the world.** No local currency, place
   names or holidays.
3. **Use facts that are certain and do not go out of date.**
4. **Exactly one answer is right**, and wrong options are believable. No
   "All of the above" or "None of the above".
5. **Spread the right answer** over the positions.
6. **Run your code.** For a question about what code prints, run it and take
   the answer from the output.
7. **Solve every calculation in full** and check it a second way before
   writing the answer.
8. **Do not repeat what the bank already asks.**
   `python tools/check_bank.py --show <subject> <topic>` lists it, and so does
   the topic's folder on GitHub.

Whoever submits a question is responsible for its answer being right. A
question that cannot be confirmed is left out.

### 3. Check the file

A check runs by itself on every pull request and says what to fix. To run the
same checks on a laptop first (Python 3.11 or newer, nothing to install):

```
python tools/check_bank.py questions/en/<subject>/<topic>/<file>.json
```

### 4. Open the pull request

One file per pull request, with the issue number in the description if there
is one ("Closes #12"). The batch is then answered a second time without sight
of the marked answers; where the two differ, the question is discussed in the
pull request.

## Translate a file

A translation is one file too.

1. Pick an English file, for example
   `questions/en/aptitude/percentages/01.json`, and say which in a
   "Translation" issue so nobody else does the same one.
2. Copy it to the same path under your language's
   [two-letter code](https://en.wikipedia.org/wiki/List_of_ISO_639_language_codes):
   `questions/es/aptitude/percentages/01.json`.
3. Translate `text`, `options`, `unit` and `explanation`. Leave `id`, `kind`,
   `difficulty` and `answer` exactly as they are, keep the options in the same
   order, and leave code and formulas alone.
4. If yours is the first file in that language, add the language to the
   `languages` list in `questions/catalog.json`:
   `{ "code": "es", "name": "Español" }`.

The check on the pull request compares the translation with the English file.
The website shows a language picker as soon as a second language exists. A
question with no translation yet is shown in English with a small tag, so a
language is usable from its first file. The site's buttons and headings are
translated separately: see the next section.

## Translate the site's buttons and headings

The site's own words live in small files under [`words/`](words), one folder a
language and one file a screen. English is the source:

| File | What it holds |
| --- | --- |
| `words/en/shell.json` | The top bar, the menu and the foot of the page |
| `words/en/home.json` | The home page |
| `words/en/subject.json` | A subject's page |
| `words/en/question.json` | A question, wherever it is shown: its hints, verdicts and links |
| `words/en/practice.json` | A practice set, today's challenge and the result |
| `words/en/cards.json` | The interview cards |
| `words/en/saved.json` | The saved questions and the mistakes |
| `words/en/search.json` | The search page |
| `words/en/common.json` | Counts used on several screens |
| `words/en/names.json` | The names of subjects, topics and tests |

1. Copy one English file to the same name under your language, for example
   `words/fr/home.json`. One file to a pull request.
2. Translate the text on the right of each line. Leave the name on the left
   as it is.
3. Keep every `{place}` and every `<b>mark</b>` exactly as written: the site
   fills them in. `"{n} seen"` may become `"{n} vus"`.
4. Where English has a wording for `one` and for `other`, give the forms your
   language has (`one`, `few`, `many`, `other` and so on). `other` is always
   needed.

A phrase you leave out is shown in English, so a file can be sent in part. The
check on the pull request compares your file with the English one. More screens
will move into `words/` over time. `words/en/names.json` is written from
`questions/catalog.json`, so change a name there and not in that file.

## Report a wrong question

On the website, every answered question has a **Report a mistake** link under
it. It opens the "Wrong question" form with the question already named. Say
which answer is right and why, with a source if possible.

To fix it yourself, edit the question in its file and open a pull request. The
link "See this question's file" under the question leads to the file. Never
change a question's `id`.

## Change the code

The website is React with Vite (Node 22 or newer) and is plain files once
built: no server and no database. The checks are plain Python (3.11 or newer).

```
cd site
npm install
npm run dev
```

Open http://127.0.0.1:5193. `npm run build` also writes every question as a
plain page under `site/public/read/` for search engines. Before opening a pull
request:

```
python -m pip install -r requirements-dev.txt
python -m pytest
cd site && npm run build
```

A few things to know:

- **Talk first for anything large.** Open an issue describing the change before
  writing a feature, so the work is not wasted.
- **The site keeps no accounts.** Progress lives in the visitor's browser.
  Features that need a server are out of scope.
- **Add a test** in `tools/tests` for any change to the checks.
- **Keep a pull request to one thing.** Small ones are reviewed sooner.

## Licence of contributions

The project is under the [MIT licence](LICENSE). By opening a pull request you
agree that your contribution is released under the same licence, and you
confirm that you wrote it yourself and have the right to give it.

## Conduct

Be kind and patient; many contributors here are opening their first pull
request. See the [code of conduct](CODE_OF_CONDUCT.md).
