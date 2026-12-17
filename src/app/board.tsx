import { Chess, Square, Move } from "chess.js";
import { createElement, useState, useEffect } from "react";
import {
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Star,
  Check,
  ThumbsUp,
} from "lucide-react";
import { analyze, chance, parse, review, Score } from "../chess";
export const grades = [
  "Best",
  "Excellent",
  "Good",
  "Inaccuracy",
  "Mistake",
  "Blunder",
];
export function Badge({ g }: { g: number }) {
  return (
    <span className={"badge g" + g}>
      {
        [
          <Star size={13} fill="currentColor" />,
          <Check size={14} strokeWidth={4} />,
          <ThumbsUp size={12} fill="currentColor" />,
          "?!",
          "?",
          "??",
        ][g]
      }
    </span>
  );
}
export function value(s?: Score) {
  return !s
    ? "…"
    : s.mate != null
      ? (s.mate < 0 ? "−" : "") + "M" + Math.abs(s.mate)
      : (s.cp > 0 ? "+" : "") + (s.cp / 100).toFixed(1);
}
const types = {
  p: "pawn",
  b: "bishop",
  r: "rook",
  n: "knight",
  k: "king",
  q: "queen",
};
export function Piece({
  type,
  color,
}: {
  type: keyof typeof types;
  color: string;
}) {
  return createElement("piece", {
    className: types[type] + " " + (color === "w" ? "white" : "black"),
  });
}

type Detail = { move?: Move; grade?: number; score?: Score; fen: string };
export function MoveDetail({ move, grade, score, fen }: Detail) {
  const next = score?.best && new Chess(fen).move(score.best).san;
  return (
    <div className="detail">
      <strong>
        {move?.san ?? "Starting position"}{" "}
        {grade !== undefined && grades[grade]}
      </strong>
      <b>{value(score)}</b>
      <p>
        {next
          ? "Best continuation for " +
            (fen.includes(" w ") ? "White" : "Black") +
            " \u00b7 " +
            next
          : score
            ? "Game over"
            : "Analyzing..."}
      </p>
    </div>
  );
}
function MovePopup({ variation, ...detail }: Detail & { variation?: Move }) {
  const [results, setResults] = useState<Score[]>([]);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (!variation) return;
    return analyze([variation.before, variation.after], 10, setResults, () =>
      setVisible(false),
    );
  }, [variation]);
  const score = variation ? results[1] : detail.score;
  const grade = variation
    ? review([variation], results)[0]?.grade
    : detail.grade;
  useEffect(() => {
    if (!score) return;
    const timer = window.setTimeout(() => setVisible(false), 3000);
    return () => window.clearTimeout(timer);
  }, [score]);
  if (!visible || !score) return null;
  return (
    <div className="move-popup" role="status">
      <MoveDetail {...detail} grade={grade} score={score} />
    </div>
  );
}
export function Board({
  data,
  i,
  go,
  score,
  grade,
  tip,
  reviewing,
  replay,
}: {
  data: ReturnType<typeof parse>;
  i: number;
  go: (n: number) => void;
  score?: Score;
  grade?: number;
  tip: string;
  reviewing: boolean;
  replay: number;
}) {
  const [flip, set] = useState(false),
    [variation, play] = useState<Move>(),
    [from, select] = useState<Square>();
  const [at, remember] = useState({ i, replay });
  const [repeat, setRepeat] = useState(0);
  const [navigated, setNavigated] = useState(false);
  if (at.i !== i || at.replay !== replay) {
    setNavigated(true);
    setRepeat(at.i === i ? repeat + 1 : 0);
    remember({ i, replay });
    play(undefined);
    select(undefined);
  }
  const { moves, fens, names, h } = data;
  const line = !!variation,
    fen = variation?.after || fens[i],
    c = new Chess(fen),
    last = moves[i - 1];
  const squares = c
    .board()
    .flat()
    .map((_, j) => ("abcdefgh"[j % 8] + (8 - Math.floor(j / 8))) as Square);
  if (flip) squares.reverse();
  const targets = from ? c.moves({ square: from, verbose: true }) : [];
  function click(s: Square) {
    const move = targets.find(
      (m) => m.to === s && (!m.promotion || m.promotion === "q"),
    );
    if (move) {
      play(move);
      setRepeat(0);
      setNavigated(false);
      select(undefined);
    } else if (
      s === (variation ?? last)?.to ||
      s === (variation ?? last)?.from
    ) {
      select(undefined);
      setNavigated(!variation);
      setRepeat((count) => count + 1);
    } else select(c.get(s)?.color === c.turn() && from !== s ? s : undefined);
  }
  function player(b: number) {
    const elo = data.ratings[b],
      won = h.Result === (b ? "0-1" : "1-0");
    return (
      <div className="player">
        <div className={"avatar av" + b}>
          <svg viewBox="0 0 40 40">
            <circle cx="28" cy="12" r="6" fill="#fff3c3" />
            <path
              fill={b ? "#738ba3" : "#b17c50"}
              d="M0 23L11 9L28 30L40 21V40H0"
            />
            <path fill={b ? "#284562" : "#365e4d"} d="M0 36L23 16L40 29V40H0" />
            <path fill="#ffffffcf" d="M17 21L23 16L30 21L24 19L22 22L21 19Z" />
          </svg>
        </div>
        <strong>{names[b]}</strong>
        {elo && <small title="Player rating from PGN">({elo})</small>}
        <div className="caps cg-wrap">
          {moves
            .slice(0, i)
            .filter((m) => m.captured && m.color === (b ? "b" : "w"))
            .map((m, j) => (
              <Piece key={j} type={m.captured!} color={b ? "w" : "b"} />
            ))}
        </div>
        <b className="result">
          {won
            ? "1"
            : h.Result === "1/2-1/2"
              ? "½"
              : h.Result === "*"
                ? ""
                : "0"}
        </b>
      </div>
    );
  }
  const pt = (s: string) => {
    const k = squares.indexOf(s as Square);
    return [(k % 8) * 100 + 50, Math.floor(k / 8) * 100 + 50];
  };
  const [x, y] = pt(tip.slice(0, 2)),
    [u, v] = pt(tip.slice(2, 4));
  return (
    <section className="left">
      {reviewing && (
        <MoveDetail move={last} grade={grade} score={score} fen={fens[i]} />
      )}
      {player(+!flip)}
      <div className="position">
        <div className={"bar " + (flip ? "reverse" : "")}>
          <div
            style={
              {
                "--black-share": 100 - chance(score?.cp || 0) + "%",
              } as React.CSSProperties
            }
          />
          <b className={(score?.cp || 0) < 0 ? "negative" : ""}>
            {line ? "" : value(score)}
          </b>
        </div>
        <div className="board cg-wrap">
          {squares.map((s, j) => {
            const piece = c.get(s),
              dark = (j + Math.floor(j / 8)) % 2;
            return (
              <button
                key={s}
                aria-label={s}
                onClick={() => click(s)}
                className={
                  "sq " +
                  (dark ? "dark " : "") +
                  ((!line && (s === last?.from || s === last?.to)) || s === from
                    ? "lit"
                    : "")
                }
              >
                {j % 8 === 0 && <small>{s[1]}</small>}
                {j >= 56 && <small className="file">{s[0]}</small>}
                {piece && <Piece type={piece.type} color={piece.color} />}
                {targets.some((m) => m.to === s) && (
                  <i className={piece ? "capture" : ""} />
                )}
                {!line && last?.to === s && grade !== undefined && (
                  <Badge g={grade} />
                )}
              </button>
            );
          })}
          {tip && !line && (
            <svg className="arrow" viewBox="0 0 800 800">
              <g
                transform={`translate(${x} ${y}) rotate(${(Math.atan2(v - y, u - x) * 180) / Math.PI})`}
              >
                <path
                  d={`M0 -9 H${Math.hypot(v - y, u - x) - 39} v-17 l39 26 -39 26 v-17 H0Z`}
                />
              </g>
            </svg>
          )}
        </div>
      </div>
      {player(+flip)}
      <div
        className={
          reviewing && !line && !repeat ? "controls reviewing" : "controls"
        }
      >
        <button title="Flip board" onClick={() => set(!flip)}>
          <ArrowDownUp size={18} />
        </button>
        {line ? (
          <button
            onClick={() => {
              play(undefined);
              select(undefined);
            }}
          >
            Exit variation
          </button>
        ) : (
          <>
            <button disabled={!i} title="First position" onClick={() => go(0)}>
              <ChevronsLeft />
            </button>
            <button
              disabled={!i}
              title="Previous move"
              onClick={() => go(i - 1)}
            >
              <ChevronLeft />
            </button>
            <b>
              {i} / {moves.length}
            </b>
            <button
              disabled={i === moves.length}
              title="Next move"
              onClick={() => go(i + 1)}
            >
              <ChevronRight />
            </button>
            <button
              disabled={i === moves.length}
              title="Last position"
              onClick={() => go(moves.length)}
            >
              <ChevronsRight />
            </button>
          </>
        )}
        {(variation || (navigated && i > 0)) && (
          <MovePopup
            key={i + fen + ":" + repeat}
            variation={variation}
            move={variation ?? last}
            grade={grade}
            score={score}
            fen={fen}
          />
        )}
      </div>
    </section>
  );
}
