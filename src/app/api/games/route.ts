import { createClient } from "@supabase/supabase-js";
import { url, key } from "../../../supabase-config";
import { parse, Game } from "../../../chess";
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
  } = await client.auth.getUser(Authorization.slice(7));
  if (!user) return new Response(null, { status: 401 });
  const table = client.from("games");
  if (req.method === "GET") {
    const { data, error } = await table
      .select("id,pgn,depth,scores")
      .eq("owner", user.id)
      .order("created_at", { ascending: false });
    return error ? new Response(null, { status: 500 }) : Response.json(data);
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
    return new Response(null, { status: error ? 500 : 204 });
  } catch {
    return new Response(null, { status: 400 });
  }
}
export { games as GET, games as POST };
