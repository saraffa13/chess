import { Chess } from "chess.js";
export const sample = `[Event "Rosenwald Trophy"]
[Date "1956.10.17"]
[White "White"]
[Black "Black"]
[Result "0-1"]

1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 18. Bxb6 Bxc4+ 19. Kg1 Ne2+ 20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4 25. Qxb6 Nxd1 26. h3 Rxa2 27. Kh2 Nxf2 28. Rhe1 Rxe1 29. Qd8+ Bf8 30. Nxe1 Bd5 31. Nf3 Ne4 32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36. Kf1 Ng3+ 37. Ke1 Bb4+ 38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2# 0-1`;
export type Score = { cp: number; best: string; mate?: number };
export type Game = { id: string; pgn: string; depth: number; scores: Score[] };
export function parse(pgn: string) {
  if (pgn.length > 200000 || pgn.match(/^\s*\[Event /gm)?.length! > 1)
    throw Error("Import one game at a time (up to 200 KB).");
  const c = new Chess();
  c.loadPgn(pgn.trim());
  const moves = c.history({ verbose: true });
  if (!moves.length) throw Error("No moves found.");
  const h = c.getHeaders();
  const names = ["White", "Black"].map((k) =>
    h[k] && h[k] !== "?" ? h[k] : k,
  );
  return {
    names,
    ratings: [h.WhiteElo, h.BlackElo].map((r) =>
      /^\d+$/.test(r) ? r : undefined,
    ),
    h,
    moves,
    fens: [moves[0].before, ...moves.map((m) => m.after)],
  };
}
export function analyze(
  fens: string[],
  depth: number,
  update: (scores: Score[]) => void,
  fail: () => void,
) {
  const worker = new Worker("/engine/stockfish.js");
  const scores: Score[] = [];
  let curr: Score | undefined;
  function next() {
    while (scores.length < fens.length) {
      const fen = fens[scores.length],
        c = new Chess(fen);
      const sign = c.turn() === "w" ? 1 : -1;
      if (c.isGameOver()) {
        scores.push(
          c.isCheckmate()
            ? { cp: -sign * 10000, best: "", mate: 0 }
            : { cp: 0, best: "" },
        );
        continue;
      }
      curr = undefined;
      worker.postMessage("position fen " + fen);
      worker.postMessage("go depth " + depth);
      return;
    }
    update([...scores]);
    worker.terminate();
  }
  worker.onerror = fail;
  worker.onmessage = ({ data: s }) => {
    if (s === "uciok") {
      worker.postMessage("isready");
      return;
    }
    if (s === "readyok") {
      next();
      return;
    }
    const match = s.match(/score (cp|mate) (-?\d+)/);
    if (match) {
      const v =
        Number(match[2]) * (fens[scores.length].split(" ")[1] === "w" ? 1 : -1);
      curr =
        match[1] === "cp"
          ? { cp: v, best: "" }
          : { cp: Math.sign(v) * 10000, best: "", mate: v };
    }
    if (s.startsWith("bestmove")) {
      if (!curr) {
        worker.terminate();
        fail();
        return;
      }
      scores.push({ ...curr, best: s.split(" ")[1] });
      if (scores.length < fens.length) update([...scores]);
      next();
    }
  };
  worker.postMessage("uci");
  return () => worker.terminate();
}
export const chance = (cp: number) => 100 / (1 + Math.exp(-cp / 260));
export function review(
  moves: ReturnType<typeof parse>["moves"],
  scores: Score[],
) {
  return moves.slice(0, Math.max(0, scores.length - 1)).map((m, i) => {
    const side = Number(m.color === "b"),
      best = m.lan === scores[i].best;
    const loss = best
      ? 0
      : Math.max(
          0,
          (chance(scores[i].cp) - chance(scores[i + 1].cp)) * (side ? -1 : 1),
        );
    const grade = best
      ? 0
      : loss < 2
        ? 1
        : loss < 5
          ? 2
          : loss < 10
            ? 3
            : loss < 20
              ? 4
              : 5;
    return { side, grade, accuracy: 100 * Math.exp(-loss / 22) };
  });
}
