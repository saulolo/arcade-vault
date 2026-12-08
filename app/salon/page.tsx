import Link from "next/link";
import { Suspense } from "react";
import HallOfFame from "@/components/HallOfFame";
import { PLAYABLE } from "@/components/games/registry";
import {
  getGameTop,
  getGlobalTop,
  type LeaderResult,
} from "@/lib/leaderboard/server";
// Lectura real (dinámica por cookies()): va dentro de <Suspense>.
async function HallOfFameData() {
  const ids = Object.keys(PLAYABLE);
  const [global, ...perGame] = await Promise.all([
    getGlobalTop(ids),
    ...ids.map((id) => getGameTop(id)),
  ]);
  const byGame: Record<string, LeaderResult> = Object.fromEntries(
    ids.map((id, i) => [id, perGame[i]]),
  );
  return <HallOfFame global={global} byGame={byGame} />;
}
export default function SalonPage() {
  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel" style={{ fontSize: 10 }}>
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>
      <Suspense
        fallback={
          <div className="hall-status loading" aria-live="polite">
            <div className="hall-status-title">SINTONIZANDO…</div>
          </div>
        }
      >
        <HallOfFameData />
      </Suspense>
      <div style={{ textAlign: "center", marginTop: 32 }}>
        <Link className="btn lg" href="/biblioteca">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
