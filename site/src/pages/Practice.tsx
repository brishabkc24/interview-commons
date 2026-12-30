/**
 * A practice set: one question to a screen. Choosing an option shows at once
 * whether it was right and why. Each answer is kept in this browser as it is
 * given, so progress survives a closed tab.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { CountUp, Flame, confetti, confettiFrom } from "../components/Motion";
import { Explanation, QuestionBlock, SaveButton } from "../components/QuestionBlock";
import { ResultHero } from "../components/ResultHero";
import { Rich, withoutFigures } from "../components/Rich";
import { FocusBar } from "../components/Shell";
import type { Pip } from "../components/Shell";
import { Empty, ErrorNote, Skeleton } from "../components/States";
import { isRight, loadByUids, loadPool, nextSet, shuffled } from "../lib/bank";
import type { Given, Question } from "../lib/bank";
import { useBank, useDir, useLang, useLoad, useTitle, useTopicName } from "../lib/hooks";
import { displayOrder, randomSeed } from "../lib/shuffle";
import { getStore, record } from "../lib/store";
import { useWords } from "../lib/words";
import type { Key } from "../lib/words";

const SET_SIZE = 10;

export function Practice() {
  const { subject = "" } = useParams();
  const [search] = useSearchParams();
  const topic = search.get("topic") ?? undefined;
  const group = search.get("group") ?? undefined;
  const mistakes = search.get("mode") === "mistakes";
  const [round, setRound] = useState(0);
  const bank = useBank();
  const lang = useLang();
  const words = useWords();
  const { t } = words;
  const index = bank.data;

  const loaded = useLoad(async () => {
    if (!index) return undefined;
    const { last, level } = getStore(); // as they stood when the set was dealt: answering must not reshuffle it
    if (mistakes) {
      const wrong = Object.keys(last).filter((uid) => last[uid] === 0 && uid.startsWith(`${subject}/`) && !uid.split("/")[2].startsWith("cards-"));
      const found = await loadByUids(index, lang, shuffled(wrong).slice(0, SET_SIZE * 3));
      return found.filter((question) => question.kind !== "qa").slice(0, SET_SIZE);
    }
    const pool = await loadPool(index, lang, { subject, topic, group, level: level || undefined }, "mcq");
    // A topic with too few questions at the chosen difficulty is filled up from the other levels.
    const rest = pool.length < SET_SIZE && level ? await loadPool(index, lang, { subject, topic, group }, "mcq") : [];
    const set = nextSet(pool, last, SET_SIZE, lang);
    return [...set, ...nextSet(rest.filter((question) => !set.includes(question)), last, SET_SIZE - set.length, lang)];
  }, [index, lang, subject, topic, group, mistakes, round]);

  const found = index?.subjects.find((item) => item.slug === subject);
  const title = mistakes ? t("subject.mistakes") : found?.topics.find((item) => item.slug === topic)?.name ?? (group ? words.group(group) : undefined) ?? found?.name ?? t("practice.title");
  const backLabel = found ? t("practice.backTo", { name: found.name }) : t("practice.backToSubject");
  const back = `/subject/${subject}`;
  useTitle(title);
  const again = useCallback(() => setRound((n) => n + 1), []);

  let body;
  if (bank.error || loaded.error) body = <ErrorNote message={bank.error ?? loaded.error ?? ""} onRetry={bank.error ? bank.reload : loaded.reload} />;
  else if (!loaded.data || loaded.loading) body = <Skeleton shape="question" />;
  else if (!loaded.data.length) {
    body = (
      <Empty title={t(mistakes ? "practice.noMistakes" : "practice.none")} action={<Link className="btn" to={back}>{backLabel}</Link>}>
        {t(mistakes ? "practice.noMistakesText" : "practice.noneText")}
      </Empty>
    );
  } else {
    return <PracticeSet key={round} subject={subject} lang={lang} questions={loaded.data} title={title} back={back} backLabel={backLabel} onAgain={again} />;
  }
  return (
    <div className="sitting" data-exam={subject}>
      <FocusBar back={back} title={title} part={0} />
      <main className="container container--read sitting__body">{body}</main>
    </div>
  );
}

type SetProps = {
  subject: string;
  lang: string;
  questions: Question[];
  title: string;
  back: string;
  /** The words on the way back, such as "Back to Aptitude". */
  backLabel: string;
  /** Deals another set; left out (the daily challenge), there is no "more" button. */
  onAgain?: () => void;
  /** Told the score once, when the last question has been passed. */
  onDone?: (right: number, outOf: number) => void;
};

const PRAISE: Key[] = ["practice.praise0", "practice.praise1", "practice.praise2", "practice.praise3", "practice.praise4", "practice.praise5"];

export function PracticeSet({ subject, lang, questions, title, back, backLabel, onAgain, onDone }: SetProps) {
  const dir = useDir();
  const { t } = useWords();
  const topicName = useTopicName();
  // The letters on the True and False boxes also answer from the keyboard, beside T and F.
  const trueKey = t("question.trueLetter").toLowerCase();
  const falseKey = t("question.falseLetter").toLowerCase();
  const [index, setIndex] = useState(0);
  const [picks, setPicks] = useState<Record<string, Given>>({});
  const [done, setDone] = useState(false);
  const orders = useMemo(() => new Map(questions.map((q) => [q.uid, displayOrder(q.kind, q.options.length, randomSeed())])), [questions]);

  const question = questions[index];
  const order = orders.get(question.uid) ?? [0, 1, 2, 3];
  const chosen = picks[question.uid];
  const answered = chosen !== undefined;
  const last = index === questions.length - 1;
  const right = questions.filter((q) => isRight(q, picks[q.uid])).length;

  // One mark a question for the bar at the top: how each answered one went, and where you are.
  const pips: Pip[] = questions.map((q, place) => {
    const pick = picks[q.uid];
    if (pick !== undefined) return isRight(q, pick) ? "right" : "wrong";
    if (place === index && !done) return "now";
    return place < index || done ? "skipped" : "todo";
  });

  // Right answers in a row, counted back from the latest one; a wrong one or a skip ends the run.
  let streak = 0;
  for (let place = answered ? index : index - 1; place >= 0; place--) {
    if (!isRight(questions[place], picks[questions[place].uid])) break;
    streak++;
  }

  const choose = useCallback(
    (given: Given | null) => {
      if (answered || done || given === null) return;
      setPicks((before) => ({ ...before, [question.uid]: given }));
      record(question.uid, isRight(question, given));
      // A right answer throws a little confetti from where it was given, once it has turned green.
      if (isRight(question, given)) window.setTimeout(() => confettiFrom(".option.is-right, .numbox.is-right, .orderlist.is-shown"), 60);
    },
    [answered, done, question],
  );

  const next = useCallback(() => {
    if (last) {
      setDone(true);
      onDone?.(right, questions.length);
      if (right >= questions.length * 0.7) window.setTimeout(() => confetti({ rain: true, count: 90 }), 300);
    } else {
      setIndex((n) => n + 1);
    }
    window.scrollTo(0, 0);
  }, [last, onDone, questions.length, right]);

  // Keys for a laptop: A to D or 1 to 4 choose, T and F answer true or false, Enter moves on.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (done || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof HTMLElement && event.target.closest("button, a, input, summary")) return;
      const key = event.key.toLowerCase();
      const place = "1234".indexOf(key) >= 0 ? "1234".indexOf(key) : "abcd".indexOf(key);
      if (question.kind === "mcq" && place >= 0 && key.length === 1) choose(order[place]);
      else if (question.kind === "tf" && (key === trueKey || key === falseKey)) choose(key === trueKey);
      else if (question.kind === "tf" && (key === "t" || key === "f")) choose(key === "t");
      else if (event.key === "Enter" && answered) next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answered, choose, done, falseKey, next, order, question.kind, trueKey]);

  if (done) {
    const tried = questions.filter((q) => picks[q.uid] !== undefined).length;
    return (
      <div className="sitting" data-exam={subject}>
        <FocusBar back={back} title={title} pips={pips} />
        <main className="container container--read sitting__body page-enter">
          <h2 className="visually-hidden">{t("practice.result")}</h2>
          <ResultHero
            share={right / questions.length}
            figure={<CountUp value={right} />}
            of={t("practice.outOf", { n: questions.length })}
            praise={t(PRAISE[Math.min(PRAISE.length - 1, Math.floor((right / questions.length) * (PRAISE.length - 1) + 0.001))])}
            detail={tried < questions.length ? t("practice.detailSkipped", { right, all: questions.length, skipped: questions.length - tried }) : t("practice.detail", { right, all: questions.length })}
            tally={[
              { label: t("practice.tallyRight"), value: right, tone: "right" },
              { label: t("practice.tallyWrong"), value: tried - right, tone: "wrong" },
              { label: t("practice.tallySkipped"), value: questions.length - tried, tone: "plain" },
            ]}
            win={right >= questions.length * 0.7}
          />
          <ol className="rows sitting__list">
            {questions.map((q, place) => {
              const pick = picks[q.uid];
              return (
                <li key={q.uid} style={{ "--i": place } as CSSProperties}>
                  <div className="row">
                    <span dir={dir} className="row__text clip">
                      {place + 1}. <Rich text={withoutFigures(q.text)} />
                    </span>
                    <span className="row__side">
                      <span className={`row__verdict${pick === undefined ? "" : isRight(q, pick) ? " is-right" : " is-wrong"}`}>
                        {t(pick === undefined ? "practice.wentSkipped" : isRight(q, pick) ? "practice.wentRight" : "practice.wentWrong")}
                      </span>
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="dialog__actions sitting__actions">
            {onAgain && (
              <button type="button" className="btn" onClick={onAgain}>
                {t("practice.more")}
              </button>
            )}
            <Link className={onAgain ? "btn btn--quiet" : "btn"} to={back}>
              {backLabel}
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="sitting" data-exam={subject}>
      <FocusBar back={back} title={title} part={index + (answered ? 1 : 0)} whole={questions.length} pips={pips}>
        {streak >= 2 && (
          // Keyed on the count, so the chip pops again each time the run grows.
          <span key={streak} className="streak">
            <Flame />
            <b>{streak}</b>
            <span className="streak__words"> {t("practice.inARow", { n: streak })}</span>
          </span>
        )}
        <span className="focusbar__count">{t("practice.place", { n: index + 1, all: questions.length })}</span>
      </FocusBar>
      <main className="container container--read sitting__body">
        <QuestionBlock
          key={question.uid}
          question={question}
          order={order}
          given={chosen}
          reveal={answered}
          onGive={choose}
          number={index + 1}
          label={topicName(question)}
          tools={<SaveButton uid={question.uid} />}
          lang={lang}
        >
          {answered && <Explanation text={question.explanation} />}
        </QuestionBlock>
      </main>
      <footer className="actionbar">
        <div className="container container--read actionbar__row">
          <button key={answered ? "go" : "skip"} type="button" className={answered ? "btn actionbar__go" : "btn btn--quiet"} onClick={next}>
            {t(answered ? (last ? "practice.seeResult" : "practice.next") : last ? "practice.skipFinish" : "practice.skip")}
          </button>
        </div>
      </footer>
    </div>
  );
}
