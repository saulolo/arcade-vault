import type { ComponentType, Ref } from "react";
import type { SkinId } from "@/lib/skins";
import BloqueBusterGame from "./BloqueBusterGame";
import CaidaGame from "./CaidaGame";
import MeteoroGame from "./MeteoroGame";
import SerpentinaGame from "./SerpentinaGame";
// Control imperativo que GamePlayer usa sobre el juego real.
export type PlayableGameHandle = {
  start(): void; // nueva partida
  end(): number; // termina la partida y devuelve la puntuación
};
// Stats genéricos del HUD: cada juego traduce los de su motor a esta forma.
export type PlayableStats = {
  score: number;
  lives?: number; // omitido en juegos sin vidas: el HUD oculta los corazones
  level?: number; // omitido si el juego no tiene niveles
  extras?: { key: string; label: string; value: string }[]; // stats propios ya formateados
};
export type PlayableGameProps = {
  paused: boolean;
  skin: SkinId; // los juegos sin skins (entry.skins ausente) lo ignoran
  onStats: (stats: PlayableStats) => void;
  onGameOver: (finalScore: number) => void;
  ref?: Ref<PlayableGameHandle>;
};
export type PlayableEntry = {
  component: ComponentType<PlayableGameProps>;
  controls: { keys: string[]; action: string }[]; // tabla de "PULSA ESPACIO"
  initialStats: PlayableStats; // HUD antes del primer onStats y al reiniciar
  maxLives?: number; // total de corazones
  // true si el motor implementa setSkin con paletas clasico/neon/retro.
  // GamePlayer solo muestra el selector de skin en estos juegos.
  skins?: true;
};
// id de juego → entrada jugable. Los ids ausentes usan el jugador simulado.
export const PLAYABLE: Record<string, PlayableEntry> = {
  meteoro: {
    component: MeteoroGame,
    skins: true,
    controls: [
      { keys: ["←", "→"], action: "Rotar la nave" },
      { keys: ["↑"], action: "Propulsar" },
      { keys: ["ESPACIO"], action: "Disparar" },
    ],
    initialStats: { score: 0, lives: 3, level: 1 },
    maxLives: 3,
  },
  caida: {
    component: CaidaGame,
    controls: [
      { keys: ["←", "→"], action: "Mover la pieza" },
      { keys: ["↑", "X"], action: "Rotar" },
      { keys: ["↓"], action: "Bajar más rápido" },
      { keys: ["ESPACIO"], action: "Caída instantánea" },
    ],
    initialStats: {
      score: 0,
      level: 1,
      extras: [{ key: "lineas", label: "Líneas", value: "0" }],
    },
  },
  "bloque-buster": {
    component: BloqueBusterGame,
    skins: true,
    controls: [{ keys: ["←", "→", "RATÓN"], action: "Mover la paleta" }],
    initialStats: { score: 0, lives: 3, level: 1 },
    maxLives: 3,
  },
  serpentina: {
    component: SerpentinaGame,
    skins: true,
    controls: [
      { keys: ["←", "↑", "→", "↓"], action: "Girar" },
      { keys: ["W", "A", "S", "D"], action: "Girar (alternativa)" },
    ],
    initialStats: {
      score: 0,
      level: 1,
      extras: [{ key: "frutas", label: "Frutas", value: "0" }],
    },
  },
};
export function isPlayable(id: string): boolean {
  return Object.hasOwn(PLAYABLE, id);
}
