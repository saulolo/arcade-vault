"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { GAMES, getGame } from "@/lib/games";
import type { LeaderResult } from "@/lib/leaderboard/server";
import { seededScores } from "@/lib/scores";
import { useSession } from "@/lib/session";
const fmt = (n: number) => n.toLocaleString("es-ES");
const GLOBAL = "global";
type Row = {
  rank: number;
  name: string;
  score: number;
  date: string;
  gameId?: string;
};
type HallOfFameProps = {
  global: LeaderResult;
  byGame: Record<string, LeaderResult>; // solo ids de PLAYABLE
};
function PodiumSlot({
  row,
  place,
}: {
  row: Row | undefined;
  place: "gold" | "silver" | "bronze";
}) {
  const num = place === "gold" ? "01" : place === "silver" ? "02" : "03";
  const gold = place === "gold";
  return (
    <div className={`podium-slot ${place}` + (row ? "" : " vacant")}>
      {gold && (
        <div
          className="pixel"
          style={{ fontSize: 9, color: "var(--gold)", letterSpacing: "0.18em" }}
        >
          CAMPEÓN
        </div>
      )}
      <div
        className="rank-num"
        style={gold ? { fontSize: 36, marginTop: 4 } : undefined}
      >
        {num}
      </div>
      <div className="name">{row?.name ?? "---"}</div>
      <div className="score" style={gold ? { fontSize: 20 } : undefined}>
        {row ? fmt(row.score) : "---"}
      </div>
      <div className="date">{row?.date ?? "--/--/----"}</div>
    </div>
  );
}
export default function HallOfFame({ global, byGame }: HallOfFameProps) {
  const { user } = useSession();
  const [tab, setTab] = useState<string>(GLOBAL);
  const isGlobal = tab === GLOBAL;
  const real: LeaderResult | undefined = isGlobal ? global : byGame[tab];
  const playableIds = Object.keys(byGame);
  // En GLOBAL el botón JUGAR lleva al primer juego jugable (METEORO).
  const playHref = `/juegos/${isGlobal ? playableIds[0] : tab}/jugar`;
  const simulated = useMemo(() => seededScores(tab.length * 23 + 7, 12), [tab]);
  const rows: Row[] = real ? (real.ok ? real.rows : []) : simulated;
  const game = getGame(tab);
  const youRank = Math.floor(8 + (tab.length % 4));
  const youScore = (rows[5]?.score ?? 0) - 2400;
  return (
    <>
      <div className="hall-tabs" role="tablist">
        <button
          role="tab"
          aria-selected={isGlobal}
          className={"chip chip-global" + (isGlobal ? " active" : "")}
          onClick={() => setTab(GLOBAL)}
        >
          GLOBAL
        </button>
        {GAMES.map((g) => (
          <button
            key={g.id}
            role="tab"
            aria-selected={tab === g.id}
            className={"chip" + (tab === g.id ? " active" : "")}
            onClick={() => setTab(g.id)}
          >
            {g.title}
          </button>
        ))}
      </div>
      {real && !real.ok ? (
        <div className="hall-status error" role="alert">
          <div className="hall-status-title">SIN SEÑAL</div>
          <p>
            No se pudo leer el marcador. Recarga la página para intentarlo de
            nuevo.
          </p>
        </div>
      ) : (
        <>
          <div className="podium">
            <PodiumSlot row={rows[1]} place="silver" />
            <PodiumSlot row={rows[0]} place="gold" />
            <PodiumSlot row={rows[2]} place="bronze" />
          </div>
          {rows.length === 0 ? (
            <div className="hall-status empty">
              <div className="hall-status-title">SÉ EL PRIMERO</div>
              <p>Nadie ha dejado su marca en este marcador todavía.</p>
              <Link className="btn yellow" href={playHref}>
                JUGAR
              </Link>
            </div>
          ) : (
            <div className={"hall-table" + (isGlobal ? " global" : "")}>
              <div className="th">
                <div>RANGO</div>
                <div>JUGADOR</div>
                {isGlobal && <div>JUEGO</div>}
                <div>PUNTUACIÓN</div>
                <div>FECHA</div>
              </div>
              {rows.map((r, i) => {
                const rowGame = r.gameId ? getGame(r.gameId) : undefined;
                return (
                  <div
                    key={r.rank + r.name}
                    className={
                      "tr" +
                      (i === 0
                        ? " top1"
                        : i === 1
                          ? " top2"
                          : i === 2
                            ? " top3"
                            : "")
                    }
                    style={{ animationDelay: `${i * 50}ms` }}
                  >
                    <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
                    <div className="pl">{r.name}</div>
                    {isGlobal && (
                      <div
                        className="gm"
                        style={{ color: `var(--${rowGame?.color ?? "ink"})` }}
                      >
                        {rowGame?.title ?? r.gameId}
                      </div>
                    )}
                    <div className="sc">{fmt(r.score)}</div>
                    <div className="dt">{r.date}</div>
                  </div>
                );
              })}
              {/* Sin auth real no existe "tu" marca: solo en pestañas simuladas. */}
              {user && !real && game && (
                <>
                  <div className="tr you-label">
                    ▸ TU MEJOR MARCA EN {game.title}
                  </div>
                  <div
                    className="tr you"
                    style={{ animationDelay: `${rows.length * 50 + 50}ms` }}
                  >
                    <div className="rk" style={{ color: "var(--yellow)" }}>
                      #{String(youRank).padStart(2, "0")}
                    </div>
                    <div className="pl" style={{ color: "var(--yellow)" }}>
                      {user.name}
                    </div>
                    <div
                      className="sc"
                      style={{
                        color: "var(--yellow)",
                        textShadow: "0 0 6px rgba(245,255,0,0.5)",
                      }}
                    >
                      {fmt(youScore || 9999)}
                    </div>
                    <div className="dt">11/05/2026</div>
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}
