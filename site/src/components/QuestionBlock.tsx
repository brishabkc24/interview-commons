/**
 * One question as it is printed on the paper: its number, the text, and the
 * place to answer it, which depends on the kind of question: lettered options
 * to choose one of, boxes to tick several, True and False, a box to type a
 * number in, or a list to put in order. Once the right answer may be shown,
 * right is green and wrong is red, each with a word beside it so colour is
 * never the only sign. With the answer showing, a small line under the
 * question leads to the question's own file and to the form for reporting a
 * mistake in it.
 */

import { useState } from "react";
import type { ReactNode } from "react";

import { useDir, useForeign } from "../lib/hooks";
import { isGiven, isRight } from "../lib/bank";
import type { Given, Question } from "../lib/bank";
import { GUIDE, REPO } from "../lib/brand";
import { LETTERS } from "../lib/format";
import { toggleSaved, useStore } from "../lib/store";
import { useWords } from "../lib/words";
import type { Key } from "../lib/words";
import { CheckIcon, CrossIcon, FlagIcon, SaveIcon } from "./Icons";
import { Rich } from "./Rich";

type Props = {
  question: Question;
  /** The order the options are shown in, as positions in question.options (see displayOrder). */
  order: number[];
  given: Given | null | undefined;
  /** Show which answer is right. */
  reveal?: boolean;
  /** Called with the answer; left out, the question can only be read. */
  onGive?: (given: Given | null) => void;
  /**
   * In a test every change is the answer as it stands, and can be changed again. In practice
   * (the default) an answer is final: one tap for a choice, a "Check" button for the other kinds.
   */
  live?: boolean;
  number?: number;
  label?: ReactNode;
  tools?: ReactNode;
  lang?: string;
  children?: ReactNode;
};

const HINT: Partial<Record<Question["kind"], Key>> = {
  multi: "question.hintMulti",
  tf: "question.hintTf",
  num: "question.hintNum",
  order: "question.hintOrder",
};

function Tick() {
  return (
    <svg className="option__mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path pathLength={1} d="m5.5 12.5 4.2 4.2L18.5 7.5" />
    </svg>
  );
}
function Cross() {
  return (
    <svg className="option__mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path pathLength={1} d="m7.5 7.5 9 9" />
      <path pathLength={1} d="m16.5 7.5-9 9" />
    </svg>
  );
}

export function QuestionBlock({ question, order, given, reveal = false, onGive, live = false, number, label, tools, lang, children }: Props) {
  const kind = question.kind;
  const { t, rich } = useWords();
  const chosenDir = useDir();
  // A question with no translation yet is shown in English, and says so.
  const foreign = useForeign(question);
  const dir = foreign ? foreign.dir : chosenDir;
  // In practice the kinds that take more than one tap are worked on here, then handed over with "Check".
  const [draft, setDraft] = useState<Given | null>(kind === "order" ? order : null);
  const drafted = !live && (kind === "multi" || kind === "num" || kind === "order");
  const value: Given | null | undefined = drafted && !reveal ? draft : given;
  const change = (next: Given | null) => (drafted ? setDraft(next) : onGive?.(next));
  const open = !!onGive && !reveal;

  let body: ReactNode = null;
  if (kind === "mcq" || kind === "tf" || kind === "multi") {
    const choices: { key: number | boolean; text: string }[] =
      kind === "tf" ? [{ key: true, text: t("question.true") }, { key: false, text: t("question.false") }] : order.map((option) => ({ key: option, text: question.options[option] }));
    const picked = (key: number | boolean) => (kind === "multi" ? Array.isArray(value) && value.includes(key as number) : value === key);
    const rightOne = (key: number | boolean) => (kind === "multi" ? (question.answer as number[]).includes(key as number) : key === question.answer);
    const pick = (key: number | boolean) => {
      if (kind !== "multi") return change(live && value === key ? null : key);
      const before = Array.isArray(value) ? value : [];
      change(before.includes(key as number) ? before.filter((item) => item !== key) : [...before, key as number].sort((a, b) => a - b));
    };
    body = (
      <ol className={`options${reveal ? " is-shown" : ""}${kind === "multi" ? " options--multi" : ""}`}>
        {choices.map((choice, place) => {
          const isChosen = picked(choice.key);
          const isRightOne = reveal && rightOne(choice.key);
          const isWrong = reveal && isChosen && !isRightOne;
          const name = `option${isChosen ? " is-chosen" : ""}${isRightOne ? " is-right" : ""}${isWrong ? " is-wrong" : ""}`;
          const inside = (
            <>
              <span className="option__box">
                <span className="option__letter">{kind === "tf" ? t(choice.key ? "question.trueLetter" : "question.falseLetter") : LETTERS[place]}</span>
                {isRightOne && <Tick />}
                {isWrong && <Cross />}
              </span>
              <span className="option__text">{kind === "tf" ? choice.text : <Rich text={choice.text} />}</span>
              {isRightOne && (
                <span className="option__verdict">
                  <CheckIcon />
                  {t(kind === "multi" ? (isChosen ? "question.right" : "question.missed") : isChosen ? "question.right" : "question.rightAnswer")}
                </span>
              )}
              {isWrong && (
                <span className="option__verdict">
                  <CrossIcon />
                  {t(kind === "multi" ? "question.notRight" : "question.yourAnswer")}
                </span>
              )}
            </>
          );
          return (
            <li key={String(choice.key)}>
              {open ? (
                <button type="button" className={name} aria-pressed={isChosen} onClick={() => pick(choice.key)}>
                  {inside}
                </button>
              ) : (
                <div className={name}>{inside}</div>
              )}
            </li>
          );
        })}
      </ol>
    );
  } else if (kind === "num") {
    const typed = typeof value === "string" ? value : "";
    const went = reveal ? (isRight(question, given) ? " is-right" : isGiven(question, given) ? " is-wrong" : "") : "";
    body = (
      <div className={`numbox${went}`}>
        <label className="numbox__field">
          <span className="visually-hidden">{t("question.yourAnswer")}</span>
          <input
            className="input"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder={t("question.yourAnswer")}
            value={typed}
            readOnly={!open}
            onChange={(event) => change(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && drafted && open && typed.trim() && onGive?.(typed)}
          />
          {question.unit && <span className="numbox__unit">{question.unit}</span>}
        </label>
        {reveal && (
          <p className="numbox__right">
            <CheckIcon />
            {rich("question.rightAnswerIs", { answer: String(question.answer), unit: question.unit ?? "" }, { b: (text) => <strong>{text}</strong> })}
          </p>
        )}
      </div>
    );
  } else if (kind === "order") {
    const places = Array.isArray(value) && value.length === question.options.length ? value : order;
    const move = (at: number, by: number) => {
      const next = [...places];
      [next[at], next[at + by]] = [next[at + by], next[at]];
      change(next);
    };
    body = (
      <>
        <ol className={`orderlist${reveal ? " is-shown" : ""}`}>
          {places.map((option, at) => {
            const inPlace = reveal && option === at;
            return (
              <li key={option} className={reveal ? (inPlace ? "orderitem is-right" : "orderitem is-wrong") : "orderitem"}>
                <span className="orderitem__place">{at + 1}</span>
                <span className="orderitem__text">
                  <Rich text={question.options[option]} />
                </span>
                {open && (
                  <span className="orderitem__moves">
                    <button type="button" className="iconbtn" aria-label={t("question.moveUp", { item: question.options[option] })} disabled={at === 0} onClick={() => move(at, -1)}>
                      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="m4.5 11 4.5-4.5 4.5 4.5" />
                      </svg>
                    </button>
                    <button type="button" className="iconbtn" aria-label={t("question.moveDown", { item: question.options[option] })} disabled={at === places.length - 1} onClick={() => move(at, 1)}>
                      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="m4.5 7 4.5 4.5L13.5 7" />
                      </svg>
                    </button>
                  </span>
                )}
                {reveal && <span className="option__verdict">{inPlace ? <CheckIcon /> : <CrossIcon />}</span>}
              </li>
            );
          })}
        </ol>
        {reveal && !isRight(question, given) && (
          <div className="orderright">
            <h3>{t("question.rightOrder")}</h3>
            <ol>
              {question.options.map((option, at) => (
                <li key={at}>
                  <Rich text={option} />
                </li>
              ))}
            </ol>
          </div>
        )}
      </>
    );
  }

  const ready = kind === "num" ? typeof draft === "string" && draft.trim() !== "" : kind === "multi" ? Array.isArray(draft) && draft.length > 0 : true;
  return (
    <article className="question" dir={dir} lang={question.lang}>
      <div className="question__head">
        <div className="question__label">
          {number !== undefined && (
            <h2 className="question__number" aria-label={t("question.number", { n: number })}>
              {number}
            </h2>
          )}
          {label && <small className="muted">{label}</small>}
          {foreign && <LanguageTag name={foreign.name} chosen={foreign.chosen} />}
        </div>
        {tools}
      </div>
      <div className="question__text">
        <Rich text={question.text} />
      </div>
      {HINT[kind] && !reveal && <p className="question__hint">{t(HINT[kind])}</p>}
      {body}
      {drafted && open && (
        <div className="question__check">
          <button type="button" className="btn" disabled={!ready} onClick={() => draft !== null && onGive?.(draft)}>
            {t("question.check")}
          </button>
        </div>
      )}
      {children}
      {reveal && <Source question={question} lang={lang} />}
    </article>
  );
}

/** Marks a question that is shown in English because it has no translation yet. */
export function LanguageTag({ name, chosen }: { name: string; chosen: string }) {
  const { t } = useWords();
  const why = t("question.notIn", { language: chosen });
  return (
    <span className="langtag" lang="en" title={why}>
      {name}
      <span className="visually-hidden">: {why}</span>
    </span>
  );
}

/** Why the right answer is right, shown under a question once it has been answered. */
export function Explanation({ text }: { text: string }) {
  const { t } = useWords();
  if (!text) return null;
  return (
    <div className="well">
      <h3>{t("question.explanation")}</h3>
      <div className="well__text">
        <Rich text={text} />
      </div>
    </div>
  );
}

/** Keeps a question for later, or lets it go. Kept in this browser. */
export function SaveButton({ uid }: { uid: string }) {
  const { t } = useWords();
  const on = useStore().saved.includes(uid);
  return (
    <button type="button" className="iconbtn" aria-pressed={on} aria-label={t(on ? "question.unsave" : "question.save")} onClick={() => toggleSaved(uid)}>
      <SaveIcon filled={on} />
    </button>
  );
}

/**
 * Where a question comes from, and what to do if it is wrong. The bank is open:
 * every question is a few lines in a file anyone can read, and a mistake is
 * reported on the project's issue list with the question already named.
 */
export function Source({ question }: { question: Question; lang?: string }) {
  const { t } = useWords();
  const foreign = useForeign(question);
  const file = `questions/${question.lang}/${question.subject}/${question.topic}/${question.file}.json`;
  const report = new URLSearchParams({ template: "wrong-question.yml", title: `Wrong question: ${question.uid}`, question: question.uid });
  return (
    <p className="source">
      <a className="source__link" href={`${REPO}/issues/new?${report}`} target="_blank" rel="noreferrer">
        <FlagIcon />
        {t("question.report")}
      </a>
      <a className="source__link" href={`${REPO}/blob/main/${file}`} target="_blank" rel="noreferrer">
        {t("question.file")}
      </a>
      <a className="source__link" href={`#/q/${question.uid.replace("#", "/")}`}>
        {t("question.link")}
      </a>
      {foreign && (
        <a className="source__link" href={`${GUIDE}#translate-a-file`} target="_blank" rel="noreferrer">
          {t("question.translate", { language: foreign.chosen })}
        </a>
      )}
    </p>
  );
}
