/** Saved questions, and the mistakes still waiting to be put right. */

import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { GoIcon, SubjectGlyph } from "../components/Motion";
import { Explanation, QuestionBlock, SaveButton, Source } from "../components/QuestionBlock";
import { Rich } from "../components/Rich";
import { Empty, ErrorNote, Skeleton } from "../components/States";
import { loadByUids, subjectOf } from "../lib/bank";
import type { Question } from "../lib/bank";
import { useBank, useDir, useLang, useLoad, useTitle, useTopicName } from "../lib/hooks";
import { dueCards, useStore } from "../lib/store";
import { useWords } from "../lib/words";

export function Saved() {
  const [search] = useSearchParams();
  const tab = search.get("tab") === "mistakes" ? "mistakes" : search.get("tab") === "due" ? "due" : "saved";
  const { t } = useWords();
  const title = t(tab === "mistakes" ? "saved.mistakes" : tab === "due" ? "saved.due" : "shell.saved");
  useTitle(title);
  return (
    <>
      <header className="head">
        <h1>{title}</h1>
      </header>
      <nav className="tabs" aria-label={t("saved.tabs")}>
        <Link to="?" replace aria-current={tab === "saved" ? "page" : undefined}>
          {t("saved.questions")}
        </Link>
        <Link to="?tab=mistakes" replace aria-current={tab === "mistakes" ? "page" : undefined}>
          {t("saved.mistakes")}
        </Link>
        <Link to="?tab=due" replace aria-current={tab === "due" ? "page" : undefined}>
          {t("saved.due")}
        </Link>
      </nav>
      {tab === "mistakes" ? <Mistakes /> : tab === "due" ? <Due /> : <SavedList />}
    </>
  );
}

function SavedList() {
  const bank = useBank();
  const lang = useLang();
  const { t } = useWords();
  const { saved } = useStore();
  const [uids] = useState(saved); // the list as it was on arrival: one unsaved here stays until the screen is left
  const index = bank.data;
  const loaded = useLoad(async () => (index ? loadByUids(index, lang, uids) : undefined), [index, lang, uids]);

  if (!uids.length) {
    return (
      <Empty title={t("saved.nothing")} action={<Link className="btn" to="/">{t("saved.start")}</Link>}>
        {t("saved.nothingText")}
      </Empty>
    );
  }
  if (bank.error || loaded.error) return <ErrorNote message={bank.error ?? loaded.error ?? ""} onRetry={bank.error ? bank.reload : loaded.reload} />;
  if (!loaded.data) return <Skeleton rows={4} />;
  if (!loaded.data.length) return <Empty title={t("saved.otherLanguage")}>{t("saved.otherLanguageText")}</Empty>;
  return (
    <ol className="review">
      {loaded.data.map((question) => (
        <li key={question.uid} data-exam={question.subject}>
          <SavedItem question={question} lang={lang} />
        </li>
      ))}
    </ol>
  );
}

function SavedItem({ question, lang }: { question: Question; lang: string }) {
  const dir = useDir();
  const { t } = useWords();
  const topicName = useTopicName();
  const [open, setOpen] = useState(false);
  const save = <SaveButton uid={question.uid} />;
  const show = (
    <div className="question__tools">
      <button type="button" className="linkbtn" onClick={() => setOpen(true)}>
        {t("question.showAnswer")}
      </button>
    </div>
  );

  if (question.kind === "qa") {
    return (
      <article dir={dir} className="question">
        <div className="question__head">
          <small className="muted">{topicName(question)}</small>
          {save}
        </div>
        <div className="question__text">
          <Rich text={question.text} />
        </div>
        {open ? (
          <>
            <div className="well">
              <h3>{t("question.modelAnswer")}</h3>
              <div className="well__text">
                <Rich text={question.explanation} />
              </div>
            </div>
            <Source question={question} lang={lang} />
          </>
        ) : (
          show
        )}
      </article>
    );
  }
  return (
    <QuestionBlock question={question} order={question.options.map((_, at) => at)} given={question.kind === "order" ? question.options.map((_, at) => at) : undefined} reveal={open} label={topicName(question)} tools={save} lang={lang}>
      {open ? <Explanation text={question.explanation} /> : show}
    </QuestionBlock>
  );
}

/** Cards whose day to come back has arrived, by subject. */
function Due() {
  const bank = useBank();
  const { t } = useWords();
  const { cards } = useStore();
  const rows = (bank.data?.subjects ?? []).map((subject) => ({ subject, count: dueCards(cards, subject.slug).length })).filter((row) => row.count > 0);
  if (!rows.length) return <Empty title={t("cards.noDue")}>{t("saved.noDueText")}</Empty>;
  return (
    <ul className="rows mistakes">
      {rows.map(({ subject, count }) => (
        <li key={subject.slug} data-exam={subject.slug}>
          <Link className="row row--lead" to={`/cards/${subject.slug}?due=1`}>
            <span className="row__lead row__icon" aria-hidden="true">
              <SubjectGlyph subject={subject.slug} />
            </span>
            <span className="row__title row__title--small">{subject.name}</span>
            <span className="row__text">{t("saved.dueText")}</span>
            <span className="row__side">
              <span className="score-pill">{t("common.cards", { n: count })}</span>
              <span className="examcard__go" aria-hidden="true">
                <GoIcon />
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Mistakes() {
  const bank = useBank();
  const { t } = useWords();
  const { last } = useStore();
  const counts = new Map<string, number>();
  for (const [uid, went] of Object.entries(last)) {
    if (went === 0 && !uid.split("/")[2]?.startsWith("cards-")) counts.set(subjectOf(uid), (counts.get(subjectOf(uid)) ?? 0) + 1);
  }
  const rows = (bank.data?.subjects ?? []).filter((subject) => counts.has(subject.slug));
  if (!rows.length) return <Empty title={t("saved.noMistakes")}>{t("saved.noMistakesText")}</Empty>;
  return (
    <ul className="rows mistakes">
      {rows.map((subject) => (
        <li key={subject.slug} data-exam={subject.slug}>
          <Link className="row row--lead" to={`/practice/${subject.slug}?mode=mistakes`}>
            <span className="row__lead row__icon" aria-hidden="true">
              <SubjectGlyph subject={subject.slug} />
            </span>
            <span className="row__title row__title--small">{subject.name}</span>
            <span className="row__text">{t("saved.mistakesText")}</span>
            <span className="row__side">
              <span className="score-pill">{t("common.questions", { n: counts.get(subject.slug) ?? 0 })}</span>
              <span className="examcard__go" aria-hidden="true">
                <GoIcon />
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
