/**
 * The frame around the browsing screens: the name at the top and the four
 * places to go. On a phone those sit in a bar at the bottom, under the thumb;
 * on a wide screen they move up beside the name. Practice and tests leave the
 * frame, so nothing competes with the question.
 */

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode, RefObject } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

import { REPO, SITE_NAME } from "../lib/brand";
import { useBank, useLang } from "../lib/hooks";
import { setLang, setTheme, useStore } from "../lib/store";
import { useWords } from "../lib/words";
import type { Key } from "../lib/words";
import { ChartIcon, CrossIcon, HomeIcon, MoonIcon, PlusIcon, SaveIcon, SearchIcon, SunIcon } from "./Icons";
import { Mark } from "./Motion";
import { Bar, ErrorNote } from "./States";

const PLACES: { to: string; label: Key; icon: ReactNode }[] = [
  { to: "/", label: "shell.home", icon: <HomeIcon /> },
  { to: "/progress", label: "shell.progress", icon: <ChartIcon /> },
  { to: "/saved", label: "shell.saved", icon: <SaveIcon /> },
  { to: "/contribute", label: "shell.contribute", icon: <PlusIcon /> },
];

/** Which of the four places an address belongs to. */
function placeOf(pathname: string): number {
  const first = pathname.split("/")[1] ?? "";
  return first === "progress" ? 1 : first === "saved" ? 2 : first === "contribute" || first === "write" ? 3 : 0;
}

/** True once the page has moved off its top, so the bar can draw its rule. */
function useScrolled(): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const check = () => setScrolled(window.scrollY > 4);
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);
  return scrolled;
}

/**
 * Keeps every row of tabs inside the page told where its current tab sits
 * (--tab-x and --tab-w), so its marker can slide there. Tabs come late, after
 * a screen has loaded, so the page is watched for them.
 */
function useTabMarkers(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const main = root.current;
    if (!main) return;
    let timer = 0;
    const measure = () => {
      timer = 0;
      main.querySelectorAll<HTMLElement>(".tabs").forEach((tabs) => {
        const current = tabs.querySelector<HTMLElement>('a[aria-current="page"]');
        if (current) {
          tabs.style.setProperty("--tab-x", `${current.offsetLeft}px`);
          tabs.style.setProperty("--tab-w", `${current.offsetWidth}px`);
        } else {
          tabs.style.removeProperty("--tab-x");
          tabs.style.removeProperty("--tab-w");
        }
      });
    };
    // A timer rather than an animation frame: a hidden window draws no frames.
    const soon = () => {
      if (!timer) timer = window.setTimeout(measure, 0);
    };
    const watcher = new MutationObserver(soon);
    watcher.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-current"] });
    window.addEventListener("resize", soon);
    let live = true;
    void document.fonts?.ready.then(() => {
      if (live) soon();
    });
    soon();
    return () => {
      live = false;
      watcher.disconnect();
      window.removeEventListener("resize", soon);
      if (timer) window.clearTimeout(timer);
    };
  }, [root]);
}

function Places({ where, at }: { where: "top" | "bottom"; at: number }) {
  const { t } = useWords();
  return (
    <nav className={`places places--${where}`} aria-label={t("shell.nav")} style={{ "--at": at } as CSSProperties}>
      {PLACES.map((place) => (
        <NavLink key={place.to} to={place.to} end={place.to === "/"} className="places__link">
          {where === "bottom" ? place.icon : null}
          <span>{t(place.label)}</span>
        </NavLink>
      ))}
    </nav>
  );
}

/** The language the questions are shown in. Hidden while the bank has only one. */
function LanguagePicker() {
  const bank = useBank();
  const lang = useLang();
  const { t } = useWords();
  const languages = bank.data?.languages ?? [];
  if (languages.length < 2) return null;
  return (
    <label className="langpick">
      <span className="visually-hidden">{t("shell.language")}</span>
      {/* On a narrow phone the box has no room for a language's name, so it shows the code. */}
      <span className="langpick__code" aria-hidden="true">
        {lang}
      </span>
      <select className="input" value={lang} onChange={(event) => setLang(event.target.value)}>
        {languages.map((language) => (
          <option key={language.code} value={language.code}>
            {language.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Light or dark. Until someone chooses, the site follows the device. */
function ThemeButton() {
  const { theme } = useStore();
  const { t } = useWords();
  const dark = theme === "dark" || (theme === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  return (
    <button type="button" className="iconbtn" aria-label={t(dark ? "shell.toLight" : "shell.toDark")} onClick={() => setTheme(dark ? "light" : "dark")}>
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

export function Shell() {
  const bank = useBank();
  const { pathname } = useLocation();
  const scrolled = useScrolled();
  const main = useRef<HTMLElement>(null);
  const { t, rich } = useWords();
  useTabMarkers(main);
  const at = placeOf(pathname);
  return (
    <div className="shell">
      <a className="skip" href="#main">
        {t("shell.skip")}
      </a>
      <header className="top" data-scrolled={scrolled ? "" : undefined}>
        <div className="container top__row">
          <Link className="wordmark" to="/" aria-label={t("shell.wordmark", { site: SITE_NAME })}>
            <Mark />
            <span className="grad">{SITE_NAME}</span>
          </Link>
          <div className="top__side">
            <LanguagePicker />
            <Places where="top" at={at} />
            <Link className="iconbtn" to="/search" aria-label={t("shell.search")}>
              <SearchIcon />
            </Link>
            <ThemeButton />
          </div>
        </div>
      </header>
      <main ref={main} id="main" className="container page">
        {/* A new address remounts this block, so each screen rises into place. */}
        <div key={pathname} className="page-enter">
          {bank.error && !bank.data ? <ErrorNote message={bank.error} onRetry={bank.reload} /> : <Outlet />}
        </div>
        <footer className="foot">
          <p>
            {rich("shell.foot", undefined, {
              a: (text) => (
                <a href={REPO} target="_blank" rel="noreferrer">
                  {text}
                </a>
              ),
            })}
          </p>
        </footer>
      </main>
      <Places where="bottom" at={at} />
    </div>
  );
}

export type Pip = "right" | "wrong" | "skipped" | "now" | "todo";

/**
 * The frame of a focused screen (practice, a test, cards): a way out, the title, and room
 * for a count or a clock. The rule under it fills with ink as the work gets done.
 */
export function FocusBar({
  back,
  title,
  part = 1,
  whole = 1,
  pips,
  children,
}: {
  back: string;
  title: string;
  part?: number;
  whole?: number;
  /** One mark a question, in place of the bar, for a short set where each answer can be shown. */
  pips?: Pip[];
  children?: ReactNode;
}) {
  const { t } = useWords();
  return (
    <header className="focusbar">
      <div className="container container--read focusbar__row">
        <Link className="iconbtn" to={back} aria-label={t("shell.leave")}>
          <CrossIcon />
        </Link>
        <h1 className="focusbar__title">{title}</h1>
        <div className="focusbar__side">{children}</div>
      </div>
      {pips ? (
        <ol className="pips container container--read" aria-hidden="true">
          {pips.map((state, index) => (
            <li key={index} className={`pip is-${state}`} />
          ))}
        </ol>
      ) : (
        <Bar part={part} whole={whole} />
      )}
    </header>
  );
}
