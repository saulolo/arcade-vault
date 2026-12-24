"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Game } from "@/lib/games";
import { useSession } from "@/lib/session";
import {
  PLAYABLE,
  type PadControl,
  type PlayableGameHandle,
  type PlayableStats,
  type TouchScheme,
} from "@/components/games/registry";
import TouchControls from "@/components/games/TouchControls";
import { submitScore } from "@/lib/leaderboard/client";
import { DEFAULT_SKIN, SKINS, useSkin } from "@/lib/skins";
const SCORES_KEY = "av_scores";
const NAME_MAX = 16;
type SaveState = "idle" | "saving" | "error" | "saved";
const LIVES = 3;
const POINTS_PER_LEVEL = 2500;
const NO_STATS: PlayableStats = { score: 0 };
function saveScore(entry: { game: string; score: number; name: string }) {
  try {
    const all = JSON.parse(localStorage.getItem(SCORES_KEY) || "[]");
    all.push({ ...entry, at: Date.now() });
    localStorage.setItem(SCORES_KEY, JSON.stringify(all));
  } catch {
    // localStorage bloqueado o JSON inválido: no se persiste.
  }
}
// true en dispositivos táctiles sin puntero fino (sin teclado físico previsible).
const COARSE_QUERY = "(pointer: coarse)";
function subscribeCoarse(cb: () => void) {
  const mq = window.matchMedia(COARSE_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function useCoarsePointer() {
  return useSyncExternalStore(
    subscribeCoarse,
    () => window.matchMedia(COARSE_QUERY).matches,
    () => false,
  );
}
const PAD_LABELS: Record<PadControl, string> = {
  up: "↑",
  down: "↓",
  left: "←",
  right: "→",
  a: "A",
  b: "B",
};
// Una fila por acción: los controles que hacen lo mismo comparten fila.
function padRows({ pad }: TouchScheme) {
  const rows = new Map<string, string[]>();
  for (const control of Object.keys(PAD_LABELS) as PadControl[]) {
    const action = pad[control]?.action;
    if (!action) continue;
    rows.set(action, [...(rows.get(action) ?? []), PAD_LABELS[control]]);
  }
  return [...rows];
}
function blurActive() {
  if (document.activeElement instanceof HTMLElement)
    document.activeElement.blur();
}
export default function GamePlayer({ game }: { game: Game }) {
  const { user } = useSession();
  const entry = PLAYABLE[game.id];
  const Playable = entry?.component;
  const isReal = entry !== undefined;
  const initialStats = entry?.initialStats ?? NO_STATS;
  const [score, setScore] = useState(0);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [typedName, setTypedName] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const saveAttempt = useRef(0);
  // Solo juego real
  const gameRef = useRef<PlayableGameHandle>(null);
  const [started, setStarted] = useState(false);
  const [stats, setStats] = useState<PlayableStats>(initialStats);
  const [finalScore, setFinalScore] = useState(0);
  const coarse = useCoarsePointer();
  // Modo táctil: puntero grueso en un juego que declara controles táctiles.
  const touch = coarse ? entry?.touch : undefined;
  const isTouch = touch !== undefined;
  const [chosenSkin, setSkin] = useSkin();
  const hasSkins = entry?.skins === true;
  const skin = hasSkins ? chosenSkin : DEFAULT_SKIN;
  const name = typedName ?? user?.name ?? "INVITADO";
  const shownScore = isReal ? stats.score : score;
  const level = isReal ? stats.level : 1 + Math.floor(score / POINTS_PER_LEVEL);
  const lives = isReal ? stats.lives : LIVES;
  const maxLives = isReal ? (entry.maxLives ?? lives ?? 0) : LIVES;
  const extras = isReal ? (stats.extras ?? []) : [];
  const modalScore = isReal ? finalScore : score;
  // Simulación (juegos sin motor real)
  useEffect(() => {
    if (isReal || over || paused) return;
    const t = setInterval(
      () => setScore((s) => s + Math.floor(10 + Math.random() * 90)),
      220,
    );
    return () => clearInterval(t);
  }, [isReal, over, paused]);
  // Next conserva el estado de la ruta al salir y volver (Activity), pero el motor
  // se destruye al ocultarse y vuelve en reposo: reiniciamos a la pantalla de inicio.
  useEffect(() => {
    if (!isReal) return;
    const attempts = saveAttempt; // contador, no un nodo del DOM
    return () => {
      setStarted(false);
      setPaused(false);
      setOver(false);
      setSaveState("idle");
      attempts.current++; // invalida un guardado en curso
      setStats(initialStats);
    };
  }, [isReal, initialStats]);
  const startReal = () => {
    blurActive();
    setStats(initialStats);
    setPaused(false);
    setStarted(true);
    gameRef.current?.start();
  };
  // Modo inmersivo: sin scroll de página. Se retira en el cleanup porque Next
  // conserva la ruta oculta (Activity) y afectaría a otras páginas.
  useEffect(() => {
    if (!isTouch) return;
    const root = document.documentElement;
    root.classList.add("immersive-lock");
    return () => root.classList.remove("immersive-lock");
  }, [isTouch]);
  // Pausa automática en táctil: al girar el dispositivo o al ocultarse la página.
  // Solo con la partida en curso: con el modal abierto, el teclado virtual de
  // Android puede cambiar la orientación detectada.
  useEffect(() => {
    if (!isTouch || !started || over) return;
    const pause = () => setPaused(true);
    const onVisibility = () => {
      if (document.hidden) pause();
    };
    const orientation = window.matchMedia("(orientation: portrait)");
    orientation.addEventListener("change", pause);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      orientation.removeEventListener("change", pause);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [isTouch, started, over]);
  // Pantalla de inicio: Espacio arranca la partida.
  useEffect(() => {
    if (!isReal || started || (coarse && !isTouch)) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      const t = e.target;
      if (
        t instanceof HTMLElement &&
        (t.tagName === "INPUT" || t.tagName === "TEXTAREA")
      )
        return;
      e.preventDefault();
      startReal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const finish = () => {
    if (isReal) setFinalScore(gameRef.current?.end() ?? stats.score);
    setPaused(false);
    setOver(true);
  };
  const onGameOver = (s: number) => {
    setFinalScore(s);
    setPaused(false);
    setOver(true);
  };
  const restart = () => {
    setScore(0);
    setPaused(false);
    setOver(false);
    setSaveState("idle");
    saveAttempt.current++;
    if (isReal) startReal();
  };
  // Jugables: Supabase (sin pasar por av_scores). Simulados: av_scores como antes.
  const save = async () => {
    if (!isReal) {
      saveScore({ game: game.id, score: modalScore, name });
      setSaveState("saved");
      return;
    }
    if (saveState === "saving") return;
    setSaveState("saving");
    const attempt = ++saveAttempt.current;
    const { ok } = await submitScore({
      gameId: game.id,
      name,
      score: modalScore,
    });
    // Si se reinició la partida mientras guardaba, el resultado ya no aplica.
    if (attempt !== saveAttempt.current) return;
    setSaveState(ok ? "saved" : "error");
  };
  const playing = !isReal || (started && !over);
  return (
    <div
      className={isTouch ? "av-player immersive" : "av-player fade-in"}
      onContextMenu={(e) => {
        // Una pulsación larga no debe abrir el menú (salvo en las iniciales).
        if (isTouch && !(e.target instanceof HTMLInputElement))
          e.preventDefault();
      }}
    >
      <div className="player-hud">
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div className="hud-stat player">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{shownScore.toLocaleString("es-ES")}</div>
          </div>
          {lives !== undefined && (
            <div className="hud-stat lives">
              <div className="l">Vidas</div>
              <div className="v" aria-label={`${lives} de ${maxLives} vidas`}>
                {"♥ ".repeat(lives)}
                <span className="lost">{"♡ ".repeat(maxLives - lives)}</span>
              </div>
            </div>
          )}
          {level !== undefined && (
            <div className="hud-stat level">
              <div className="l">Nivel</div>
              <div className="v">{String(level).padStart(2, "0")}</div>
            </div>
          )}
          {extras.map((x) => (
            <div className="hud-stat power" aria-live="polite" key={x.key}>
              <div className="l">{x.label}</div>
              <div className="v">{x.value}</div>
            </div>
          ))}
        </div>
        <div className="hud-actions">
          <button
            className="btn yellow"
            disabled={!playing}
            onClick={(e) => {
              if (isReal) e.currentTarget.blur();
              setPaused((p) => !p);
            }}
          >
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button className="btn magenta" disabled={!playing} onClick={finish}>
            FIN
          </button>
          <Link className="btn ghost" href={`/juegos/${game.id}`}>
            SALIR
          </Link>
        </div>
      </div>
      {hasSkins && !(isTouch && started) && (
        <div className="skin-picker" role="group" aria-label="Tema del juego">
          <span className="skin-label">TEMA</span>
          {SKINS.map((s) => (
            <button
              key={s.id}
              type="button"
              className="skin-opt"
              data-skin={s.id}
              aria-pressed={skin === s.id}
              onClick={(e) => {
                // Fuera de foco: Espacio y flechas siguen siendo del juego.
                e.currentTarget.blur();
                setSkin(s.id);
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
      <div className="crt-slot">
        <div className="crt">
          <div className="crt-screen">
            {isReal ? (
              <Playable
                ref={gameRef}
                paused={paused}
                skin={skin}
                onStats={setStats}
                onGameOver={onGameOver}
              />
            ) : (
              <div className="game-arena">
                <div className="grid-floor"></div>
                <div className="enemy e1"></div>
                <div className="enemy e2"></div>
                <div className="enemy e3"></div>
                <div className="player-ship"></div>
              </div>
            )}
            {isReal && !started && (
              <div className="crt-content start-screen">
                {touch ? (
                  <button
                    type="button"
                    className="start-hit"
                    onClick={startReal}
                  >
                    <span className="pixel start-cta">TOCA PARA EMPEZAR</span>
                    <span className="controls">
                      {padRows(touch).map(([action, keys]) => (
                        <span className="control-row" key={action}>
                          <span className="control-keys">
                            {keys.map((k) => (
                              <kbd key={k} className="keycap">
                                {k}
                              </kbd>
                            ))}
                          </span>
                          <span className="control-action">{action}</span>
                        </span>
                      ))}
                    </span>
                    {touch.gesture && (
                      <span className="control-action">
                        {touch.gesture.hint}
                      </span>
                    )}
                  </button>
                ) : coarse ? (
                  <div className="needs-keyboard">
                    <div className="pixel">REQUIERE TECLADO</div>
                    <p>
                      Este juego se controla con flechas y barra espaciadora.
                      Ábrelo en un ordenador con teclado.
                    </p>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="start-hit"
                    onClick={startReal}
                  >
                    <span className="pixel start-cta">PULSA ESPACIO</span>
                    <span className="start-sub">o haz clic en la pantalla</span>
                    <span className="controls">
                      {entry.controls.map((c) => (
                        <span className="control-row" key={c.action}>
                          <span className="control-keys">
                            {c.keys.map((k) => (
                              <kbd key={k} className="keycap">
                                {k}
                              </kbd>
                            ))}
                          </span>
                          <span className="control-action">{c.action}</span>
                        </span>
                      ))}
                    </span>
                  </button>
                )}
              </div>
            )}
            {paused && (
              <div
                className="crt-content"
                style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}
              >
                <div>
                  <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                    EN PAUSA
                  </div>
                  <div
                    className="mono"
                    style={{
                      fontSize: 11,
                      color: "var(--ink-dim)",
                      marginTop: 10,
                      letterSpacing: "0.16em",
                    }}
                  >
                    PULSA REANUDAR PARA CONTINUAR
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="crt-bottom">
            <span className="led">SEÑAL OK</span>
            <span>{game.title} · CRT-83 · 60 HZ</span>
            <span>CARGA · 1MB</span>
          </div>
        </div>
      </div>
      {touch && (
        <TouchControls
          scheme={touch}
          handle={gameRef}
          active={started && !over && !paused}
        />
      )}
      {over && (
        <div className="modal-bd">
          <div className="modal">
            <h2>FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{modalScore.toLocaleString("es-ES")}</div>
            {saveState !== "saved" ? (
              <>
                <div className="input-row">
                  <input
                    value={name}
                    maxLength={NAME_MAX}
                    disabled={saveState === "saving"}
                    onChange={(e) =>
                      setTypedName(
                        e.target.value.toUpperCase().slice(0, NAME_MAX),
                      )
                    }
                    placeholder="TUS INICIALES"
                  />
                  <button
                    className="btn yellow"
                    disabled={saveState === "saving"}
                    onClick={save}
                  >
                    {saveState === "saving"
                      ? "GUARDANDO…"
                      : saveState === "error"
                        ? "REINTENTAR"
                        : "GUARDAR PUNTUACIÓN"}
                  </button>
                </div>
                {saveState === "error" && (
                  <div className="save-error" role="alert">
                    ▸ SIN SEÑAL · NO SE PUDO GUARDAR
                  </div>
                )}
              </>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            <div className="actions">
              <button className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link className="btn magenta" href="/biblioteca">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
