/**
 * Interview cards: a question, then a model answer to hold your own against.
 * Saying "I knew this" or "Need to work on it" decides which cards come first
 * the next time. Each card is dealt in from the side, and the model answer
 * unfolds under the question when asked for.
 */

import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { CountUp } from "../components/Motion";
import { LanguageTag, SaveButton, Source } from "../components/QuestionBlock";
import { ResultHero } from "../components/ResultHero";
import { Rich } from "../components/Rich";
import { FocusBar } from "../components/Shell";
import { Empty, ErrorNote, Skeleton } from "../components/States";
import { loadByUids, loadPool, nextSet } from "../lib/bank";
import type { Question } from "../lib/bank";
import { useBank, useDir, useForeign, useLang, useLoad, useTitle, useTopicName } from "../lib/hooks";
import { dueCards, getStore, rateCard } from "../lib/store";
import { useWords } from "../lib/words";

const DECK_SIZE = 10;

export function Cards() {
  const { subject = "" } = useParams();
  const [search] = useSearchParams();
  const topic = search.get("topic") ?? undefined;
  const due = search.get("due") === "1"; // only the cards whose day to come back has arrived
  const [round, setRound] = useState(0);
  const bank = useBank();
  const lang = useLang();
  const { t } = useWords();
  const index = bank.data;
  const loaded = useLoad(async () => {
    if (!index) return undefined;
    const waiting = dueCards(getStore().cards, subject);
    if (due) return loadByUids(index, lang, waiting.slice(0, DECK_SIZE));
    // A mixed deck starts with the cards that are due, then goes on to new ones.
    const first = topic ? [] : await loadByUids(index, lang, waiting.slice(0, DECK_SIZE / 2));
    const fresh = nextSet(await loadPool(index, lang, { subject, topic }, "qa"), getStore().last, DECK_SIZE, lang);
    return [...first, ...fresh.filter((card) => !first.includes(card))].slice(0, DECK_SIZE);
  }, [index, lang, subject, topic, due, round]);
  const found = index?.subjects.find((item) => item.slug === subject);
  const title = due ? t("cards.due") : found?.topics.find((item) => item.slug === topic)?.name ?? (found ? t("cards.ofSubject", { subject: found.name }) : t("subject.cards"));
  const backLabel = found ? t("practice.backTo", { name: found.name }) : t("practice.backToSubject");
  const back = `/subject/${subject}`;
  useTitle(title);

  let body;
  if (bank.error || loaded.error) body = <ErrorNote message={bank.error ?? loaded.error ?? ""} onRetry={bank.error ? bank.reload : loaded.reload} />;
  else if (!loaded.data || loaded.loading) body = <Skeleton shape="question" />;
  else if (!loaded.data.length) {
    body = (
      <Empty title={t(due ? "cards.noDue" : "cards.none")} action={<Link className="btn" to={back}>{backLabel}</Link>}>
        {t(due ? "cards.noDueText" : "cards.noneText")}
      </Empty>
    );
  } else {
    return <Deck key={round} subject={subject} lang={lang} cards={loaded.data} title={title} back={back} backLabel={backLabel} onAgain={() => setRound((n) => n + 1)} />;
  }
  return (
    <div className="sitting" data-exam={subject}>
      <FocusBar back={back} title={title} />
      <main className="container container--read sitting__body">{body}</main>
    </div>
  );
}

type DeckProps = { subject: string; lang: string; cards: Question[]; title: string; back: string; backLabel: string; onAgain: () => void };

function Deck({ subject, lang, cards, title, back, backLabel, onAgain }: DeckProps) {
  const chosenDir = useDir();
  const { t } = useWords();
  const topicName = useTopicName();
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [known, setKnown] = useState(0);
  const card = cards[index];
  const foreign = useForeign(card);
  const dir = foreign ? foreign.dir : chosenDir;

  const rate = (knew: boolean) => {
    rateCard(card.uid, knew);
    if (knew) setKnown((n) => n + 1);
    setOpen(false);
    setIndex((n) => n + 1);
    window.scrollTo(0, 0);
  };

  if (!card) {
    return (
      <div className="sitting" data-exam={subject}>
        <FocusBar back={back} title={title} part={1} whole={1} />
        <main className="container container--read sitting__body page-enter">
          <h2 className="visually-hidden">{t("practice.result")}</h2>
          <ResultHero
            share={cards.length ? known / cards.length : 0}
            figure={<CountUp value={known} />}
            of={t("practice.outOf", { n: cards.length })}
            praise={t(known === cards.length ? "cards.allKnown" : "cards.done")}
            detail={t("cards.detail")}
            tally={[
              { label: t("cards.knew"), value: known, tone: "right" },
              { label: t("cards.toWork"), value: cards.length - known, tone: "wrong" },
            ]}
            win={known > cards.length / 2}
          />
          <div className="dialog__actions sitting__actions">
            <button type="button" className="btn" onClick={onAgain}>
              {t("cards.more")}
            </button>
            <Link className="btn btn--quiet" to={back}>
              {backLabel}
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const more = cards.length - index - 1;
  return (
    <div className="sitting" data-exam={subject}>
      <FocusBar back={back} title={title} part={index} whole={cards.length}>
        <span className="focusbar__count">{t("practice.place", { n: index + 1, all: cards.length })}</span>
      </FocusBar>
      <main className="container container--read sitting__body">
        {/* Keyed on the card, so each new one is dealt in. The edges behind it are the cards still to come. */}
        <article key={card.uid} dir={dir} lang={card.lang} className={more > 0 ? "card__face card__face--more" : "card__face"}>
          <div className="question__head">
            <div className="question__label">
              <small className="card__topic">{topicName(card)}</small>
              {foreign && <LanguageTag name={foreign.name} chosen={foreign.chosen} />}
            </div>
            <SaveButton uid={card.uid} />
          </div>
          <div className="card__question" role="heading" aria-level={2}>
            <Rich text={card.text} />
          </div>
          {open ? (
            <>
              <div className="well card__answer">
                <h3>{t("question.modelAnswer")}</h3>
                <div className="well__text">
                  <Rich text={card.explanation} />
                </div>
              </div>
              <Source question={card} lang={lang} />
            </>
          ) : (
            <p className="card__hint">{t("cards.hint")}</p>
          )}
        </article>
      </main>
      <footer className="actionbar">
        <div className="container container--read actionbar__row">
          {open ? (
            <>
              <button type="button" className="btn btn--quiet" onClick={() => rate(false)}>
                {t("cards.needWork")}
              </button>
              <button type="button" className="btn" onClick={() => rate(true)}>
                {t("cards.knewThis")}
              </button>
            </>
          ) : (
            <button type="button" className="btn" onClick={() => setOpen(true)}>
              {t("question.showAnswer")}
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
