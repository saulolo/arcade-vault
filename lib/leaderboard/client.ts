// Escritura del leaderboard real (SPEC 05). Solo Client Components.
// Nunca lanza: cualquier fallo (red, RLS, checks de columna) devuelve { ok: false }.
import { createClient } from "@/lib/supabase/client";
export async function submitScore(entry: {
  gameId: string;
  name: string;
  score: number;
}): Promise<{ ok: boolean }> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("scores").insert({
      game_id: entry.gameId,
      name: entry.name.trim(),
      score: entry.score,
    });
    return { ok: !error };
  } catch {
    return { ok: false };
  }
}
