import { createClient } from "@supabase/supabase-js";
import { url, key } from "../../../supabase-config";
import { parse, Game } from "../../../chess";
function storageError({ code }: { code: string }) {
  console.error("Supabase game library error", code);
  if (["PGRST205", "42P01", "42703", "PGRST204"].includes(code))
    return Response.json(
      {
        error:
          "The cloud library needs the Supabase games migration (001_games.sql).",
      },
      { status: 503 },
    );
  if (code === "42501")
    return Response.json(
      {
        error:
          "Supabase denied access to the game library. Check the games table permissions.",
      },
      { status: 403 },
    );
  return Response.json(
    { error: "Cloud storage is temporarily unavailable. Try again later." },
    { status: 502 },
  );
}
async function games(req: Request) {
  if (!url || !key)
    return Response.json(
      { error: "Configure Supabase first" },
      { status: 503 },
    );
  const Authorization = req.headers.get("authorization");
  if (!Authorization?.startsWith("Bearer "))
    return new Response(null, { status: 401 });
  const client = createClient(url, key, {
    global: { headers: { Authorization } },
    auth: { persistSession: false },
  });
  const {
    data: { user },
    error: authError,
  } = await client.auth.getUser(Authorization.slice(7));
  if (authError && (!authError.status || authError.status >= 500))
    return Response.json(
      { error: "Could not reach Supabase Auth. Try again later." },
      { status: 502 },
    );
  if (!user) return new Response(null, { status: 401 });
  const table = client.from("games");
  if (req.method === "GET") {
    const { data, error } = await table
      .select("id,pgn,depth,scores")
      .eq("owner", user.id)
      .order("created_at", { ascending: false });
    return error ? storageError(error) : Response.json(data);
  }
  try {
    const { id, pgn, scores, depth }: Game = await req.json();
    if (
      ![10, 13, 16].includes(depth) ||
      !Array.isArray(scores) ||
      scores.length !== parse(pgn).fens.length ||
      !scores.every((s) => Number.isFinite(s.cp) && typeof s.best === "string")
    )
      throw Error();
    const { error } = await table.upsert({
      id,
      pgn,
      scores,
      depth,
      owner: user.id,
    });
    return error ? storageError(error) : new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 400 });
  }
}
export { games as GET, games as POST };
