// Lectura del leaderboard real (SPEC 05). Solo Server Components: usa el
// cliente server, que lee cookies() y vuelve dinámica la lectura (va dentro
// de <Suspense>). Nunca lanza: cualquier fallo devuelve { ok: false }.
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
export type LeaderRow = {
  rank: number; // 1..10
  name: string;
  score: number;
  date: string; // "dd/mm/aaaa" desde created_at, formateado en servidor
  gameId: string; // usado en GLOBAL para la columna JUEGO (título vía getGame)
};
export type LeaderResult = { ok: true; rows: LeaderRow[] } | { ok: false };
const DEFAULT_LIMIT = 10;
const dateFormat = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
type ScoreRow = {
  game_id: string;
  name: string;
  score: number;
  created_at: string;
};
function toRows(data: ScoreRow[]): LeaderRow[] {
  return data.map((r, i) => ({
    rank: i + 1,
    name: r.name,
    score: r.score,
    date: dateFormat.format(new Date(r.created_at)),
    gameId: r.game_id,
  }));
}
// Top por juego. Orden: score desc, created_at asc (empate: gana quien llegó antes).
// cache(): varias llamadas con los mismos argumentos en una petición = una consulta.
export const getGameTop = cache(async function getGameTop(
  gameId: string,
  limit: number = DEFAULT_LIMIT,
): Promise<LeaderResult> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("scores")
      .select("game_id, name, score, created_at")
      .eq("game_id", gameId)
      .order("score", { ascending: false })
      .order("created_at", { ascending: true })
      .limit(limit);
    if (error || !data) return { ok: false };
    return { ok: true, rows: toRows(data) };
  } catch {
    return { ok: false };
  }
});
// Top global: partidas de todos los juegos indicados (ids de PLAYABLE) mezcladas.
export async function getGlobalTop(
  gameIds: string[],
  limit = DEFAULT_LIMIT,
): Promise<LeaderResult> {
  if (gameIds.length === 0) return { ok: true, rows: [] };
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("scores")
      .select("game_id, name, score, created_at")
      .in("game_id", gameIds)
      .order("score", { ascending: false })
      .order("created_at", { ascending: true })
      .limit(limit);
    if (error || !data) return { ok: false };
    return { ok: true, rows: toRows(data) };
  } catch {
    return { ok: false };
  }
}
