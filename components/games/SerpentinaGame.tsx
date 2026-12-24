"use client";

import { useEffect, useImperativeHandle, useRef } from "react";
import {
  createSerpentinaEngine,
  type SerpentinaEngine,
  type SerpentinaStats,
} from "@/lib/serpentina/engine";
import type { PlayableGameProps, PlayableStats } from "./registry";

function toPlayableStats({ fruits, ...stats }: SerpentinaStats): PlayableStats {
  const value = String(fruits);
  return { ...stats, extras: [{ key: "frutas", label: "Frutas", value }] };
}

export default function SerpentinaGame({
  paused,
  skin,
  onStats,
  onGameOver,
  ref,
}: PlayableGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<SerpentinaEngine | null>(null);
  // Callbacks siempre frescos sin recrear el motor.
  const callbacksRef = useRef({ onStats, onGameOver });

  useEffect(() => {
    callbacksRef.current = { onStats, onGameOver };
  }, [onStats, onGameOver]);

  // El motor vive mientras el componente esté montado; destroy() es idempotente
  // (doble montaje de Strict Mode y navegación SPA no duplican loop ni listeners).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = createSerpentinaEngine(canvas, {
      onStats: (s) => callbacksRef.current.onStats(toPlayableStats(s)),
      onGameOver: (score) => callbacksRef.current.onGameOver(score),
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      if (engineRef.current === engine) engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (paused) engine.pause();
    else engine.resume();
  }, [paused]);

  // Cambiar de skin solo repinta: el motor no se recrea ni reinicia la partida.
  useEffect(() => {
    engineRef.current?.setSkin(skin);
  }, [skin]);

  useImperativeHandle(
    ref,
    () => ({
      start: () => engineRef.current?.start(),
      end: () => engineRef.current?.end() ?? 0,
      press: (code, repeat) => engineRef.current?.press(code, repeat),
      release: (code) => engineRef.current?.release(code),
    }),
    [],
  );

  return (
    <canvas ref={canvasRef} className="game-canvas" width={800} height={600} />
  );
}
