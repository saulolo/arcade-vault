// Paletas de METEORO por skin. Record<SkinId, …>: olvidar un skin rompe tsc.
// Todo color y efecto que dibuja el motor sale de aquí.
import type { SkinId } from "@/lib/skins";
// Trazo de una entidad: color, glow (shadowBlur; 0 = plano) y grosor.
export type Stroke = { color: string; glow: number; width: number };
export type MeteoroPalette = {
  bg: string;
  scanlines: string | null; // decoración: líneas horizontales cada 3 px
  lineJoin: CanvasLineJoin;
  // Filamento interior sobre nave y asteroides (tubo de neón); null = sin él.
  core: { ship: string; asteroid: string; width: number } | null;
  ship: Stroke;
  flame: string; // llama del propulsor (mismo grosor y glow que la nave)
  asteroid: Stroke;
  bullet: {
    color: string;
    glow: number;
    size: number;
    shape: "round" | "square";
  };
  powerUp: Stroke; // rombo y texto «3x»
  particleGlow: number; // las partículas usan el color de la nave o del asteroide
};
export const METEORO_SKINS: Record<SkinId, MeteoroPalette> = {
  // Aspecto original (SPEC 04): vectores neón de la paleta de la web.
  clasico: {
    bg: "#0a0a0f",
    scanlines: null,
    lineJoin: "round",
    core: null,
    ship: { color: "#00f5ff", glow: 12, width: 1.5 },
    flame: "#f5ff00",
    asteroid: { color: "#ff006e", glow: 10, width: 1.5 },
    bullet: { color: "#f5ff00", glow: 8, size: 2, shape: "round" },
    powerUp: { color: "#00ff88", glow: 12, width: 2 },
    particleGlow: 4,
  },
  // Tubos de neón con filamento blanco y glow fuerte sobre negro puro:
  // nave amarillo láser, meteoros violeta eléctrico, disparos rosa.
  neon: {
    bg: "#000000",
    scanlines: null,
    lineJoin: "round",
    core: { ship: "#fffbd1", asteroid: "#f1e3ff", width: 0.9 },
    ship: { color: "#ffe600", glow: 26, width: 2.6 },
    flame: "#ff2bd6",
    asteroid: { color: "#b44dff", glow: 22, width: 2.6 },
    bullet: { color: "#ff2bd6", glow: 18, size: 2.6, shape: "round" },
    powerUp: { color: "#00e5ff", glow: 24, width: 2.6 },
    particleGlow: 12,
  },
  // Monitor vectorial de fósforo verde: un solo tono en varias luminosidades,
  // esquinas en inglete, disparos cuadrados, sin glow y con scanlines.
  retro: {
    bg: "#020b04",
    scanlines: "rgba(57, 255, 90, 0.05)",
    lineJoin: "miter",
    core: null,
    ship: { color: "#b6ffb8", glow: 0, width: 2 },
    flame: "#6fe07a",
    asteroid: { color: "#3fbf52", glow: 0, width: 2 },
    bullet: { color: "#eaffea", glow: 0, size: 4, shape: "square" },
    powerUp: { color: "#8cff5a", glow: 0, width: 2 },
    particleGlow: 0,
  },
};
