/**
 * Question text with code, tables, formulas and drawings. A block between
 * ``` lines is code; a few words between single backticks are code too; lines
 * that start with | make a table; anything between two dollar signs is LaTeX
 * and is drawn by KaTeX; a `[[fig W H: ...]]` block is a line drawing
 * (questions/FORMAT.md says how each is written); the rest is plain text.
 * KaTeX is a large library, so it is fetched only when a formula first appears,
 * and until it arrives the formula shows as its source.
 */

import { Fragment, useEffect, useSyncExternalStore } from "react";
import type { ReactNode } from "react";

import { useWords } from "../lib/words";

type Katex = { renderToString: (tex: string, options: { throwOnError: boolean }) => string };

let katex: Katex | null = null;
let fetching: Promise<void> | null = null;
const waiting = new Set<() => void>();

export function loadKatex(): Promise<void> {
  fetching ??= Promise.all([import("katex"), import("katex/dist/katex.min.css")]).then(
    ([module]) => {
      katex = module.default;
      waiting.forEach((tell) => tell());
    },
    () => {
      fetching = null; // offline: try again at the next formula
    },
  );
  return fetching;
}

function subscribe(tell: () => void): () => void {
  waiting.add(tell);
  return () => waiting.delete(tell);
}

const FIGURE = /\[\[fig\s+([^\]:]*):([^\]]*)\]\]/;
const FENCE = /```([a-z0-9+#-]*)\n([\s\S]*?)\n```/;
const INLINE = /(`[^`\n]+`)/;

/** The text as one plain line, for lists where code, tables and drawings would not fit. */
export function withoutFigures(text: string): string {
  return text
    .replace(new RegExp(FENCE, "g"), " (code) ")
    .replace(new RegExp(FIGURE, "g"), " (figure) ")
    .replace(/^\|.*$/gm, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** One drawing: straight lines, shapes, circles, dots and short labels on a small board. */
function Figure({ size, body }: { size: string; body: string }) {
  const { t } = useWords();
  const [width, height] = size.trim().split(/\s+/).map(Number);
  if (!(width > 0 && height > 0)) return null;
  const marks: ReactNode[] = [];
  body.split(";").forEach((stroke, index) => {
    const [kind, ...words] = stroke.trim().split(/\s+/);
    const n = words.map(Number);
    if (kind === "L" && n.length === 4) {
      marks.push(<line key={index} x1={n[0]} y1={n[1]} x2={n[2]} y2={n[3]} />);
    } else if (kind === "P" && n.length >= 6) {
      const points = n.reduce<string[]>((all, value, at) => (at % 2 ? [...all.slice(0, -1), `${all[all.length - 1]},${value}`] : [...all, String(value)]), []);
      marks.push(<polygon key={index} points={points.join(" ")} />);
    } else if (kind === "R" && n.length === 4) {
      marks.push(<rect key={index} x={n[0]} y={n[1]} width={n[2]} height={n[3]} />);
    } else if (kind === "C" && n.length === 3) {
      marks.push(<circle key={index} cx={n[0]} cy={n[1]} r={n[2]} />);
    } else if (kind === "D" && n.length === 2) {
      marks.push(<circle key={index} className="figure__dot" cx={n[0]} cy={n[1]} r={Math.max(width, height) / 70} />);
    } else if (kind === "T" && words.length >= 3) {
      marks.push(
        <text key={index} x={n[0]} y={n[1]} fontSize={Math.max(width, height) / 14}>
          {words.slice(2).join(" ")}
        </text>,
      );
    }
  });
  const pad = Math.max(width, height) / 25;
  return (
    <svg
      className="figure"
      viewBox={`${-pad} ${-pad} ${width + 2 * pad} ${height + 2 * pad}`}
      style={{ aspectRatio: `${width + 2 * pad} / ${height + 2 * pad}` }}
      role="img"
      aria-label={t("question.figure")}
    >
      {marks}
    </svg>
  );
}

function Formulas({ text, ready }: { text: string; ready: Katex | null }) {
  if (!text.includes("$")) return <>{text}</>;
  return (
    <>
      {text.split("$").map((part, index) =>
        index % 2 === 0 ? (
          part
        ) : ready ? (
          <span key={index} dir="ltr" dangerouslySetInnerHTML={{ __html: ready.renderToString(part, { throwOnError: false }) }} />
        ) : (
          <span key={index} className="formula-source" dir="ltr">
            {part}
          </span>
        ),
      )}
    </>
  );
}

/** A run of words: inline code, formulas and drawings, with line breaks kept. */
function Prose({ text, ready }: { text: string; ready: Katex | null }) {
  return (
    <>
      {text.split(INLINE).map((piece, index) => {
        if (index % 2) return <code key={index} dir="ltr">{piece.slice(1, -1)}</code>;
        // Splitting on a pattern with two groups gives: words, size, strokes, words, size, strokes, words...
        const parts = piece.split(FIGURE);
        return (
          <Fragment key={index}>
            {parts.map((part, at) =>
              at % 3 === 0 ? (
                part.split("\n").map((line, row) => (
                  <Fragment key={`${at}-${row}`}>
                    {row > 0 && <br />}
                    <Formulas text={line} ready={ready} />
                  </Fragment>
                ))
              ) : at % 3 === 1 ? (
                <Figure key={at} size={part} body={parts[at + 1] ?? ""} />
              ) : null,
            )}
          </Fragment>
        );
      })}
    </>
  );
}

const cellsOf = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());

function Table({ lines, ready }: { lines: string[]; ready: Katex | null }) {
  const rows = lines.map(cellsOf);
  const ruled = rows.length > 1 && rows[1].every((cell) => /^:?-{2,}:?$/.test(cell));
  const head = ruled ? rows[0] : null;
  const body = ruled ? rows.slice(2) : rows;
  return (
    <span className="tablebox">
      <table className="datatable">
        {head && (
          <thead>
            <tr>
              {head.map((cell, at) => (
                <th key={at} scope="col">
                  <Prose text={cell} ready={ready} />
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {body.map((row, at) => (
            <tr key={at}>
              {row.map((cell, place) => (
                <td key={place}>
                  <Prose text={cell} ready={ready} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </span>
  );
}

/** Words between blocks: runs of lines that start with | become tables, the rest is prose. */
function Words({ text, ready }: { text: string; ready: Katex | null }) {
  if (!/^\s*\|/m.test(text)) return <Prose text={text.replace(/^\n+|\n+$/g, "")} ready={ready} />;
  const out: ReactNode[] = [];
  let prose: string[] = [];
  let table: string[] = [];
  const flush = () => {
    if (table.length) out.push(<Table key={out.length} lines={table} ready={ready} />);
    else if (prose.join("").trim()) out.push(<Prose key={out.length} text={prose.join("\n").replace(/^\n+|\n+$/g, "")} ready={ready} />);
    prose = [];
    table = [];
  };
  for (const line of text.split("\n")) {
    const isRow = /^\s*\|.*\|\s*$/.test(line);
    if (isRow !== table.length > 0) flush();
    (isRow ? table : prose).push(line);
  }
  flush();
  return <>{out}</>;
}

export function Rich({ text }: { text: string }) {
  const hasFormula = text.includes("$");
  const ready = useSyncExternalStore(subscribe, () => katex);
  useEffect(() => {
    if (hasFormula) void loadKatex();
  }, [hasFormula]);

  if (!text.includes("```")) return <Words text={text} ready={ready} />;
  // Splitting on the code-block pattern gives: words, language, code, words, language, code, words...
  const pieces = text.split(FENCE);
  return (
    <>
      {pieces.map((piece, index) =>
        index % 3 === 0 ? (
          <Words key={index} text={piece} ready={ready} />
        ) : index % 3 === 2 ? (
          <span key={index} className="codebox" dir="ltr">
            {pieces[index - 1] && <span className="codebox__lang">{pieces[index - 1]}</span>}
            <code className="codebox__code">{piece}</code>
          </span>
        ) : null,
      )}
    </>
  );
}
