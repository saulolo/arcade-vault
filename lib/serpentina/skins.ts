// Paletas de SERPENTINA por skin. Record<SkinId, …>: olvidar un skin rompe tsc.
// Todo color y efecto que dibuja el motor sale de aquí.
import type { SkinId } from "@/lib/skins";
export type Rgb = readonly [number, number, number];
export type FruitStyle =
  // Atlas original (arte de terceros); círculo de respaldo mientras carga.
  | { kind: "sprite"; fallback: string }
  // Anillo luminoso con núcleo, dibujado con formas de canvas.
  | { kind: "ring"; color: string; core: string; glow: number }
  // Silueta 8-bit hecha de bloques de 4 px, sin sprite.
  | { kind: "pixel"; color: string; stem: string };
export type SerpentinaPalette = {
  bg: Rgb;
  grid: { kind: "lines" | "dots"; color: string }; // decoración
  snake: Rgb; // cabeza; la cola se mezcla hacia bg
  tailShade: number; // intensidad de la punta de la cola (cabeza = 1)
  shadeSteps: number; // 0 = degradado continuo; n = n tonos (paleta limitada)
  glow: number; // shadowBlur del cuerpo; 0 = plano
  joined: boolean; // tubo continuo (true) o casillas sueltas (false)
  inset: number; // margen del cuerpo dentro de la celda
  radius: number;
  core: { color: Rgb; inset: number } | null; // núcleo incandescente
  eye: string;
  eyeShape: "round" | "square";
  fruit: FruitStyle;
};
export const SERPENTINA_SKINS: Record<SkinId, SerpentinaPalette> = {
  // Aspecto original (SPEC 08): tubo verde con glow sobre la paleta de la web.
  clasico: {
    bg: [10, 10, 15],
    grid: { kind: "lines", color: "rgba(0, 245, 255, 0.07)" },
    snake: [0, 255, 136],
    tailShade: 0.35,
    shadeSteps: 0,
    glow: 12,
    joined: true,
    inset: 4,
    radius: 10,
    core: null,
    eye: "#0a0a0f",
    eyeShape: "round",
    fruit: { kind: "sprite", fallback: "#ff006e" },
  },
  // Tubo de neón rosa con filamento blanco, glow fuerte sobre negro puro.
  neon: {
    bg: [0, 0, 0],
    grid: { kind: "lines", color: "rgba(150, 70, 255, 0.16)" },
    snake: [255, 43, 214],
    tailShade: 0.7,
    shadeSteps: 0,
    glow: 26,
    joined: true,
    inset: 6,
    radius: 14,
    core: { color: [255, 217, 246], inset: 13 },
    eye: "#000000",
    eyeShape: "round",
    fruit: { kind: "ring", color: "#00f0ff", core: "#e6fdff", glow: 22 },
  },
  // Monitor de fósforo ámbar: casillas planas, 4 tonos, sin glow.
  retro: {
    bg: [20, 12, 2],
    grid: { kind: "dots", color: "rgba(255, 176, 0, 0.22)" },
    snake: [255, 176, 0],
    tailShade: 0.5,
    shadeSteps: 4,
    glow: 0,
    joined: false,
    inset: 3,
    radius: 0,
    core: null,
    eye: "#140c02",
    eyeShape: "square",
    fruit: { kind: "pixel", color: "#fff0c8", stem: "#b36b00" },
  },
};
