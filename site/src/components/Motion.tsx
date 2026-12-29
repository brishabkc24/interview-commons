/**
 * The moving parts: the colour drifting behind every screen, the opening
 * picture, each subject's own moving sign, numbers that count up, rings that fill
 * and confetti for a good answer. Everything here stands still for someone who
 * has asked their device for less motion.
 */

import { Fragment, useEffect, useId, useRef, useState } from "react";

import type { CSSProperties, ReactNode } from "react";

import { useWords } from "../lib/words";

export function lessMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Lets things marked `data-glow` inside an element know where the pointer is:
 * `--mx`/`--my` in pixels from the thing's corner (a light that follows the
 * pointer) and `--px`/`--py` from -1 to 1 (for a picture that leans a little).
 * Only where there is a real pointer, and never for someone who asked for less motion.
 */
export function usePointerGlow<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || lessMotion() || !window.matchMedia("(hover: hover)").matches) return;
    let frame = 0;
    let last: PointerEvent | null = null;
    const place = () => {
      frame = 0;
      const target = last?.target instanceof Element ? last.target.closest<HTMLElement>("[data-glow]") : null;
      if (!target || !last) return;
      const box = target.getBoundingClientRect();
      const x = last.clientX - box.left;
      const y = last.clientY - box.top;
      target.style.setProperty("--mx", `${x.toFixed(0)}px`);
      target.style.setProperty("--my", `${y.toFixed(0)}px`);
      target.style.setProperty("--px", ((x / box.width) * 2 - 1).toFixed(3));
      target.style.setProperty("--py", ((y / box.height) * 2 - 1).toFixed(3));
    };
    const onMove = (event: PointerEvent) => {
      last = event;
      if (!frame) frame = requestAnimationFrame(place);
    };
    root.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      root.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);
  return ref;
}

/**
 * A line of words that rise into place one after another. The last `accent`
 * words wear the brand's colours.
 */
export function Words({ text, accent = 0 }: { text: string; accent?: number }) {
  const words = text.split(" ");
  return (
    <>
      {words.map((word, index) => (
        <Fragment key={index}>
          <span className="word">
            <span className={index >= words.length - accent ? "word__in grad" : "word__in"} style={{ "--i": index } as CSSProperties}>
              {word}
            </span>
          </span>
          {index < words.length - 1 ? " " : ""}
        </Fragment>
      ))}
    </>
  );
}

// ---------------------------------------------------------------- numbers

/** A number that counts up to its value when it first appears. */
export function CountUp({ value, decimals = 0, ms = 1000 }: { value: number; decimals?: number; ms?: number }) {
  const [shown, setShown] = useState(() => (lessMotion() ? value : 0));
  const { locale } = useWords();
  useEffect(() => {
    if (lessMotion()) {
      setShown(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      setShown(value * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    // If the tab is hidden the frames never come, so the figure is set outright in the end.
    const sure = window.setTimeout(() => setShown(value), ms + 400);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(sure);
    };
  }, [value, ms]);
  // Thousands are set apart, so a long figure reads at a glance.
  return <>{Number(shown.toFixed(decimals)).toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</>;
}

/** Counts up the number a piece of text starts with ("72%", "12.5"); any other text is shown as it is. */
export function CountText({ text }: { text: string }) {
  const found = /^(\d+)(\.\d+)?(.*)$/.exec(text);
  if (!found) return <>{text}</>;
  const decimals = found[2] ? found[2].length - 1 : 0;
  return (
    <>
      <CountUp value={Number(found[1] + (found[2] ?? ""))} decimals={decimals} />
      {found[3]}
    </>
  );
}

/** A ring that fills to a share of the whole, in the colours of the subject around it. */
export function Ring({
  share,
  size = 132,
  stroke = 12,
  children,
}: {
  share: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
}) {
  const id = useId();
  const radius = (size - stroke) / 2;
  const around = 2 * Math.PI * radius;
  const [on, setOn] = useState(() => lessMotion());
  useEffect(() => {
    const timer = window.setTimeout(() => setOn(true), 60);
    return () => window.clearTimeout(timer);
  }, []);
  const part = Math.max(0, Math.min(1, share));
  return (
    <span className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: "var(--tone-a)" }} />
            <stop offset="1" style={{ stopColor: "var(--tone-b)" }} />
          </linearGradient>
        </defs>
        <circle className="ring__track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} />
        <circle
          className="ring__fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          stroke={`url(#${id})`}
          strokeDasharray={around}
          strokeDashoffset={on ? around * (1 - part) : around}
        />
      </svg>
      <span className="ring__inside">{children}</span>
    </span>
  );
}

// ---------------------------------------------------------------- confetti

const PAPER = ["#2d5be3", "#12b5a6", "#7ad151", "#ffb347", "#3b9bff", "#ffd23f"];

type Bit = { x: number; y: number; vx: number; vy: number; size: number; turn: number; spin: number; color: string; round: boolean };

/**
 * Throws confetti. With a point it bursts from there (a right answer); with
 * `rain` it falls from the top of the screen (a good result).
 */
export function confetti({ x, y, count = 36, rain = false }: { x?: number; y?: number; count?: number; rain?: boolean } = {}): void {
  if (lessMotion() || document.hidden) return;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.className = "confetti";
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.scale(ratio, ratio);
  document.body.appendChild(canvas);

  const bits: Bit[] = Array.from({ length: count }, (_, index) => {
    const angle = rain ? Math.PI / 2 : -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5;
    const speed = rain ? 2 + Math.random() * 4 : 5 + Math.random() * 9;
    return {
      x: rain ? Math.random() * width : (x ?? width / 2),
      y: rain ? -20 - Math.random() * height * 0.6 : (y ?? height / 2),
      vx: rain ? (Math.random() - 0.5) * 2.4 : Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 6 + Math.random() * 7,
      turn: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.4,
      color: PAPER[index % PAPER.length],
      round: index % 4 === 0,
    };
  });

  const began = performance.now();
  const last = rain ? 4200 : 1700;
  const draw = (now: number) => {
    const age = now - began;
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = Math.max(0, Math.min(1, (last - age) / 500));
    for (const bit of bits) {
      bit.vy += rain ? 0.05 : 0.32;
      bit.vx *= 0.99;
      bit.x += bit.vx;
      bit.y += bit.vy;
      bit.turn += bit.spin;
      ctx.save();
      ctx.translate(bit.x, bit.y);
      ctx.rotate(bit.turn);
      ctx.fillStyle = bit.color;
      if (bit.round) {
        ctx.beginPath();
        ctx.arc(0, 0, bit.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-bit.size / 2, -bit.size / 4, bit.size, bit.size / 2);
      }
      ctx.restore();
    }
    if (age < last) requestAnimationFrame(draw);
    else canvas.remove();
  };
  requestAnimationFrame(draw);
  window.setTimeout(() => canvas.remove(), last + 1500); // a hidden tab draws no frames
}

/** Confetti from the middle of something on the screen, such as the option just answered right. */
export function confettiFrom(selector: string): void {
  const box = document.querySelector(selector)?.getBoundingClientRect();
  if (box) confetti({ x: box.left + Math.min(box.width / 2, 120), y: box.top + box.height / 2 });
}

// ---------------------------------------------------------------- pictures

/** The app's mark: a tick on a rounded square. */
export function Mark() {
  return (
    <span className="wordmark__mark" aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" focusable="false">
        <path d="M4.5 11.5 9 16l8.5-10" />
      </svg>
    </span>
  );
}

/** A small flame for the day streak; it goes grey when today has not been studied yet. */
export function Flame({ lit = true }: { lit?: boolean }) {
  return (
    <svg className={lit ? "flame" : "flame flame--out"} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 2c1 3.5 5.5 6 5.500 11A5.500 5.500 0 0 1 6.500 13c0-2 1-3.500 2-4.500.300 1.500 1 2.300 2 2.500C10 8 10.500 4.500 12 2Z" fill="#ff7a1a" />
      <path d="M12 11c.600 1.800 2.500 2.800 2.500 5a2.500 2.500 0 0 1-5 0c0-1.300.800-2.200 1.400-2.800.200.700.600 1 1.100 1.100-.200-1.100-.300-2.300 0-3.300Z" fill="#ffd23f" />
    </svg>
  );
}

const CHIP = 46;

function Chip({ angle, radius, children }: { angle: number; radius: number; children: ReactNode }) {
  return (
    <g transform={`rotate(${angle} 220 180)`}>
      <g transform={`translate(${220 + radius} 180)`}>
        <g transform={`rotate(${-angle})`}>
          <g className="scene__upright scene__chip">
            <rect x={-CHIP / 2} y={-CHIP / 2} width={CHIP} height={CHIP} rx="15" />
            <text>{children}</text>
          </g>
        </g>
      </g>
    </g>
  );
}

const STARS: [number, number, number][] = [
  [60, 60, 9],
  [390, 70, 7],
  [36, 250, 6],
  [410, 290, 10],
  [250, 22, 6],
  [150, 335, 7],
];

/**
 * The opening picture: the things you study, each on a tile, circling a tick.
 * Three rings turn at their own speeds, and every tile stays upright as it goes.
 */
export function HeroScene() {
  return (
    <svg className="scene" viewBox="0 0 440 360" role="img" aria-label="Symbols from maths, code and logic circling a tick">
      <defs>
        <linearGradient id="scene-core" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: "var(--brand-1)" }} />
          <stop offset="0.6" style={{ stopColor: "var(--brand-2)" }} />
          <stop offset="1" style={{ stopColor: "var(--brand-3)" }} />
        </linearGradient>
      </defs>
      {STARS.map(([x, y, size], index) => (
        <path
          key={index}
          className="scene__star"
          style={{ "--i": index } as CSSProperties}
          d={`M${x} ${y - size} Q${x} ${y} ${x + size} ${y} Q${x} ${y} ${x} ${y + size} Q${x} ${y} ${x - size} ${y} Q${x} ${y} ${x} ${y - size}Z`}
        />
      ))}

      <circle className="scene__orbit" cx="220" cy="180" r="78" />
      <circle className="scene__orbit" cx="220" cy="180" r="124" />
      <circle className="scene__orbit" cx="220" cy="180" r="168" />

      <g className="scene__spin" style={{ "--t": "26s" } as CSSProperties}>
        <circle className="scene__dot" cx="220" cy="102" r="4" />
        <Chip angle={20} radius={78}>%</Chip>
        <Chip angle={200} radius={78}>{"{ }"}</Chip>
      </g>
      <g className="scene__spin scene__spin--back" style={{ "--t": "38s" } as CSSProperties}>
        <circle className="scene__dot" cx="96" cy="180" r="5" />
        <Chip angle={80} radius={124}>∑</Chip>
        <Chip angle={200} radius={124}>√x</Chip>
        <Chip angle={320} radius={124}>SQL</Chip>
      </g>
      <g className="scene__spin" style={{ "--t": "54s" } as CSSProperties}>
        <circle className="scene__dot" cx="220" cy="348" r="4" />
        <Chip angle={-30} radius={168}>01</Chip>
        <Chip angle={95} radius={168}>?</Chip>
        <Chip angle={150} radius={168}>π</Chip>
        <Chip angle={250} radius={168}>IP</Chip>
      </g>

      <circle className="scene__ripple" cx="220" cy="180" r="44" />
      <circle className="scene__ripple scene__ripple--2" cx="220" cy="180" r="44" />
      <g className="scene__core">
        <rect x="176" y="136" width="88" height="88" rx="28" fill="oklch(100% 0 0 / 0.22)" />
        <rect x="184" y="144" width="72" height="72" rx="22" fill="url(#scene-core)" />
        <path className="scene__check" d="M202 182 215 195 240 166" />
      </g>
    </svg>
  );
}

/** Each subject's own moving sign: a percent, brackets, a tree, a database, a chip, a globe and so on; a bolt for a mix of subjects. */
export function SubjectGlyph({ subject, big = false }: { subject: string; big?: boolean }) {
  return (
    <span className={big ? "glyph glyph--big" : "glyph"} aria-hidden="true">
      <svg width="40" height="40" viewBox="0 0 40 40" focusable="false">
        {subject === "programming" ? (
          <>
            <rect x="5" y="8" width="30" height="20" rx="4" opacity="0.55" />
            <path className="glyph__beat" d="M14 15l-4 3.500 4 3.500M26 15l4 3.500-4 3.500M22 13.500l-4 10" />
            <path d="M14 33h12" />
          </>
        ) : subject === "data-structures" ? (
          <>
            <path d="M20 12 10 26M20 12l10 14" opacity="0.55" />
            <circle className="glyph__dot" cx="20" cy="9" r="4" style={{ "--i": 0 } as CSSProperties} />
            <circle className="glyph__dot" cx="10" cy="29" r="4" style={{ "--i": 1 } as CSSProperties} />
            <circle className="glyph__dot" cx="30" cy="29" r="4" style={{ "--i": 2 } as CSSProperties} />
          </>
        ) : subject === "sql" ? (
          <>
            <ellipse cx="20" cy="10" rx="12" ry="4.500" />
            <path d="M8 10v20c0 2.500 5.400 4.500 12 4.500s12-2 12-4.500V10" />
            <path className="glyph__beat" d="M8 20c0 2.500 5.400 4.500 12 4.500s12-2 12-4.500" />
          </>
        ) : subject === "operating-systems" ? (
          <>
            <rect x="10" y="10" width="20" height="20" rx="4" />
            <path d="M15 5v5M25 5v5M15 30v5M25 30v5M5 15h5M5 25h5M30 15h5M30 25h5" opacity="0.55" />
            <rect className="glyph__pulse" x="16" y="16" width="8" height="8" rx="1.500" />
          </>
        ) : subject === "system-design" ? (
          <>
            <rect x="14" y="4" width="12" height="9" rx="2.500" />
            <rect x="4" y="27" width="12" height="9" rx="2.500" opacity="0.55" />
            <rect x="24" y="27" width="12" height="9" rx="2.500" opacity="0.55" />
            <path className="glyph__beat" d="M20 13v7M10 27v-7h20v7" />
          </>
        ) : subject === "security" ? (
          <>
            <path d="M20 4 7 9v9c0 8 5.500 14 13 18 7.500-4 13-10 13-18V9z" opacity="0.55" />
            <path className="glyph__beat" d="m14 20 4.500 4.500L27 15" />
          </>
        ) : subject === "web" ? (
          <>
            <rect x="4" y="7" width="32" height="26" rx="4" />
            <path d="M4 14h32" opacity="0.55" />
            <circle className="glyph__dot" cx="9" cy="10.500" r="1.200" style={{ "--i": 0 } as CSSProperties} />
            <circle className="glyph__dot" cx="13" cy="10.500" r="1.200" style={{ "--i": 1 } as CSSProperties} />
            <path className="glyph__pulse" d="M11 20h18M11 26h11" />
          </>
        ) : subject === "software-engineering" ? (
          <>
            <circle cx="10" cy="9" r="4" />
            <circle cx="10" cy="31" r="4" />
            <circle className="glyph__pulse" cx="30" cy="15" r="4" />
            <path d="M10 13v14M30 19c0 6-8 6-16 8" opacity="0.55" />
          </>
        ) : subject === "hr" ? (
          <>
            <path d="M5 8h22a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H15l-6 5v-5H8a3 3 0 0 1-3-3z" />
            <circle className="glyph__dot" cx="12" cy="16" r="1.800" style={{ "--i": 0 } as CSSProperties} />
            <circle className="glyph__dot" cx="17.500" cy="16" r="1.800" style={{ "--i": 1 } as CSSProperties} />
            <circle className="glyph__dot" cx="23" cy="16" r="1.800" style={{ "--i": 2 } as CSSProperties} />
            <path className="glyph__pulse" d="M33 14v9a3 3 0 0 1-3 3h-1v4l-4-4" opacity="0.6" />
          </>
        ) : subject === "" ? (
          <>
            <path d="M22 3 8 22h10l-2 15 14-19H20z" />
          </>
        ) : subject === "networking" ? (
          <>
            <circle cx="20" cy="20" r="14" opacity="0.55" />
            <g className="glyph__spin">
              <ellipse cx="20" cy="20" rx="6" ry="14" />
              <path d="M6 20h28" />
            </g>
          </>
        ) : (
          <>
            <path d="M30 8 10 32" />
            <circle className="glyph__pulse" cx="11.500" cy="11.500" r="4.500" />
            <circle className="glyph__pulse" cx="28.500" cy="28.500" r="4.500" />
          </>
        )}
      </svg>
    </span>
  );
}

/** An arrow that points on, for the foot of a card. */
export function GoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M3.500 9h11M10 4.500 14.500 9 10 13.500" />
    </svg>
  );
}
