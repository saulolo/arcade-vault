"use client";
import { useEffect, useRef, type PointerEvent, type RefObject } from "react";
import type { PadControl, PlayableGameHandle, TouchScheme } from "./registry";
type Held = {
  pointerId: number;
  el: HTMLElement;
  code: string;
  timer?: number;
};
type Gesture = { pointerId: number; x: number; y: number }; // origen actual
const CANVAS_WIDTH = 800; // px lógicos de los motores
const SWIPE_THRESHOLD = 24; // px CSS
const DPAD: { control: PadControl; path: string }[] = [
  { control: "up", path: "M12 4 L20 16 L4 16 Z" },
  { control: "right", path: "M8 4 L20 12 L8 20 Z" },
  { control: "down", path: "M4 8 L20 8 L12 20 Z" },
  { control: "left", path: "M16 4 L16 20 L4 12 Z" },
];
const ACTIONS = ["b", "a"] as const; // orden visual: B a la izquierda de A
type Props = {
  scheme: TouchScheme;
  handle: RefObject<PlayableGameHandle | null>;
  active: boolean; // partida en curso y sin pausa
};
export default function TouchControls({ scheme, handle, active }: Props) {
  const held = useRef(new Map<PadControl, Held>());
  const release = (control: PadControl, pointerId?: number) => {
    const h = held.current.get(control);
    if (!h || (pointerId !== undefined && h.pointerId !== pointerId)) return;
    window.clearTimeout(h.timer); // vale también para el intervalo
    delete h.el.dataset.pressed;
    held.current.delete(control);
    // Dos controles pueden compartir tecla: se suelta cuando no queda ninguno.
    const stillHeld = [...held.current.values()].some((o) => o.code === h.code);
    if (!stillHeld) handle.current?.release?.(h.code);
  };
  const onDown = (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault(); // sin foco ni eventos de ratón emulados
    const el = e.currentTarget;
    const control = el.dataset.control as PadControl;
    const binding = scheme.pad[control];
    if (!binding || !active || held.current.has(control)) return;
    el.setPointerCapture(e.pointerId); // cada botón sigue su propio dedo
    el.dataset.pressed = "";
    const { code, repeat } = binding;
    const h: Held = { pointerId: e.pointerId, el, code };
    held.current.set(control, h);
    handle.current?.press?.(code);
    if (!repeat) return;
    const again = () => handle.current?.press?.(code, true);
    h.timer = window.setTimeout(() => {
      again();
      h.timer = window.setInterval(again, repeat.interval);
    }, repeat.delay);
  };
  const onEnd = (e: PointerEvent<HTMLButtonElement>) =>
    release(e.currentTarget.dataset.control as PadControl, e.pointerId);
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
    if (scheme.gesture?.kind === "drag") {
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
      for (const control of [...held.current.keys()]) release(control);
      gesture.current = null;
    };
  });
  useEffect(() => {
    if (!active) return;
    return () => releaseAll.current();
  }, [active]);
  const buttonProps = (control: PadControl) => {
    const binding = scheme.pad[control];
    return {
      type: "button" as const,
      "data-control": control,
      tabIndex: -1,
      "aria-label": binding?.action ?? control.toUpperCase(),
      "aria-disabled": !binding,
      onPointerDown: onDown,
      onPointerUp: onEnd,
      onPointerCancel: onEnd,
      onLostPointerCapture: onEnd,
    };
  };
  // La zona de gesto cubre todo lo que hay bajo el HUD, canvas incluido (así el
  // canvas no recibe ratón emulado). Solo existe con la partida en curso; los
  // botones activos del gamepad quedan por encima.
  return (
    <>
      {scheme.gesture && active && (
        <div
          className="touch-gesture"
          onPointerDown={onGestureStart}
          onPointerMove={onGestureMove}
          onPointerUp={onGestureEnd}
          onPointerCancel={onGestureEnd}
          onLostPointerCapture={onGestureEnd}
        />
      )}
      <div className="gamepad" role="group" aria-label="Gamepad">
        <div className="gp-dpad">
          {DPAD.map(({ control, path }) => (
            <button
              key={control}
              className={`dp dp-${control}`}
              {...buttonProps(control)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d={path} fill="currentColor" />
              </svg>
            </button>
          ))}
          <span className="dp-hub" aria-hidden="true">
            <span className="dp-gem" />
          </span>
        </div>
        <div className="gp-actions">
          {ACTIONS.map((control) => (
            <button
              key={control}
              className={`ab ${control}`}
              {...buttonProps(control)}
            >
              <span className="ab-ring" />
              <span className="ab-letter">{control.toUpperCase()}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
