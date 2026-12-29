/**
 * The way in: every subject as a card under a moving opening picture, with how
 * far this browser has come in each.
 */

import { useState } from "react";
import type { CSSProperties } from "react";
import { Link, useNavigate } from "react-router-dom";

import { BoltIcon, ClockIcon, SaveIcon, SheetIcon } from "../components/Icons";
import { CountUp, Flame, GoIcon, HeroScene, SubjectGlyph, Words, usePointerGlow } from "../components/Motion";
import { Empty, Load } from "../components/States";
import { Translated } from "../components/Translated";
import type { Subject } from "../lib/bank";
import { subjectOf } from "../lib/bank";
import { REPO } from "../lib/brand";
import { dayKey } from "../lib/format";
import { useBank, useLang, useTitle } from "../lib/hooks";
import { dueCards, streakOf, useStore } from "../lib/store";
import { useWords } from "../lib/words";

const nth = (index: number) => ({ "--i": index }) as CSSProperties;
export const countOf = (subject: Subject, kind: "mcq" | "qa", lang: string) => subject.topics.reduce((sum, topic) => sum + (topic[kind][lang] ?? 0), 0);

/** What to do today: the daily challenge, the cards due for review, a mock round, and a test of your own. */
function Today({ mock }: { mock: boolean }) {
  const { daily, days, cards, attempt } = useStore();
  const { t } = useWords();
  const done = daily[dayKey()];
  const { streak, today } = streakOf(days);
  const due = dueCards(cards).length;
  const running = attempt && attempt.endsAt > Date.now() ? attempt : null;
  return (
    <div className="today">
      <Link className={done ? "todaycard" : "todaycard todaycard--go"} to="/daily">
        <span className="todaycard__top">
          <BoltIcon />
          {streak > 0 && (
            <span className="streak">
              <Flame lit={today} />
              <b>{streak}</b>
              <span className="streak__words"> {t("home.streak", { n: streak })}</span>
            </span>
          )}
        </span>
        <span className="todaycard__title">{t("home.today")}</span>
        <span className="todaycard__text">{done ? t("home.todayDone", { right: done[0], all: done[1] }) : t("home.todayText")}</span>
      </Link>
      {running ? (
        <Link className="todaycard" to="/attempt">
          <span className="todaycard__top">
            <ClockIcon />
          </span>
          <span className="todaycard__title">{t("home.running")}</span>
          <span className="todaycard__text">{t("home.runningText", { name: running.name ?? t("home.yourTest") })}</span>
        </Link>
      ) : (
        mock && (
          <Link className="todaycard" to="/test/mock-round">
            <span className="todaycard__top">
              <ClockIcon />
            </span>
            <span className="todaycard__title">{t("home.mock")}</span>
            <span className="todaycard__text">{t("home.mockText")}</span>
          </Link>
        )
      )}
      <Link className="todaycard" to="/build">
        <span className="todaycard__top">
          <SheetIcon />
        </span>
        <span className="todaycard__title">{t("home.build")}</span>
        <span className="todaycard__text">{t("home.buildText")}</span>
      </Link>
      {due > 0 && (
        <Link className="todaycard" to="/saved?tab=due">
          <span className="todaycard__top">
            <SaveIcon />
          </span>
          <span className="todaycard__title">{t("home.due", { n: due })}</span>
          <span className="todaycard__text">{t("home.dueText")}</span>
        </Link>
      )}
    </div>
  );
}

function HomeSearch() {
  const navigate = useNavigate();
  const { t } = useWords();
  const [query, setQuery] = useState("");
  return (
    <form
      className="homesearch"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        navigate(query.trim() ? `/search?q=${encodeURIComponent(query.trim())}` : "/search");
      }}
    >
      <label className="visually-hidden" htmlFor="home-search">
        {t("shell.search")}
      </label>
      <input id="home-search" className="input" type="search" placeholder={t("shell.search")} value={query} onChange={(event) => setQuery(event.target.value)} />
      <button type="submit" className="btn btn--quiet">
        {t("home.searchButton")}
      </button>
    </form>
  );
}

export function Home() {
  const bank = useBank();
  const lang = useLang();
  const { last } = useStore();
  const glow = usePointerGlow<HTMLDivElement>();
  const { t, rich } = useWords();
  const bold = { b: (text: string) => <b>{text}</b> };
  useTitle("");
  return (
    <Load from={bank} shape="home">
      {({ subjects, tests }) => {
        const listed = subjects.filter((subject) => countOf(subject, "mcq", lang) + countOf(subject, "qa", lang) > 0);
        if (!listed.length) return <Empty title={t("home.empty")}>{t("home.emptyText")}</Empty>;
        const questions = listed.reduce((sum, subject) => sum + countOf(subject, "mcq", lang), 0);
        const cards = listed.reduce((sum, subject) => sum + countOf(subject, "qa", lang), 0);
        const seen = new Map<string, number>();
        for (const uid of Object.keys(last)) seen.set(subjectOf(uid), (seen.get(subjectOf(uid)) ?? 0) + 1);
        const topics = listed.flatMap((subject) => subject.topics.filter((topic) => (topic.mcq[lang] ?? 0) + (topic.qa[lang] ?? 0) > 0).map((topic) => topic.name));
        const ticker = topics.filter((_, index) => index % Math.ceil(topics.length / 24) === 0);
        return (
          <div ref={glow}>
            <section className="hero" data-glow>
              <span className="hero__mesh" aria-hidden="true" />
              <span className="hero__grid" aria-hidden="true" />
              <div className="hero__text">
                <h1>
                  <Words text={t("home.title")} accent={2} />
                </h1>
                <p className="lead">{t("home.lead")}</p>
                <ul className="hero__facts">
                  <li>
                    <strong>
                      <CountUp value={questions} ms={1600} />
                    </strong>
                    <span>{t("home.factQuestions", { n: questions })}</span>
                  </li>
                  <li>
                    <strong>
                      <CountUp value={cards} ms={1300} />
                    </strong>
                    <span>{t("home.factCards", { n: cards })}</span>
                  </li>
                  <li>
                    <strong>
                      <CountUp value={listed.length} />
                    </strong>
                    <span>{t("home.factSubjects", { n: listed.length })}</span>
                  </li>
                </ul>
              </div>
              <div className="hero__scene">
                <span className="hero__ring" aria-hidden="true" />
                <HeroScene />
              </div>
              <div className="hero__ticker" aria-hidden="true">
                <ul>
                  {[...ticker, ...ticker].map((name, index) => (
                    <li key={index}>{name}</li>
                  ))}
                </ul>
              </div>
            </section>
            <Today mock={tests.some((test) => test.slug === "mock-round")} />
            <HomeSearch />
            <Translated topics={listed.flatMap((subject) => subject.topics)} />
            <ul className="examgrid">
              {listed.map((subject, index) => {
                const mcq = countOf(subject, "mcq", lang);
                const qa = countOf(subject, "qa", lang);
                const done = seen.get(subject.slug) ?? 0;
                return (
                  <li key={subject.slug} className="rise" style={nth(index + 2)} data-exam={subject.slug}>
                    <Link className="examcard" data-glow to={`/subject/${subject.slug}`}>
                      <span className="examcard__top">
                        <SubjectGlyph subject={subject.slug} />
                        {done > 0 && <span className="tag">{t("home.seen", { n: done })}</span>}
                      </span>
                      <span className="examcard__title">{subject.name}</span>
                      <span className="examcard__text">{subject.tagline}</span>
                      <span className="examcard__facts">
                        {mcq > 0 && <span>{rich("home.subjectQuestions", { n: mcq }, bold)}</span>}
                        {qa > 0 && <span>{rich("home.subjectCards", { n: qa }, bold)}</span>}
                      </span>
                      <span className="examcard__foot">
                        <span>{t("common.topics", { n: subject.topics.filter((topic) => (topic.mcq[lang] ?? 0) + (topic.qa[lang] ?? 0) > 0).length })}</span>
                        <span className="examcard__go">
                          <GoIcon />
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <section className="opens pitch">
              <h2>{t("home.open")}</h2>
              <p>{t("home.openText")}</p>
              <div className="head__actions">
                <Link className="btn" to="/write">
                  {t("home.write")}
                  <GoIcon />
                </Link>
                <Link className="linkbtn" to="/contribute">
                  {t("home.otherWays")}
                </Link>
                <a className="linkbtn" href={REPO} target="_blank" rel="noreferrer">
                  {t("home.source")}
                </a>
              </div>
            </section>
          </div>
        );
      }}
    </Load>
  );
}
