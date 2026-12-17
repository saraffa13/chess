"use client";
import { useState, useEffect, useMemo } from "react";
import {
  ChartNoAxesColumn,
  Library,
  Upload,
  UserRound,
  X,
  Cpu,
  ArrowRight,
  ChartSpline,
  Info,
  Cloud,
  FolderOpen,
} from "lucide-react";

import { Game, parse, sample, review, analyze, chance } from "../chess";
import { Account } from "./account";
import { db } from "../db";
import scores from "../demo.json";
import { Board, Badge, grades, Piece, value, MoveDetail } from "./board";
const demo: Game = { id: "demo", pgn: sample, scores, depth: 13 };
const storeKey = "knightline-v1";
async function api(owner: string, game?: Game): Promise<Game[]> {
  const session = (await db?.auth.getSession())?.data.session;
  const token = session?.user.id === owner ? session.access_token : undefined;
  if (!token) throw Error("Sign in first");
  const r = await fetch("/api/games", {
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    method: game ? "POST" : "GET",
    body: game ? JSON.stringify(game) : undefined,
  });
  if (!r.ok) {
    if (r.status === 401) throw Error("Your session expired. Sign in again.");
    const body = await r.json().catch(() => null);
    throw Error(
      body?.error || "Unable to reach the cloud library. Try again later.",
    );
  }
  return game ? [] : await r.json();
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

type Player = { id: string; name: string };
export default function Page() {
  const [player, setPlayer] = useState<Player>();
  useEffect(() => {
    const sub = db?.auth.onAuthStateChange((_, session) => {
      const user = session?.user;
      setPlayer(
        user
          ? { id: user.id, name: user.email?.split("@")[0] || "Player" }
          : undefined,
      );
    });
    return () => sub?.data.subscription.unsubscribe();
  }, []);
  return <Workspace key={player?.id || "guest"} player={player} />;
}
function Workspace({ player }: { player?: Player }) {
  const owner = player?.id;
  const pendingKey = storeKey + ":pending:" + owner + ":";

  const [game, load] = useState(demo),
    [i, go] = useState(20),
    [replay, repeatMove] = useState(0),
    [tab, show] = useState(0),
    [modal, open] = useState(""),
    [pgn, paste] = useState(""),
    [depth, level] = useState(10),
    [msg, say] = useState(""),
    [games, save] = useState<Game[]>([]),
    [cloud, sync] = useState<Game[]>([]),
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

  async function upload(owner: string, g: Game) {
    let cached = false;
    try {
      localStorage.setItem(pendingKey + g.id, JSON.stringify(g));
      cached = true;
    } catch {
      /* Upload even when the browser storage quota is exhausted. */
    }
    try {
      await api(owner, g);
      sync((prev) => [g, ...prev.filter((x) => x.id !== g.id)]);
      save((prev) => prev.filter((x) => x.id !== g.id));
      if (cached) localStorage.removeItem(pendingKey + g.id);
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Upload failed.";
      warn(
        reason +
          " " +
          (cached
            ? "Saved on this device. Retry from Library."
            : "Retry from Library before leaving this page."),
      );
    }
  }
  useEffect(() => {
    if (owner) {
      try {
        const pending: Game[] = Object.keys(localStorage)
          .filter((k) => k.startsWith(pendingKey))
          .map((k) => JSON.parse(localStorage.getItem(k)!));
        save(pending);
      } catch {
        warn("Unable to load pending uploads on this device.");
      }
      api(owner)
        .then((list) =>
          sync((prev) => [
            ...prev,
            ...list.filter((x) => !prev.some((y) => y.id === x.id)),
          ]),
        )
        .catch((e) => warn(e.message));
      return;
    }
    try {
      save(JSON.parse(localStorage.getItem(storeKey) || "[]"));
    } catch {
      warn("Local storage unavailable");
    }
  }, [owner]);
  useEffect(() => {
    if (done) return;
    return analyze(
      fens,
      game.depth,
      (scores) => {
        const g = { ...game, scores };
        load(g);
        if (scores.length === fens.length) {
          if (owner) {
            save((prev) => [g, ...prev]);
            void upload(owner, g);
            return;
          }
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
    if (!tab) return;
    const list = document.querySelector<HTMLElement>(".moves");
    const selected = list?.querySelector<HTMLElement>(".selected");
    if (!list) return;
    if (!selected) {
      list.scrollTop = 0;
      return;
    }
    const bounds = list.getBoundingClientRect(),
      item = selected.getBoundingClientRect();
    if (item.top < bounds.top) list.scrollTop += item.top - bounds.top;
    else if (item.bottom > bounds.bottom)
      list.scrollTop += item.bottom - bounds.bottom;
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

          <button
            className="account-button"
            title={player?.name ?? "Sign in"}
            aria-label={player ? "Account" : "Sign in"}
            onClick={() => dialog("Account")}
          >
            <UserRound size={18} />
            <span>{player?.name ?? "Sign in"}</span>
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
          reviewing={!!tab}
          replay={replay}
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
                        {data.ratings[k] && (
                          <small title="Player rating from PGN">
                            ({data.ratings[k]})
                          </small>
                        )}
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
              <MoveDetail
                move={m}
                grade={rows[i - 1]?.grade}
                score={current}
                fen={fens[i]}
              />
              <div className="moves">
                {moves.map((a, n) => (
                  <button
                    key={n}
                    style={{ gridColumn: a.color === "w" ? 1 : 2 }}
                    onClick={() => {
                      if (i === n + 1) repeatMove((count) => count + 1);
                      else go(n + 1);
                    }}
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
                {!owner && <p>On this device · {games.length}</p>}{" "}
                {owner && games.length > 0 && <p>Pending upload</p>}
                {games.map((g) => (
                  <div className="entry" key={g.id}>
                    <button onClick={() => start(g)}>{label(g.pgn)}</button>
                    {owner && (
                      <button
                        title="Retry upload"
                        onClick={() => upload(owner, g)}
                      >
                        <Cloud />
                      </button>
                    )}
                  </div>
                ))}
                {owner && (
                  <>
                    <p>
                      {player?.name} · {cloud.length} saved reviews
                    </p>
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
                <Account name={player?.name} />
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
