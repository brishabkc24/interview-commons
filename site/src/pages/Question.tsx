/** One question on a page of its own, at an address that can be shared: answer it, then see the working. */

import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { GoIcon } from "../components/Motion";
import { Explanation, QuestionBlock, SaveButton, Source } from "../components/QuestionBlock";
import { Rich } from "../components/Rich";
import { Empty, ErrorNote, Skeleton } from "../components/States";
import { isRight, loadTopic } from "../lib/bank";
import type { Given } from "../lib/bank";
import { useBank, useDir, useLang, useLoad, useTitle, useTopicName } from "../lib/hooks";
import { displayOrder, randomSeed } from "../lib/shuffle";
import { rateCard, record } from "../lib/store";
import { useWords } from "../lib/words";

/** A new address is a new question: nothing answered, nothing showing. */
export function QuestionPage() {
  const { subject = "", topic = "", file = "", id = "" } = useParams();
  return <OneQuestion key={`${subject}/${topic}/${file}/${id}`} subject={subject} topic={topic} file={file} id={id} />;
}

function OneQuestion({ subject, topic, file, id }: { subject: string; topic: string; file: string; id: string }) {
  const bank = useBank();
  const lang = useLang();
  const dir = useDir();
  const { t } = useWords();
  const topicName = useTopicName();
  const index = bank.data;
  const loaded = useLoad(async () => (index ? loadTopic(index, lang, subject, topic) : undefined), [index, lang, subject, topic]);
  const question = loaded.data?.find((item) => item.file === file && String(item.id) === id);
  const [given, setGiven] = useState<Given | null>(null);
  const [open, setOpen] = useState(false);
  const [seed] = useState(randomSeed);
  useTitle(question ? topicName(question) : t("question.title"));

  if (bank.error || loaded.error) return <ErrorNote message={bank.error ?? loaded.error ?? ""} onRetry={bank.error ? bank.reload : loaded.reload} />;
  if (!loaded.data) return <Skeleton shape="question" />;
  if (!question) return <Empty title={t("question.gone")} action={<Link className="btn" to="/">{t("shell.goHome")}</Link>}>{t("question.goneText")}</Empty>;

  const more = (
    <div className="head__actions onequestion__more">
      <Link className="btn btn--quiet" to={question.kind === "qa" ? `/cards/${subject}?topic=${topic}` : `/practice/${subject}?topic=${topic}`}>
        {t("question.more", { topic: topicName(question) })}
        <GoIcon />
      </Link>
    </div>
  );

  if (question.kind === "qa") {
    return (
      <div data-exam={subject} className="onequestion">
        <article dir={dir} className="card__face">
          <div className="question__head">
            <small className="card__topic">{topicName(question)}</small>
            <SaveButton uid={question.uid} />
          </div>
          <div className="card__question" role="heading" aria-level={1}>
            <Rich text={question.text} />
          </div>
          {open ? (
            <>
              <div className="well card__answer">
                <h3>{t("question.modelAnswer")}</h3>
                <div className="well__text">
                  <Rich text={question.explanation} />
                </div>
              </div>
              <Source question={question} lang={lang} />
            </>
          ) : (
            <div className="question__check">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setOpen(true);
                  rateCard(question.uid, false);
                }}
              >
                {t("question.showAnswer")}
              </button>
            </div>
          )}
        </article>
        {more}
      </div>
    );
  }
  const answered = given !== null;
  return (
    <div data-exam={subject} className="onequestion">
      <QuestionBlock
        question={question}
        order={displayOrder(question.kind, question.options.length, seed)}
        given={given}
        reveal={answered}
        onGive={(next) => {
          if (next === null || answered) return;
          setGiven(next);
          record(question.uid, isRight(question, next));
        }}
        label={topicName(question)}
        tools={<SaveButton uid={question.uid} />}
        lang={lang}
      >
        {answered && <Explanation text={question.explanation} />}
      </QuestionBlock>
      {more}
    </div>
  );
}
