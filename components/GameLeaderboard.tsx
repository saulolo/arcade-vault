// Leaderboard de /juegos/[id] (Server Components). Los jugables leen el top
// real dentro de <Suspense> (getGameTop está envuelto en cache(): "Mejor
// global" y la tabla comparten una sola consulta). Los simulados pasan filas
// fijas a LeaderboardRows.
import Link from "next/link";
import { getGameTop } from "@/lib/leaderboard/server";
type Row = { rank: number; name: string; score: number; date: string };
const fmt = (n: number) => n.toLocaleString("es-ES");
export function LeaderboardRows({ rows }: { rows: Row[] }) {
  return rows.map((r, i) => (
    <div
      key={r.rank + r.name}
      className={
        "lb-row" +
        (i === 0 ? " top1" : i === 1 ? " top2" : i === 2 ? " top3" : "")
      }
    >
      <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
      <div className="pl">
        {r.name}
        <div
          style={{
            fontSize: 10,
            color: "var(--ink-faint)",
            letterSpacing: "0.1em",
          }}
        >
          {r.date}
        </div>
      </div>
      <div className="sc">{fmt(r.score)}</div>
    </div>
  ));
}
export async function RealLeaderboard({ gameId }: { gameId: string }) {
  const result = await getGameTop(gameId);
  if (!result.ok) {
    return (
      <div className="lb-status error" role="alert">
        <div className="hall-status-title">SIN SEÑAL</div>
        <p>
          No se pudo leer el marcador. Recarga la página para intentarlo de
          nuevo.
        </p>
      </div>
    );
  }
  if (result.rows.length === 0) {
    return (
      <div className="lb-status empty">
        <div className="hall-status-title">SÉ EL PRIMERO</div>
        <p>Nadie ha dejado su marca en este marcador todavía.</p>
        <Link className="btn yellow" href={`/juegos/${gameId}/jugar`}>
          JUGAR
        </Link>
      </div>
    );
  }
  return <LeaderboardRows rows={result.rows} />;
}
// "Mejor global": puntuación más alta real, "—" si no hay filas o falla la lectura.
export async function RealBest({ gameId }: { gameId: string }) {
  const result = await getGameTop(gameId);
  const best = result.ok ? result.rows[0]?.score : undefined;
  return best === undefined ? "—" : fmt(best);
}
export function LeaderboardLoading() {
  return (
    <div className="lb-status loading" aria-live="polite">
      <div className="hall-status-title">SINTONIZANDO…</div>
    </div>
  );
}
