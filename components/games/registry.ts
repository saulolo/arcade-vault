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
  // Entrada táctil: solo la usan los juegos con entry.touch.
  press?(code: string, repeat?: boolean): void;
  release?(code: string): void;
  moveBy?(dx: number): void; // dx en px del canvas
};
export type TouchButton = {
  code: string; // tecla equivalente: "ArrowLeft", "Space"…
  label: string; // glifo o texto visible
  action: string; // aria-label: "Rotar a la izquierda"
  side: "left" | "right";
  repeat?: { delay: number; interval: number }; // ms; ausente = una vez por toque
};
export type TouchScheme =
  | { kind: "buttons"; buttons: TouchButton[] }
  | { kind: "drag"; hint: string }
  | { kind: "swipe"; hint: string };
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
  touch?: TouchScheme; // ausente = "REQUIERE TECLADO" en pointer: coarse
};
// id de juego → entrada jugable. Los ids ausentes usan el jugador simulado.
export const PLAYABLE: Record<string, PlayableEntry> = {
  meteoro: {
    component: MeteoroGame,
    skins: true,
    touch: {
      kind: "buttons",
      buttons: [
        {
          code: "ArrowLeft",
          label: "←",
          action: "Rotar a la izquierda",
          side: "left",
        },
        {
          code: "ArrowRight",
          label: "→",
          action: "Rotar a la derecha",
          side: "left",
        },
        { code: "ArrowUp", label: "▲", action: "Propulsar", side: "right" },
        {
          code: "Space",
          label: "●",
          action: "Disparar",
          side: "right",
          repeat: { delay: 50, interval: 50 },
        },
      ],
    },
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
    touch: {
      kind: "buttons",
      buttons: [
        {
          code: "ArrowLeft",
          label: "←",
          action: "Mover a la izquierda",
          side: "left",
          repeat: { delay: 170, interval: 50 },
        },
        {
          code: "ArrowRight",
          label: "→",
          action: "Mover a la derecha",
          side: "left",
          repeat: { delay: 170, interval: 50 },
        },
        {
          code: "ArrowDown",
          label: "↓",
          action: "Bajar más rápido",
          side: "left",
          repeat: { delay: 170, interval: 50 },
        },
        { code: "ArrowUp", label: "↻", action: "Rotar", side: "right" },
        {
          code: "Space",
          label: "⤓",
          action: "Caída instantánea",
          side: "right",
        },
      ],
    },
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
    touch: { kind: "drag", hint: "Desliza el dedo para mover la paleta" },
    controls: [{ keys: ["←", "→", "RATÓN"], action: "Mover la paleta" }],
    initialStats: { score: 0, lives: 3, level: 1 },
    maxLives: 3,
  },
  serpentina: {
    component: SerpentinaGame,
    skins: true,
    touch: { kind: "swipe", hint: "Desliza el dedo para girar" },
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
