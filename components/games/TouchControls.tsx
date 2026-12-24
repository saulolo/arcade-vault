"use client";
import { useEffect, useRef, type PointerEvent, type RefObject } from "react";
import type { PlayableGameHandle, TouchScheme } from "./registry";
type Held = { pointerId: number; el: HTMLElement; timer?: number };
type Gesture = { pointerId: number; x: number; y: number }; // origen actual
const CANVAS_WIDTH = 800; // px lógicos de los motores
const SWIPE_THRESHOLD = 24; // px CSS
type Props = {
  scheme: TouchScheme;
  handle: RefObject<PlayableGameHandle | null>;
  active: boolean; // partida en curso y sin pausa
};
export default function TouchControls({ scheme, handle, active }: Props) {
  const held = useRef(new Map<string, Held>());
  const release = (code: string, pointerId?: number) => {
    const h = held.current.get(code);
    if (!h || (pointerId !== undefined && h.pointerId !== pointerId)) return;
    window.clearTimeout(h.timer); // vale también para el intervalo
    delete h.el.dataset.pressed;
    held.current.delete(code);
    handle.current?.release?.(code);
  };
  const onDown = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault(); // sin foco ni eventos de ratón emulados
    const el = e.currentTarget;
    const button =
      scheme.kind === "buttons"
        ? scheme.buttons.find((b) => b.code === el.dataset.code)
        : undefined;
    if (!button || !active || held.current.has(button.code)) return;
    el.setPointerCapture(e.pointerId); // cada botón sigue su propio dedo
    el.dataset.pressed = "";
    const h: Held = { pointerId: e.pointerId, el };
    held.current.set(button.code, h);
    handle.current?.press?.(button.code);
    if (!button.repeat) return;
    const { delay, interval } = button.repeat;
    const again = () => handle.current?.press?.(button.code, true);
    h.timer = window.setTimeout(() => {
      again();
      h.timer = window.setInterval(again, interval);
    }, delay);
  };
  const onEnd = (e: PointerEvent<HTMLButtonElement>) =>
    release(e.currentTarget.dataset.code ?? "", e.pointerId);
  // Arrastre y swipe: un solo dedo manda.
  const gesture = useRef<Gesture | null>(null);
  const onGestureStart = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (gesture.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onGestureMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (scheme.kind === "drag") {
      // Relativo: la paleta recorre en pantalla lo mismo que el dedo.
      const canvas =
        e.currentTarget.parentElement?.querySelector(".game-canvas");
      const width = canvas?.getBoundingClientRect().width;
      if (!width) return;
      handle.current?.moveBy?.(dx * (CANVAS_WIDTH / width));
    } else {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_THRESHOLD) return;
      const horizontal = Math.abs(dx) > Math.abs(dy);
      handle.current?.press?.(
        horizontal
          ? dx > 0
            ? "ArrowRight"
            : "ArrowLeft"
          : dy > 0
            ? "ArrowDown"
            : "ArrowUp",
      );
    }
    // Nuevo origen: permite encadenar giros sin levantar el dedo.
    g.x = e.clientX;
    g.y = e.clientY;
  };
  const onGestureEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (gesture.current?.pointerId === e.pointerId) gesture.current = null;
  };
  // Pausa, fin y desmontaje sueltan todo y cancelan las repeticiones.
  const releaseAll = useRef(() => {});
  useEffect(() => {
    releaseAll.current = () => {
      for (const code of [...held.current.keys()]) release(code);
      gesture.current = null;
    };
  });
  useEffect(() => {
    if (!active) return;
    return () => releaseAll.current();
  }, [active]);
  // La zona de gesto cubre todo lo que hay bajo el HUD, canvas incluido (así el
  // canvas no recibe ratón emulado). Solo existe con la partida en curso.
  if (scheme.kind !== "buttons")
    return active ? (
      <div
        className="touch-gesture"
        onPointerDown={onGestureStart}
        onPointerMove={onGestureMove}
        onPointerUp={onGestureEnd}
        onPointerCancel={onGestureEnd}
        onLostPointerCapture={onGestureEnd}
      />
    ) : null;
  return (["left", "right"] as const).map((side) => (
    <div className={`touch-pad ${side}`} key={side}>
      {scheme.buttons
        .filter((b) => b.side === side)
        .map((b) => (
          <button
            key={b.code}
            type="button"
            className="touch-btn"
            data-code={b.code}
            tabIndex={-1}
            aria-label={b.action}
            onPointerDown={onDown}
            onPointerUp={onEnd}
            onPointerCancel={onEnd}
            onLostPointerCapture={onEnd}
          >
            {b.label}
          </button>
        ))}
    </div>
  ));
}
