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
import { useBank, useDir, useForeign, useLang, useLoad, useTitle } from "../lib/hooks";
import { dueCards, getStore, rateCard } from "../lib/store";

const DECK_SIZE = 10;

export function Cards() {
  const { subject = "" } = useParams();
  const [search] = useSearchParams();
  const topic = search.get("topic") ?? undefined;
  const due = search.get("due") === "1"; // only the cards whose day to come back has arrived
  const [round, setRound] = useState(0);
  const bank = useBank();
  const lang = useLang();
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
  const title = due ? "Cards due for review" : found?.topics.find((item) => item.slug === topic)?.name ?? (found ? `${found.name} cards` : "Interview cards");
  const back = `/subject/${subject}`;
  useTitle(title);

  let body;
  if (bank.error || loaded.error) body = <ErrorNote message={bank.error ?? loaded.error ?? ""} onRetry={bank.error ? bank.reload : loaded.reload} />;
  else if (!loaded.data || loaded.loading) body = <Skeleton shape="question" />;
  else if (!loaded.data.length) {
    body = (
      <Empty title={due ? "No cards are due." : "No cards here yet."} action={<Link className="btn" to={back}>Back to {found?.name ?? "the subject"}</Link>}>
        {due ? "A card you rate comes back on a later day: sooner if it needed work, later each time you knew it." : "This topic has no cards in this language yet."}
      </Empty>
    );
  } else {
    return <Deck key={round} subject={subject} lang={lang} cards={loaded.data} title={title} back={back} backName={found?.name ?? "the subject"} onAgain={() => setRound((n) => n + 1)} />;
  }
  return (
    <div className="sitting" data-exam={subject}>
      <FocusBar back={back} title={title} />
      <main className="container container--read sitting__body">{body}</main>
    </div>
  );
}

type DeckProps = { subject: string; lang: string; cards: Question[]; title: string; back: string; backName: string; onAgain: () => void };

function Deck({ subject, lang, cards, title, back, backName, onAgain }: DeckProps) {
  const chosenDir = useDir();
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
          <h2 className="visually-hidden">Your result</h2>
          <ResultHero
            share={cards.length ? known / cards.length : 0}
            figure={<CountUp value={known} />}
            of={`of ${cards.length}`}
            praise={known === cards.length ? "Every card known" : "Deck done"}
            detail="Cards that needed work come back tomorrow; the ones you knew come back after a longer gap each time."
            tally={[
              { label: "I knew", value: known, tone: "right" },
              { label: "To work on", value: cards.length - known, tone: "wrong" },
            ]}
            win={known > cards.length / 2}
          />
          <div className="dialog__actions sitting__actions">
            <button type="button" className="btn" onClick={onAgain}>
              Ten more cards
            </button>
            <Link className="btn btn--quiet" to={back}>
              Back to {backName}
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
        <span className="focusbar__count">
          {index + 1} of {cards.length}
        </span>
      </FocusBar>
      <main className="container container--read sitting__body">
        {/* Keyed on the card, so each new one is dealt in. The edges behind it are the cards still to come. */}
        <article key={card.uid} dir={dir} lang={card.lang} className={more > 0 ? "card__face card__face--more" : "card__face"}>
          <div className="question__head">
            <div className="question__label">
              <small className="card__topic">{card.topicName}</small>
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
                <h3>A model answer</h3>
                <div className="well__text">
                  <Rich text={card.explanation} />
                </div>
              </div>
              <Source question={card} lang={lang} />
            </>
          ) : (
            <p className="card__hint">Answer it in your own words first, then show the model answer.</p>
          )}
        </article>
      </main>
      <footer className="actionbar">
        <div className="container container--read actionbar__row">
          {open ? (
            <>
              <button type="button" className="btn btn--quiet" onClick={() => rate(false)}>
                Need to work on it
              </button>
              <button type="button" className="btn" onClick={() => rate(true)}>
                I knew this
              </button>
            </>
          ) : (
            <button type="button" className="btn" onClick={() => setOpen(true)}>
              Show the answer
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
