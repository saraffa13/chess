import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("public/engine", { recursive: true });
for (const ext of ["js", "wasm"])
  copyFileSync(
    "node_modules/stockfish/src/stockfish-17.1-lite-single-03e3232." + ext,
    "public/engine/stockfish." + ext,
  );
copyFileSync("node_modules/stockfish/Copying.txt", "public/engine/Copying.txt");
