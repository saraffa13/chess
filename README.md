# Knightline

Run `npm ci` and `npm run dev` using Node 22. Open http://localhost:3000. For production use `npm run build` followed by `npm start`. The UI and /api/games run in a single Next.js deployment. Run `npm test` with Chrome installed and the app running on port 3000.

Use Import PGN to paste or upload one Chess.com game. Depth 10 is fastest. Keep the tab open until analysis finishes. Completed games stay in this browser's local storage, including after sign-out. The initial example is Byrne–Fischer, precomputed at depth 13. The scores and classifications are local estimates. Select Moves to show the best continuation for the current position. Variations use queen promotion by default.

## Supabase

1. Run [the migration](supabase/migrations/001_games.sql) once in your Supabase project's SQL editor.
2. Copy .env.example to .env.local and fill in the project URL and publishable key. Never use a service role or secret key. Set the same variables on the host before building.
3. Enable email sign-in and allow the app origin in Auth redirect URLs. Restart Next.js or rebuild the deployment.
4. Open Settings and sign in by email. In Library, select the cloud icon next to a local review to upload it. Only uploaded reviews are shared across your signed-in devices. The API verifies the session and the database applies owner-only row security.

## Components

Stockfish.js 17.1 Lite single-thread runs in a browser worker. prepare.mjs copies the engine and GPL license from the pinned npm installation. [Engine source](https://github.com/nmrugg/stockfish.js) and [Cburnett chess pieces via Chessground](https://github.com/lichess-org/chessground) are available under the GPL. Include corresponding source and license notices when distributing the app.
