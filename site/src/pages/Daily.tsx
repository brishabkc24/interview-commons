/**
 * Today's challenge: ten questions chosen by the date, the same for everyone
 * that day, drawn from across the bank. The first score of the day is kept.
 */

import { useCallback } from "react";

import { FocusBar } from "../components/Shell";
import { Empty, ErrorNote, Skeleton } from "../components/States";
import { dailySet } from "../lib/bank";
import { dayKey } from "../lib/format";
import { useBank, useLang, useLoad, useTitle } from "../lib/hooks";
import { recordDaily } from "../lib/store";
import { useWords } from "../lib/words";
import { PracticeSet } from "./Practice";

export function Daily() {
  const bank = useBank();
  const lang = useLang();
  const { t } = useWords();
  const title = t("home.today");
  const day = dayKey();
  const index = bank.data;
  const loaded = useLoad(async () => (index ? dailySet(index, lang, day) : undefined), [index, lang, day]);
  const done = useCallback((right: number, outOf: number) => recordDaily(day, right, outOf), [day]);
  useTitle(title);

  if (loaded.data?.length) {
    return <PracticeSet subject="" lang={lang} questions={loaded.data} title={title} back="/" backLabel={t("practice.backHome")} onDone={done} />;
  }
  return (
    <div className="sitting">
      <FocusBar back="/" title={title} part={0} />
      <main className="container container--read sitting__body">
        {bank.error || loaded.error ? (
          <ErrorNote message={bank.error ?? loaded.error ?? ""} onRetry={bank.error ? bank.reload : loaded.reload} />
        ) : loaded.data ? (
          <Empty title={t("practice.noDaily")}>{t("practice.noDailyText")}</Empty>
        ) : (
          <Skeleton shape="question" />
        )}
      </main>
    </div>
  );
}
