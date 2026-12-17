"use client";
import { useState, useEffect, useMemo } from "react";
import {
  ChartNoAxesColumn,
  Library,
  Upload,
  Settings,
  X,
  Cpu,
  ArrowRight,
  ChartSpline,
  Info,
  Cloud,
  FolderOpen,
} from "lucide-react";
import { Chess } from "chess.js";
import { Game, parse, sample, review, analyze, chance } from "../chess";
import { db } from "../db";
import scores from "../demo.json";
import { Board, Badge, grades, Piece, value } from "./board";
const demo: Game = { id: "demo", pgn: sample, scores, depth: 13 };
const storeKey = "knightline-v1";
async function api(game?: Game) {
  const token = (await db?.auth.getSession())?.data.session?.access_token;
  if (!token) throw Error("Sign in first");
  const r = await fetch("/api/games", {
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    method: game ? "POST" : "GET",
    body: game ? JSON.stringify(game) : undefined,
  });
  if (!r.ok)
    throw Error(
      "Cloud request failed. Check your Supabase migration and session.",
    );
  return game ? null : await r.json();
}
function label(pgn: string) {
  const { names, h } = parse(pgn);
  return (
    <>
      <strong>{names.join(" vs ")}</strong>
      <small>
        {h.Date?.includes("?") ? "" : h.Date} · {h.Result}
      </small>
    </>
  );
}
export default function Page() {
  const [game, load] = useState(demo),
    [i, go] = useState(20),
    [tab, show] = useState(0),
    [modal, open] = useState(""),
    [pgn, paste] = useState(""),
    [depth, level] = useState(10),
    [msg, say] = useState(""),
    [games, save] = useState<Game[]>([]),
    [cloud, sync] = useState<Game[]>([]),
    [email, type] = useState(""),
    [user, login] = useState(""),
    [error, warn] = useState("");
  const data = useMemo(() => parse(game.pgn), [game.pgn]),
    { moves, names, fens } = data;
  const s = game.scores,
    rows = review(moves, s),
    done = s.length === fens.length;
  function dialog(name = "") {
    say("");
    open(name);
  }
  function start(g: Game) {
    load(g);
    go(g.id === "demo" ? 20 : 0);
    show(0);
    dialog();
    warn("");
  }
  useEffect(() => {
    try {
      save(JSON.parse(localStorage.getItem(storeKey) || "[]"));
    } catch {
      warn("Local storage unavailable");
    }
    const sub = db?.auth.onAuthStateChange((_, session) => {
      login(session?.user.email || "");
      if (!session) sync([]);
    });
    return () => sub?.data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (user)
      api()
        .then(sync)
        .catch((e) => warn(e.message));
  }, [user]);
  useEffect(() => {
    if (done) return;
    return analyze(
      fens,
      game.depth,
      (scores) => {
        const g = { ...game, scores };
        load(g);
        if (scores.length === fens.length) {
          try {
            const list = [
              g,
              ...JSON.parse(localStorage.getItem(storeKey) || "[]").filter(
                (a: Game) => a.id !== g.id,
              ),
            ];
            localStorage.setItem(storeKey, JSON.stringify(list));
            save(list);
          } catch {
            warn(
              "Browser storage full. This analysis is available for this session.",
            );
          }
        }
      },
      () => warn("Stockfish failed to load. Reload and import the game again."),
    );
  }, [game.id]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") open("");
      if (modal) return;
      if (e.key === "ArrowLeft") go((n) => Math.max(0, n - 1));
      if (e.key === "ArrowRight") go((n) => Math.min(moves.length, n + 1));
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [modal, moves.length]);
  useEffect(() => {
    if (tab)
      document.querySelector(".selected")?.scrollIntoView({ block: "nearest" });
  }, [tab, i]);
  function submit() {
    try {
      parse(pgn);
      start({ id: crypto.randomUUID(), pgn, depth, scores: [] });
      paste("");
    } catch {
      say("Paste one complete game in PGN format with legal moves.");
    }
  }
  const current = s[i],
    best = current?.best;
  const san = best ? new Chess(fens[i]).move(best).san : "";
  const graph = s
    .map((a, k) => (k * 400) / moves.length + "," + (100 - chance(a.cp)))
    .join(" ");
  const x = (i * 400) / moves.length;
  const m = moves[i - 1];
  return (
    <>
      <header>
        <nav>
          <div className="brand cg-wrap">
            <Piece type="n" color="b" />
            Knightline
          </div>
          <button onClick={() => dialog()} className={!modal ? "active" : ""}>
            <ChartNoAxesColumn size={18} />
            Analysis
          </button>
          <button onClick={() => dialog("Game library")}>
            <Library size={18} />
            Library
          </button>
          <div className="space" />
          <button title="Settings" onClick={() => dialog("Settings")}>
            <Settings size={19} />
          </button>
          <button className="primary" onClick={() => dialog("Import PGN")}>
            <Upload size={17} />
            Import PGN
          </button>
        </nav>
      </header>
      {error && (
        <div className="warning">
          {error} <button onClick={() => warn("")}>Dismiss</button>
        </div>
      )}
      <main>
        <Board
          key={game.id}
          data={data}
          i={i}
          go={go}
          grade={rows[i - 1]?.grade}
          score={current}
          tip={tab ? best || "" : ""}
        />
        <aside>
          <div className="heading">
            <h1>Game review</h1>
            <small title={"Depth " + game.depth}>
              <Cpu size={15} />
              Stockfish 17.1 <i />
            </small>
          </div>
          <div className="tabs">
            {["Overview", "Moves"].map((a, k) => (
              <button
                key={k}
                onClick={() => show(k)}
                className={tab === k ? "on" : ""}
              >
                {a}
              </button>
            ))}
          </div>
          {!done && (
            <div className="progress">
              Analyzing · {Math.floor((s.length * 100) / fens.length)}%
              <progress value={s.length} max={fens.length} />
            </div>
          )}
          {!tab ? (
            <>
              <div className="accuracy cg-wrap">
                {names.map((a, k) => {
                  const side = rows.filter((r) => r.side === k);
                  return (
                    <div key={k}>
                      <strong>
                        <Piece type="k" color={k ? "b" : "w"} />
                        <span>{a}</span>
                      </strong>
                      <b>
                        {side.length
                          ? (
                              side.reduce((v, r) => v + r.accuracy, 0) /
                              side.length
                            ).toFixed(1)
                          : "—"}
                      </b>
                      <small>Accuracy</small>
                    </div>
                  );
                })}
              </div>
              <div className="breakdown">
                <div className="row">
                  <h2>
                    Move breakdown{" "}
                    <button
                      title="Scoring details"
                      onClick={() => dialog("Scoring")}
                    >
                      <Info size={15} />
                    </button>
                  </h2>
                  <small>White</small>
                  <small>Black</small>
                </div>
                {grades.map((name, g) => (
                  <div className="row" key={g}>
                    <span>
                      <Badge g={g} />
                      {name}
                    </span>
                    {[0, 1].map((k) => {
                      const matches = rows.flatMap((r, n) =>
                        r.side === k && r.grade === g ? [n + 1] : [],
                      );
                      return (
                        <button
                          key={k}
                          disabled={!matches.length}
                          title={"Jump to " + name.toLowerCase() + " move"}
                          onClick={() => {
                            go(matches.find((n) => n > i) ?? matches[0]);
                            show(1);
                          }}
                        >
                          {matches.length}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
              <div className="evaluation">
                <div>
                  <h2>
                    <ChartSpline size={17} />
                    Evaluation
                  </h2>
                  <b>{value(current)}</b>
                </div>
                <svg
                  role="slider"
                  aria-label="Position"
                  aria-valuemin={0}
                  aria-valuemax={moves.length}
                  aria-valuenow={i}
                  tabIndex={0}
                  viewBox="0 0 400 100"
                  preserveAspectRatio="none"
                  onPointerDown={(e) => {
                    const a = e.currentTarget.getBoundingClientRect();
                    go(
                      Math.round(
                        ((e.clientX - a.left) * moves.length) / a.width,
                      ),
                    );
                  }}
                >
                  <polygon
                    points={
                      "0,100 " +
                      graph +
                      " " +
                      (Math.max(0, s.length - 1) * 400) / moves.length +
                      ",100"
                    }
                  />
                  <path d="M0 50H400" strokeDasharray="4 4" stroke="#a5ada7" />
                  <polyline points={graph} />
                  <path
                    d={"M" + x + " 0v100"}
                    stroke="#61d7a3"
                    strokeWidth={2}
                  />
                  {current && (
                    <circle
                      cx={x}
                      cy={100 - chance(current.cp)}
                      r="5"
                      fill="#168261"
                      stroke="white"
                      strokeWidth="2"
                    />
                  )}
                </svg>
              </div>
              <button
                className="primary wide"
                onClick={() => {
                  go(0);
                  show(1);
                }}
              >
                Review moves <ArrowRight size={18} />
              </button>
            </>
          ) : (
            <>
              <div className="detail">
                <strong>
                  {m ? m.san : "Starting position"}{" "}
                  {rows[i - 1] && grades[rows[i - 1].grade]}
                </strong>
                <b>{value(current)}</b>
                <p>
                  {best
                    ? "Best continuation for " +
                      (fens[i].includes(" w ") ? "White" : "Black") +
                      " · " +
                      san
                    : current
                      ? "Game over"
                      : "Analyzing…"}
                </p>
              </div>
              <div className="moves">
                {moves.map((a, n) => (
                  <button
                    key={n}
                    style={{ gridColumn: a.color === "w" ? 1 : 2 }}
                    onClick={() => go(n + 1)}
                    className={n + 1 === i ? "selected" : ""}
                  >
                    <small>
                      {a.before.split(" ").at(-1)}
                      {a.color === "w" ? "." : "..."}
                    </small>
                    {a.san}
                    {rows[n] && <Badge g={rows[n].grade} />}
                  </button>
                ))}
              </div>
              <small>Click two squares to explore a variation.</small>
            </>
          )}
        </aside>
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.currentTarget === e.target) dialog();
          }}
        >
          <section role="dialog" aria-label={modal}>
            <div className="heading">
              <h1>{modal}</h1>
              <button title="Close" onClick={() => dialog()}>
                <X />
              </button>
            </div>
            {modal === "Import PGN" ? (
              <>
                <p>Copy a game from Chess.com or choose a PGN file.</p>
                <label className="filepick">
                  <FolderOpen size={18} />
                  Choose PGN file
                  <input
                    hidden
                    type="file"
                    accept=".pgn,.txt"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) paste(await file.text());
                    }}
                  />
                </label>
                <textarea
                  autoFocus
                  value={pgn}
                  onChange={(e) => paste(e.target.value)}
                  placeholder="Paste PGN here…"
                />
                <label>
                  Stockfish depth
                  <select
                    value={depth}
                    onChange={(e) => level(+e.target.value)}
                  >
                    <option value="10">10 · Quick</option>
                    <option value="13">13 · Balanced</option>
                    <option value="16">16 · Deep</option>
                  </select>
                </label>
                <button
                  disabled={!pgn.trim()}
                  className="primary wide"
                  onClick={submit}
                >
                  Analyze game <ArrowRight size={18} />
                </button>
              </>
            ) : modal === "Game library" ? (
              <>
                <p>On this device · {games.length}</p>
                {games.map((g) => (
                  <div className="entry" key={g.id}>
                    <button onClick={() => start(g)}>{label(g.pgn)}</button>
                    {user && !cloud.some((a) => a.id === g.id) && (
                      <button
                        title="Save to Supabase"
                        onClick={() =>
                          api(g)
                            .then(() => sync([g, ...cloud]))
                            .catch((e) => say(e.message))
                        }
                      >
                        <Cloud />
                      </button>
                    )}
                  </div>
                ))}
                {user && (
                  <>
                    <p>Supabase</p>
                    {cloud.map((g) => (
                      <div key={g.id} className="entry">
                        <button onClick={() => start(g)}>{label(g.pgn)}</button>
                      </div>
                    ))}
                  </>
                )}
                <p>Example game</p>
                <div className="entry">
                  <button onClick={() => start(demo)}>{label(sample)}</button>
                </div>
              </>
            ) : modal === "Scoring" ? (
              <p>
                Best matches Stockfish’s first choice. Other moves are graded by
                estimated winning chances lost, with cutoffs at 2, 5, 10 and 20
                percentage points. Accuracy averages a score that falls from 100
                as loss increases. These local estimates depend on search depth.
                Select a count to inspect the moves.
              </p>
            ) : (
              <>
                <h2>Cloud library</h2>
                {!db ? (
                  <p>
                    Local storage is active. Check the Supabase project URL and
                    publishable key in your deployment settings or .env.local,
                    then rebuild to enable sign-in.
                  </p>
                ) : user ? (
                  <>
                    <p>
                      {user} · Use the cloud button in Library to upload a game.
                    </p>
                    <button onClick={() => db?.auth.signOut()}>Sign out</button>
                  </>
                ) : (
                  <>
                    <input
                      type="email"
                      placeholder="Email address"
                      value={email}
                      onChange={(e) => type(e.target.value)}
                    />
                    <button
                      className="primary"
                      onClick={async () => {
                        const r = await db!.auth.signInWithOtp({
                          email,
                          options: { emailRedirectTo: location.origin },
                        });
                        say(
                          r.error?.message ||
                            "Check your email for a sign-in link.",
                        );
                      }}
                    >
                      Email sign-in link
                    </button>
                  </>
                )}
                <p>
                  Use ← and → to step through a game. Select Moves to see engine
                  arrows.
                </p>
                <small>
                  <a href="https://github.com/nmrugg/stockfish.js">
                    Stockfish.js 17.1 Lite
                  </a>{" "}
                  · <a href="/engine/Copying.txt">GPL v3</a> · Pieces by
                  Cburnett
                </small>
              </>
            )}
            {msg && <p role="status">{msg}</p>}
          </section>
        </div>
      )}
    </>
  );
}
