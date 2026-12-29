/**
 * How to help: add ten questions, translate a file, or report a mistake. The
 * topics with the fewest questions are listed, since those are where ten more
 * count the most.
 */

import { Link } from "react-router-dom";

import { GoIcon } from "../components/Motion";
import { Load } from "../components/States";
import { GUIDE, REPO } from "../lib/brand";
import { useBank, useTitle } from "../lib/hooks";


export function Contribute() {
  const bank = useBank();
  useTitle("Contribute");
  return (
    <>
      <header className="head">
        <h1>Help build the bank</h1>
        <p className="lead">Interview Commons is open to anyone who wants to add to it. One small file is a complete contribution.</p>
      </header>

      <section className="opens">
        <h2>Three ways to help</h2>
        <ol className="ways">
          <li>
            <h3>Add ten questions</h3>
            <p>Pick a topic you know and write ten questions of your own with their answers and working. The form on this site builds the file and checks it as you type, with no setup.</p>
          </li>
          <li>
            <h3>Translate a file</h3>
            <p>Copy one file of ten questions into your language's folder and translate the wording. The numbers and the right answers stay as they are.</p>
          </li>
          <li>
            <h3>Report a mistake</h3>
            <p>Every answered question has a "Report a mistake" link under it. It opens a form with the question already named.</p>
          </li>
        </ol>
        <div className="head__actions">
          <Link className="btn" to="/write">
            Write questions here
            <GoIcon />
          </Link>
          <a className="linkbtn" href={GUIDE} target="_blank" rel="noreferrer">
            Read the guide
          </a>
          <a className="linkbtn" href={`${REPO}/labels/good%20first%20issue`} target="_blank" rel="noreferrer">
            Open tasks for newcomers
          </a>
        </div>
      </section>

      <section className="opens">
        <h2>How answers are checked</h2>
        <p>
          Every file passes automatic checks before it is accepted: the format, repeats across the bank, every formula, and a recount of every counting figure. Each
          multiple-choice batch is then answered a second time without sight of the marked answers, and every difference is settled before it goes in.
        </p>
      </section>

      <Load from={bank} rows={4}>
        {({ subjects, contributors }) => {
          const thin = subjects
            .flatMap((subject) => subject.topics.map((topic) => ({ subject, topic, count: topic.mcq.en ?? 0 })))
            .sort((a, b) => a.count - b.count)
            .slice(0, 12);
          return (
            <>
            <section className="opens">
              <h2>Contributors</h2>
              {contributors.length ? (
                <>
                  <p>Everyone whose questions or translations are in the bank.</p>
                  <ul className="wall">
                    {contributors.map((person) => (
                      <li key={person.name}>
                        <a href={`https://github.com/${person.name}`} target="_blank" rel="noreferrer">
                          <img src={`https://github.com/${person.name}.png?size=64`} alt="" width="32" height="32" loading="lazy" />
                          {person.name}
                          <small>{person.files === 1 ? "1 file" : `${person.files} files`}</small>
                        </a>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p>Nobody yet: the first file merged puts its author's name here.</p>
              )}
            </section>
            <section className="opens">
              <h2>Where ten more count the most</h2>
              <p>The topics with the fewest multiple-choice questions today.</p>
              <ul className="rows">
                {thin.map(({ subject, topic, count }) => (
                  <li key={`${subject.slug}/${topic.slug}`} data-exam={subject.slug}>
                    <a className="row" href={`${REPO}/tree/main/questions/en/${subject.slug}/${topic.slug}`} target="_blank" rel="noreferrer">
                      <span className="row__title row__title--small">{topic.name}</span>
                      <span className="row__text">{subject.name}</span>
                      <span className="row__side">
                        <span className="score-pill">{count ? `${count} so far` : "none yet"}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
            </>
          );
        }}
      </Load>
    </>
  );
}
