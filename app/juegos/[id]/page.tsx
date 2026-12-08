import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GAMES, getGame } from "@/lib/games";
import { seededScores } from "@/lib/scores";
import { isPlayable } from "@/components/games/registry";
import {
  LeaderboardLoading,
  LeaderboardRows,
  RealBest,
  RealLeaderboard,
} from "@/components/GameLeaderboard";
export function generateStaticParams() {
  return GAMES.map((g) => ({ id: g.id }));
}
export default async function GameDetailPage({
  params,
}: PageProps<"/juegos/[id]">) {
  const { id } = await params;
  const game = getGame(id);
  if (!game) notFound();
  const playable = isPlayable(game.id);
  // Jugables: "Mejor global" y la tabla leen el top real dentro de <Suspense>
  // (una sola consulta gracias a cache()). Simulados: filas fijas como antes.
  const scores = seededScores(id.length * 17 + 3, 10);
  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={"cover-bg " + game.cover}></div>
          {playable && <div className="badge-playable lg">JUGABLE</div>}
        </div>
        <div style={{ marginTop: 20 }} className="detail-info">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>TECLADO / TÁCTIL</span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          <div className="stat-strip">
            <div>
              <div className="l">Partidas</div>
              <div className="v">{game.plays}</div>
            </div>
            <div>
              <div className="l">Mejor global</div>
              <div
                className="v"
                style={{
                  color: "var(--magenta)",
                  textShadow: "0 0 6px rgba(255,0,110,0.5)",
                }}
              >
                {playable ? (
                  <Suspense fallback="…">
                    <RealBest gameId={game.id} />
                  </Suspense>
                ) : (
                  game.best.toLocaleString("es-ES")
                )}
              </div>
            </div>
            <div>
              <div className="l">Dificultad</div>
              <div
                className="v"
                style={{
                  color: "var(--yellow)",
                  textShadow: "0 0 6px rgba(245,255,0,0.5)",
                }}
              >
                ★ ★ ★ ☆ ☆
              </div>
            </div>
          </div>
          <div className="detail-actions">
            <Link className="btn xl pulse" href={`/juegos/${game.id}/jugar`}>
              ▶ JUGAR AHORA
            </Link>
            <Link className="btn ghost lg" href="/biblioteca">
              VOLVER AL VAULT
            </Link>
          </div>
        </div>
      </div>
      <aside>
        <div className="leaderboard">
          <h3>MEJORES PUNTUACIONES</h3>
          {playable ? (
            <Suspense fallback={<LeaderboardLoading />}>
              <RealLeaderboard gameId={game.id} />
            </Suspense>
          ) : (
            <LeaderboardRows rows={scores} />
          )}
        </div>
      </aside>
    </div>
  );
}
