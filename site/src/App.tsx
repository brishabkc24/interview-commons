import { useEffect } from "react";
import { HashRouter, Link, Route, Routes, useLocation } from "react-router-dom";

import { Backdrop } from "./components/Backdrop";
import { Shell } from "./components/Shell";
import { Empty } from "./components/States";
import { BankProvider } from "./lib/hooks";
import { useWords } from "./lib/words";
import { Build } from "./pages/Build";
import { Cards } from "./pages/Cards";
import { Contribute } from "./pages/Contribute";
import { Daily } from "./pages/Daily";
import { Home } from "./pages/Home";
import { Practice } from "./pages/Practice";
import { Progress } from "./pages/Progress";
import { QuestionPage } from "./pages/Question";
import { Saved } from "./pages/Saved";
import { Search } from "./pages/Search";
import { SubjectPage } from "./pages/Subject";
import { AttemptPage, ResultPage, TestIntro } from "./pages/Test";
import { Write } from "./pages/Write";

/** A new screen starts at its top, as a new page would. */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function NotFound() {
  const { t } = useWords();
  return (
    <Empty title={t("shell.nothingHere")} action={<Link className="btn" to="/">{t("shell.goHome")}</Link>}>
      {t("shell.nothingHereText")}
    </Empty>
  );
}

// Addresses sit after a # so the site works as plain files on any static host, with no rewrite rules.
export function App() {
  return (
    <HashRouter>
      <ScrollToTop />
      <Backdrop />
      <BankProvider>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Home />} />
            <Route path="subject/:subject" element={<SubjectPage />} />
            <Route path="test/:slug" element={<TestIntro />} />
            <Route path="result/:id" element={<ResultPage />} />
            <Route path="progress" element={<Progress />} />
            <Route path="saved" element={<Saved />} />
            <Route path="contribute" element={<Contribute />} />
            <Route path="build" element={<Build />} />
            <Route path="write" element={<Write />} />
            <Route path="search" element={<Search />} />
            <Route path="q/:subject/:topic/:file/:id" element={<QuestionPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          {/* Focused screens: no frame, so nothing competes with the question. */}
          <Route path="practice/:subject" element={<Practice />} />
          <Route path="cards/:subject" element={<Cards />} />
          <Route path="attempt" element={<AttemptPage />} />
          <Route path="daily" element={<Daily />} />
        </Routes>
      </BankProvider>
    </HashRouter>
  );
}
