// Paletas de BLOQUE BUSTER por skin. Record<SkinId, …>: olvidar un skin rompe tsc.
// Todo color y efecto que dibuja el motor sale de aquí.
import type { SkinId } from "@/lib/skins";
import type { BlockColor } from "./levels";
// Relleno del bloque. "glass": relleno translúcido + borde luminoso (clasico/neon).
// El resto son tramas planas para paletas limitadas (retro): distinguen filas
// que comparten tono.
export type BlockPattern =
  "glass" | "solid" | "hollow" | "hstripes" | "vstripes" | "checker" | "dots";
export type BlockStyle = { color: string; pattern: BlockPattern };
export type BloqueBusterPalette = {
  bg: string;
  wall: { color: string; width: number; glow: number }; // decoración
  block: {
    inset: number; // margen del bloque dentro de su celda
    lineWidth: number; // borde en "glass" y "hollow"
    fillAlpha: number; // relleno translúcido de "glass"
    glow: number; // shadowBlur del borde; 0 = plano
    core: string | null; // filamento interior (tubo de neón)
  };
  blocks: Record<BlockColor, BlockStyle>;
  flash: string; // destello al romper un bloque
  paddle: { body: string; tips: string; glow: number };
  ball: { halo: string; core: string; glow: number; shape: "round" | "square" };
};
export const BLOQUE_BUSTER_SKINS: Record<SkinId, BloqueBusterPalette> = {
  // Aspecto original (SPEC 07): bloques de cristal con borde neón, paleta de la web.
  clasico: {
    bg: "#0a0a0f",
    wall: { color: "rgba(0, 245, 255, 0.45)", width: 2, glow: 0 },
    block: { inset: 3, lineWidth: 2, fillAlpha: 0.28, glow: 8, core: null },
    blocks: {
      red: { color: "#ff3b3b", pattern: "glass" },
      yellow: { color: "#f5ff00", pattern: "glass" },
      cyan: { color: "#00f5ff", pattern: "glass" },
      magenta: { color: "#ff006e", pattern: "glass" },
      hotpink: { color: "#ff5fd2", pattern: "glass" },
      green: { color: "#00ff88", pattern: "glass" },
      gray: { color: "#9aa5c4", pattern: "glass" },
    },
    flash: "#ffffff",
    paddle: { body: "#00f5ff", tips: "#ff006e", glow: 14 },
    ball: { halo: "#00f5ff", core: "#ffffff", glow: 18, shape: "round" },
  },
  // Tubos de neón sobre negro puro: borde grueso, filamento blanco, glow fuerte.
  neon: {
    bg: "#000000",
    wall: { color: "rgba(176, 38, 255, 0.85)", width: 3, glow: 16 },
    block: {
      inset: 5,
      lineWidth: 3,
      fillAlpha: 0.14,
      glow: 20,
      core: "rgba(255, 255, 255, 0.75)",
    },
    blocks: {
      red: { color: "#ff2a2a", pattern: "glass" },
      yellow: { color: "#ffe600", pattern: "glass" },
      cyan: { color: "#00e5ff", pattern: "glass" },
      magenta: { color: "#b026ff", pattern: "glass" },
      hotpink: { color: "#ff3cac", pattern: "glass" },
      green: { color: "#39ff14", pattern: "glass" },
      gray: { color: "#c8c8ff", pattern: "glass" },
    },
    flash: "#ffffff",
    paddle: { body: "#ff2bd6", tips: "#00f0ff", glow: 24 },
    ball: { halo: "#fff27a", core: "#ffffff", glow: 28, shape: "round" },
  },
  // Monitor de fósforo verde: 3 tonos, tramas 8-bit, sin glow ni alfa.
  // Tono (brillante / medio / tenue) + trama distinguen las 7 filas.
  retro: {
    bg: "#03140a",
    wall: { color: "#0f5a26", width: 4, glow: 0 },
    block: { inset: 3, lineWidth: 3, fillAlpha: 1, glow: 0, core: null },
    blocks: {
      red: { color: "#d8ffd8", pattern: "solid" },
      yellow: { color: "#2fd15a", pattern: "hstripes" },
      cyan: { color: "#d8ffd8", pattern: "hollow" },
      magenta: { color: "#2fd15a", pattern: "checker" },
      hotpink: { color: "#d8ffd8", pattern: "vstripes" },
      green: { color: "#2fd15a", pattern: "dots" },
      gray: { color: "#1d9a40", pattern: "solid" },
    },
    flash: "#d8ffd8",
    paddle: { body: "#d8ffd8", tips: "#2fd15a", glow: 0 },
    ball: { halo: "#d8ffd8", core: "#d8ffd8", glow: 0, shape: "square" },
  },
};
