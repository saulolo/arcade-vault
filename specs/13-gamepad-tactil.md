# SPEC 13 — Gamepad neón MK-II en el reproductor táctil

> **Status:** Aprobado
> **Depends on:** SPEC 12
> **Date:** 2026-12-24
> **Objective:** Sustituir los controles táctiles de los 4 juegos reales por un gamepad (D-pad + A/B) con la apariencia de `references/gamepad-assets`.

## Por qué existe esta spec

SPEC 12 hizo jugables los juegos en táctil con botones sueltos distintos en cada uno. La referencia `references/gamepad-assets/` (`gamepad.html` y `gamepad-neon.png`) define un gamepad único con la identidad neón de la web.

## Alcance

**Dentro:**

- Gamepad fiel a la referencia: carcasa, D-pad con gema central y botones B (cian) y A (magenta).
- El mismo gamepad en METEORO, CAÍDA, BLOQUE BUSTER y SERPENTINA.
- BLOQUE BUSTER y SERPENTINA conservan arrastre y swipe además del D-pad.
- Botones sin función en un juego: visibles y atenuados.
- Vertical: carcasa completa bajo el canvas. Horizontal: D-pad a la izquierda y A/B a la derecha, sin carcasa.
- Actualizar `CLAUDE.md` y `references/implemented-games.md`.

**Fuera de alcance:**

- Gamepad en escritorio e iluminación de botones con el teclado.
- Cambios en los motores, en Supabase o en el leaderboard.
- Colores del gamepad según la skin del juego.
- Diagonales y deslizar el dedo de un botón a otro.
- Vibración, sonido, mando físico y controles configurables.
- ENJAMBRE y los juegos simulados.

## Modelo de datos

Sin cambios en Supabase ni en `localStorage`. Cambia el contrato de `components/games/registry.ts`: `TouchButton` desaparece y `TouchScheme` pasa a ser:

```ts
export type PadControl = "up" | "down" | "left" | "right" | "a" | "b";

export type PadBinding = {
  code: string; // tecla equivalente: "ArrowLeft", "Space"…
  action: string; // aria-label y texto de la pantalla de inicio
  repeat?: { delay: number; interval: number }; // ms; ausente = una vez por toque
};

export type TouchScheme = {
  pad: Partial<Record<PadControl, PadBinding>>; // ausente = atenuado
  gesture?: { kind: "drag" | "swipe"; hint: string };
};
```

Mapeo (— = atenuado; rep. = `{ delay: 170, interval: 50 }`):

| Control | METEORO                                 | CAÍDA                   | BLOQUE BUSTER              | SERPENTINA             |
| ------- | --------------------------------------- | ----------------------- | -------------------------- | ---------------------- |
| `up`    | `ArrowUp` Propulsar                     | `ArrowUp` Rotar         | —                          | `ArrowUp` Arriba       |
| `down`  | —                                       | `ArrowDown` Bajar, rep. | —                          | `ArrowDown` Abajo      |
| `left`  | `ArrowLeft` Rotar izq.                  | `ArrowLeft` Mover, rep. | `ArrowLeft` Mover paleta   | `ArrowLeft` Izquierda  |
| `right` | `ArrowRight` Rotar der.                 | `ArrowRight` Mover, rep. | `ArrowRight` Mover paleta | `ArrowRight` Derecha   |
| `a`     | `Space` Disparar, `{ delay: 50, interval: 50 }` | `ArrowUp` Rotar | —                          | —                      |
| `b`     | `ArrowUp` Propulsar                     | `Space` Caída           | —                          | —                      |
| Gesto   | —                                       | —                       | `drag`                     | `swipe`                |

Convenciones:

- `TouchControls.tsx` identifica los botones pulsados por `PadControl`, no por `code`.
- Si dos controles comparten `code`, `release` solo se envía al motor cuando se sueltan los dos.
- Se mantienen las reglas de SPEC 12: un `pointerId` por botón, `setPointerCapture` y soltar todo en pausa, fin y desmontaje.
- El gamepad se ve también antes de empezar y en pausa, sin responder.

Apariencia:

- Colores, degradados, sombras, textura y estado pulsado salen de `gamepad.html`, portados a `app/globals.css`.
- El estado pulsado usa `[data-pressed]`. No hay estilos `:hover`.
- Flechas como SVG en línea; letras A/B en Press Start 2P.
- Botones de al menos 56×56 px CSS (la referencia usa 46–50 px; manda SPEC 12). A y B, de 64 px o más si caben.
- La gema central parpadea; fija con `prefers-reduced-motion`.
- El fondo de la carcasa no captura punteros: el gesto funciona también sobre ella.

## Plan de implementación

Antes del paso 1: leer en `node_modules/next/dist/docs/01-app` la guía de Client Components. Usar `/frontend-design` en los pasos 1 y 3.

1. **Gamepad en METEORO y CAÍDA.** Cambiar el contrato en `registry.ts`, declarar `pad` en ambas entradas, dibujar el gamepad en `TouchControls.tsx` y adaptar la pantalla de inicio en `GamePlayer.tsx`. BLOQUE BUSTER y SERPENTINA declaran `pad: {}` y su `gesture`. Estilos en vertical. Verificación: `npx tsc --noEmit` sin errores; partida de METEORO y CAÍDA en 390×844.
2. **D-pad en los juegos de gesto.** Rellenar `pad` en BLOQUE BUSTER y SERPENTINA y hacer convivir la capa de gesto con los botones. Verificación: cada juego responde al D-pad y al gesto.
3. **Horizontal y pantallas estrechas.** Partir el gamepad a los lados sin carcasa y ajustar 320 px de ancho. Verificación: 844×390 y 320×568 sin scroll ni solapes.
4. **Cierre.** Actualizar `CLAUDE.md` y `references/implemented-games.md`. Verificación: `npm run build` y `npm run lint` con código 0, y pasada en un móvil físico.

## Criterios de aceptación

General:

- [x] `npm run build` y `npm run lint` terminan con código 0.
- [x] En 390×844 el gamepad coincide con `gamepad-neon.png`: carcasa, D-pad, gema, B cian y A magenta.
- [x] Los 4 juegos muestran el mismo gamepad, con los botones sin función atenuados.
- [x] Un botón atenuado no hace nada al tocarlo.
- [x] Un botón activo se hunde y se ilumina mientras está pulsado.
- [x] En 844×390 el D-pad queda a la izquierda y A/B a la derecha, sin carcasa.
- [x] En 320×568, 390×844 y 844×390 se ven HUD, canvas 4:3 y todos los botones, sin scroll ni solapes.
- [x] Todos los botones miden al menos 56×56 px CSS.
- [x] La pantalla de inicio muestra las acciones de cada juego y el gesto, si lo tiene.
- [x] Ningún botón queda pulsado tras pausar, girar o terminar la partida.

Por juego:

- [x] METEORO: se puede rotar con el pulgar izquierdo mientras se propulsa con B; A dispara de forma continua.
- [x] METEORO: con ↑ y B pulsados, soltar uno mantiene la propulsión.
- [x] CAÍDA: ← → ↓ repiten al mantener; ↑ y A rotan una vez por toque; B hace caída instantánea.
- [x] BLOQUE BUSTER: ← → mueven la paleta y el arrastre funciona como en SPEC 12, también sobre la carcasa.
- [x] SERPENTINA: el D-pad gira en las 4 direcciones y el swipe sigue funcionando.

Regresión:

- [x] En escritorio nada cambia.
- [x] Los juegos simulados se ven igual que antes.
- [ ] Los 4 juegos se completan de inicio a guardado en un móvil físico.
- [x] `CLAUDE.md` y `references/implemented-games.md` describen el gamepad.

## Decisiones tomadas y descartadas

- **Sí:** gamepad en los 4 juegos. Identidad única.
- **No:** quitar arrastre y swipe. Son más precisos en sus juegos.
- **Sí:** solo táctil. El escritorio ya tiene teclado.
- **Sí:** botones sin función atenuados. **No** ocultos (cambia el aspecto) ni duplicados sin motivo.
- **Sí:** en METEORO, B también propulsa. Con propulsar solo en ↑, el pulgar izquierdo no podría rotar y propulsar a la vez.
- **No:** diagonales en el D-pad. Más código.
- **Sí:** partido a los lados en horizontal. **No** carcasa debajo (canvas pequeño) ni superpuesta (tapa el juego).
- **Sí:** colores fijos de la referencia. No siguen la skin.
- **Sí:** sin cambios en los motores. `press`/`release` ya cubren todas las acciones.

## Riesgos

| Riesgo                                                          | Mitigación                                                        |
| --------------------------------------------------------------- | ----------------------------------------------------------------- |
| La carcasa quita altura al canvas en móviles bajos              | Compactar paddings; comprobar 320×568.                            |
| El D-pad (≈174 px) y A/B no caben en 320 px de ancho            | Reducir separaciones y paddings, nunca los botones bajo 56 px.    |
| La capa de gesto intercepta los toques de los botones           | Botones por encima de la capa (`z-index`).                        |
| Sin deslizar entre flechas, los giros rápidos cuestan más       | SERPENTINA conserva el swipe; diagonales quedan para otra spec.   |
