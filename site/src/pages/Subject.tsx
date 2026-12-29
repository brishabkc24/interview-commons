/**
 * One subject's page: a band in its colours with how far this browser has
 * come, then its topics to practise, its interview cards and its timed tests.
 */

import type { CSSProperties, ReactNode } from "react";
import { Link, useParams } from "react-router-dom";

import { CheckIcon, ClockIcon, SheetIcon } from "../components/Icons";
import { GoIcon, Ring, SubjectGlyph, Words } from "../components/Motion";
import { Empty, Load } from "../components/States";
import { Translated } from "../components/Translated";
import type { Index, Subject, Topic } from "../lib/bank";
import { SOURCE } from "../lib/bank";
import { clock, percent, plural } from "../lib/format";
import { useBank, useLang, useTitle } from "../lib/hooks";
import { dueCards, setLevel, useStore } from "../lib/store";
import { countOf } from "./Home";

const nth = (index: number) => ({ "--i": index }) as CSSProperties;
const num = (value: number) => value.toLocaleString("en");

function Heading({ children, size }: { children: ReactNode; size?: number }) {
  return (
    <h2 className="exam-h2">
      <span>{children}</span>
      {size !== undefined && <span className="exam-h2__count">{num(size)}</span>}
    </h2>
  );
}

export function SubjectPage() {
  const { subject: slug } = useParams();
  const bank = useBank();
  return (
    <Load from={bank} shape="tiles" rows={5}>
      {(index) => {
        const subject = index.subjects.find((item) => item.slug === slug);
        return subject ? <SubjectView index={index} subject={subject} /> : <Empty title="There is no such subject." action={<Link className="btn" to="/">See the subjects</Link>} />;
      }}
    </Load>
  );
}

const go = (
  <span className="examcard__go">
    <GoIcon />
  </span>
);

/** The topic buttons under "Pick a topic". With `seenBy` each shows seen / total, and a topic seen in full gets a tick. */
function TopicChips({ topics, to, kind, lang, seenBy }: { topics: Topic[]; to: (topic: Topic) => string; kind: "mcq" | "qa"; lang: string; seenBy?: Map<string, [number, number]> }) {
  return (
    <ul>
      {topics.map((topic, index) => {
        const total = topic[kind][lang] ?? 0;
        // In another language than English, a topic with translated questions carries that language's code.
        const own = lang === SOURCE ? 0 : (topic.own[kind][lang] ?? 0);
        const seen = seenBy ? Math.min(seenBy.get(topic.slug)?.[0] ?? 0, total) : null;
        const done = seen !== null && total > 0 && seen === total;
        return (
          <li key={topic.slug} style={nth(Math.min(index, 14))}>
            <Link className="btn btn--quiet btn--small" to={to(topic)}>
              {topic.name}
              {own > 0 && (
                <span className="langtag langtag--own" title={`${num(own)} of ${num(total)} translated`}>
                  {lang}
                  <span className="visually-hidden">: {num(own)} translated</span>
                </span>
              )}
              <span className={done ? "topics__n topics__n--done" : "topics__n"}>
                {done && <CheckIcon />}
                {seen === null ? num(total) : `${num(seen)} / ${num(total)}`}
                {done && <span className="visually-hidden">, finished</span>}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function SubjectView({ index, subject }: { index: Index; subject: Subject }) {
  const lang = useLang();
  const { last, attempt, level, cards: rated } = useStore();
  const due = dueCards(rated, subject.slug).length;
  useTitle(subject.name);

  const practice = subject.topics.filter((topic) => (topic.mcq[lang] ?? 0) > 0);
  const cards = subject.topics.filter((topic) => (topic.qa[lang] ?? 0) > 0);
  const total = countOf(subject, "mcq", lang);
  const tests = index.tests.filter((test) => test.subject === subject.slug && total >= test.sections.reduce((sum, section) => sum + section.count, 0));
  const running = attempt && attempt.endsAt > Date.now() && attempt.subject === subject.slug ? attempt : null;

  // How this browser has done in each topic: seen and right, multiple-choice only (cards are in files named cards-...).
  const seenBy = new Map<string, [number, number]>();
  for (const [uid, right] of Object.entries(last)) {
    const [its, topic, file] = uid.split("/");
    if (its !== subject.slug || file.startsWith("cards-")) continue;
    const [seen, correct] = seenBy.get(topic) ?? [0, 0];
    seenBy.set(topic, [seen + 1, correct + right]);
  }
  const seenAll = practice.reduce((sum, topic) => sum + Math.min(seenBy.get(topic.slug)?.[0] ?? 0, topic.mcq[lang] ?? 0), 0);
  const rightAll = practice.reduce((sum, topic) => sum + (seenBy.get(topic.slug)?.[1] ?? 0), 0);
  const wrong = seenAll - rightAll;

  // Aptitude's topics come in groups; a subject without groups is one list.
  const groups = [...new Set(practice.map((topic) => topic.group ?? ""))];

  return (
    <div data-exam={subject.slug}>
      <header className="banner">
        <span className="exam-band__deco" aria-hidden="true">
          <span className="exam-band__orbit exam-band__orbit--1" />
          <span className="exam-band__orbit exam-band__orbit--2" />
          <span className="exam-band__bubble" />
        </span>
        <div className="head">
          <h1>
            <Words text={subject.name} />
          </h1>
          <p className="lead">{subject.tagline}</p>
        </div>
        <SubjectGlyph subject={subject.slug} big />
        {total > 0 && (
          <div className="exam-progress exam-progress--in">
            <p className="exam-progress__text">
              <strong>{num(seenAll)}</strong> of {plural(total, "question")} seen
              {seenAll > 0 && <span className="exam-progress__right"> · {percent(rightAll, seenAll)} right</span>}
            </p>
            <span className="exam-progress__bar">
              <span className="exam-progress__fill" style={{ "--share": Math.max(seenAll / total, seenAll ? 0.012 : 0) } as CSSProperties} />
            </span>
          </div>
        )}
      </header>

      <Translated topics={subject.topics} />

      {running && (
        <section className="opens">
          <Heading>A test is running</Heading>
          <ul className="rows">
            <li>
              <Link className="row row--lead" to="/attempt">
                <span className="row__lead row__icon row__icon--live">
                  <ClockIcon />
                </span>
                <span className="row__title row__title--small">{running.name ?? "Timed test"}</span>
                <span className="row__text">The clock has not stopped. Carry on where you were.</span>
                <span className="row__side exam-left">{clock((running.endsAt - Date.now()) / 1000)} left</span>
              </Link>
            </li>
          </ul>
        </section>
      )}

      {practice.length > 0 && (
        <section className="opens">
          <Heading size={practice.length}>Practise by topic</Heading>
          <p>Ten questions at a time. New ones come first, then the ones you got wrong.</p>
          <div className="levelrow">
            <span id="level-label">Difficulty</span>
            <div className="seg" role="group" aria-labelledby="level-label">
              {["Any", "Easy", "Medium", "Hard"].map((name, key) => (
                <button key={name} type="button" aria-pressed={level === key} onClick={() => setLevel(key)}>
                  {name}
                </button>
              ))}
            </div>
          </div>
          <ul className="rows">
            <li>
              <Link className="row row--lead" to={`/practice/${subject.slug}`}>
                <span className="row__lead row__icon">
                  <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                    <path d="M3 6h3.500c4 0 5 10 9 10H19M3 16h3.500c1.300 0 2.300-1 3.200-2.400M19 6h-3.500c-1.300 0-2.300 1-3.200 2.400M16.500 3.500 19 6l-2.500 2.500M16.500 13.500 19 16l-2.500 2.500" />
                  </svg>
                </span>
                <span className="row__title row__title--small">All topics, mixed</span>
                <span className="row__text">
                  {plural(total, "question")} from {plural(practice.length, "topic")}
                </span>
                <span className="row__side">{go}</span>
              </Link>
            </li>
            {wrong > 0 && (
              <li>
                <Link className="row row--lead" to={`/practice/${subject.slug}?mode=mistakes`}>
                  <span className="row__lead row__icon">
                    <SheetIcon />
                  </span>
                  <span className="row__title row__title--small">My mistakes</span>
                  <span className="row__text">{plural(wrong, "question")} to put right</span>
                  <span className="row__side">{go}</span>
                </Link>
              </li>
            )}
            {groups.map((group) => {
              const topics = practice.filter((topic) => (topic.group ?? "") === group);
              const size = topics.reduce((sum, topic) => sum + (topic.mcq[lang] ?? 0), 0);
              const seen = topics.reduce((sum, topic) => sum + Math.min(seenBy.get(topic.slug)?.[0] ?? 0, topic.mcq[lang] ?? 0), 0);
              return (
                <li key={group} className="exam-subject">
                  <Link className="row row--lead" to={`/practice/${subject.slug}${group ? `?group=${encodeURIComponent(group)}` : ""}`}>
                    <span className="row__lead">
                      <Ring share={size ? seen / size : 0} size={52} stroke={6}>
                        <small>{percent(seen, size)}</small>
                      </Ring>
                    </span>
                    <span className="row__title row__title--small">{group || "Every topic"}</span>
                    <span className="row__text exam-subject__meta">
                      <strong>{num(seen)}</strong> of {num(size)} seen · {plural(topics.length, "topic")}
                    </span>
                    <span className="row__side">{go}</span>
                  </Link>
                  <details className="topics" open={groups.length === 1}>
                    <summary>
                      <span>Pick a topic</span>
                      <svg className="topics__chevron" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                        <path d="m4 6 4 4 4-4" />
                      </svg>
                    </summary>
                    <TopicChips topics={topics} kind="mcq" lang={lang} seenBy={seenBy} to={(topic) => `/practice/${subject.slug}?topic=${topic.slug}`} />
                  </details>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {cards.length > 0 && (
        <section className="opens">
          <Heading size={cards.length}>Interview cards</Heading>
          <p>A question an interviewer might ask, then a model answer to compare with your own.</p>
          <ul className="rows">
            {due > 0 && (
              <li>
                <Link className="row row--lead" to={`/cards/${subject.slug}?due=1`}>
                  <span className="row__lead row__icon row__icon--live">
                    <ClockIcon />
                  </span>
                  <span className="row__title row__title--small">Due for review</span>
                  <span className="row__text">{plural(due, "card")} you rated earlier, ready for another look</span>
                  <span className="row__side">{go}</span>
                </Link>
              </li>
            )}
            <li className="exam-subject">
              <Link className="row row--lead" to={`/cards/${subject.slug}`}>
                <span className="row__lead row__icon">
                  <SheetIcon />
                </span>
                <span className="row__title row__title--small">All topics, mixed</span>
                <span className="row__text">{plural(countOf(subject, "qa", lang), "card")}</span>
                <span className="row__side">{go}</span>
              </Link>
              <details className="topics">
                <summary>
                  <span>Pick a topic</span>
                  <svg className="topics__chevron" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                    <path d="m4 6 4 4 4-4" />
                  </svg>
                </summary>
                <TopicChips topics={cards} kind="qa" lang={lang} to={(topic) => `/cards/${subject.slug}?topic=${topic.slug}`} />
              </details>
            </li>
          </ul>
        </section>
      )}

      {tests.length > 0 && (
        <section className="opens">
          <Heading size={tests.length}>Timed tests</Heading>
          <p>Against the clock, with nothing shown until you hand in.</p>
          <ul className="rows">
            {tests.map((test) => (
              <li key={test.slug}>
                <Link className="row row--lead" to={`/test/${test.slug}`}>
                  <span className="row__lead row__icon">
                    <ClockIcon />
                  </span>
                  <span className="row__title row__title--small">{test.name}</span>
                  <span className="row__text exam-test">
                    <span className="exam-chips">
                      <span className="exam-chip">{plural(test.sections.reduce((sum, section) => sum + section.count, 0), "question")}</span>
                      <span className="exam-chip">{plural(test.minutes, "minute")}</span>
                    </span>
                    <span className="exam-test__about">{test.description}</span>
                  </span>
                  <span className="row__side">{go}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!practice.length && !cards.length && <Empty title="No questions here in this language yet.">Pick another language at the top, or help translate this subject.</Empty>}
    </div>
  );
}
