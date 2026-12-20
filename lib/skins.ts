"use client";
import { useCallback, useSyncExternalStore } from "react";
// Skins globales de los juegos reales: la elección vale para todos.
export type SkinId = "clasico" | "neon" | "retro";
export const SKINS: readonly { id: SkinId; label: string }[] = [
  { id: "clasico", label: "CLÁSICO" },
  { id: "neon", label: "NEÓN" },
  { id: "retro", label: "RETRO" },
];
export const DEFAULT_SKIN: SkinId = "clasico";
const SKIN_KEY = "av_skin";
const listeners = new Set<() => void>();
// Si localStorage está bloqueado, la elección vive solo en memoria.
let memorySkin: SkinId | null = null;
export function isSkinId(value: unknown): value is SkinId {
  return SKINS.some((s) => s.id === value);
}
function readSkin(): SkinId {
  try {
    const stored = localStorage.getItem(SKIN_KEY);
    if (stored !== null) return isSkinId(stored) ? stored : DEFAULT_SKIN;
  } catch {
    // localStorage no disponible: se usa la memoria.
  }
  return memorySkin ?? DEFAULT_SKIN;
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb); // cambios en otras pestañas
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
function writeSkin(skin: SkinId) {
  memorySkin = skin;
  try {
    localStorage.setItem(SKIN_KEY, skin);
  } catch {
    // Sin persistencia: queda la memoria.
  }
  for (const cb of listeners) cb();
}
// Skin elegido + setter. En servidor (y en la hidratación) siempre "clasico".
export function useSkin(): [SkinId, (skin: SkinId) => void] {
  const skin = useSyncExternalStore(subscribe, readSkin, () => DEFAULT_SKIN);
  const setSkin = useCallback((next: SkinId) => writeSkin(next), []);
  return [skin, setSkin];
}
