# SPEC 12 — Controles táctiles y modo inmersivo en móvil

> **Status:** Implementado
> **Depends on:** SPEC 04, SPEC 06, SPEC 07, SPEC 08
> **Date:** 2026-12-23
> **Objective:** Hacer jugables METEORO, CAÍDA, BLOQUE BUSTER y SERPENTINA en dispositivos táctiles, con controles propios por juego y un reproductor a pantalla completa en vertical y horizontal.

## Por qué existe esta spec

Los juegos reales solo escuchan teclado (y ratón en BLOQUE BUSTER). En `(pointer: coarse)`, `GamePlayer` bloquea la partida con "REQUIERE TECLADO". Las specs 04 y 08 dejaron los controles táctiles para una spec futura: es esta.

## Alcance

**Dentro:**

- Controles táctiles en los 4 juegos reales:
  - METEORO: botones ← → a la izquierda; propulsar y disparar a la derecha.
  - CAÍDA: botones ← → ↓ a la izquierda; rotar y caída instantánea a la derecha.
  - BLOQUE BUSTER: arrastre relativo del dedo.
  - SERPENTINA: swipe en 4 direcciones.
- Métodos de entrada en los 4 motores: `press`, `release` y, en BLOQUE BUSTER, `moveBy`.
- Campo opcional `touch` en `PlayableEntry`.
- Client Component `components/games/TouchControls.tsx`, que dibuja y gestiona los 3 esquemas.
- Modo inmersivo por CSS en `/juegos/[id]/jugar`, en vertical y horizontal.
- Pantalla de inicio táctil: "TOCA PARA EMPEZAR" con los controles del juego.
- Pausa automática al girar el dispositivo o al ocultarse la página.
- Actualizar `CLAUDE.md` y `references/implemented-games.md`.

**Fuera de alcance (specs futuras):**

- ENJAMBRE (SPEC 09 a 11). Podrá declarar su `touch` cuando exista.
- Juegos simulados: se ven y funcionan como hoy.
- Fullscreen API, bloqueo de orientación y PWA.
- Vibración y sonido.
- Controles configurables (tamaño, posición, zurdos).
- Mando físico (Gamepad API).
- Distinguir táctil y teclado en el leaderboard.
- Rediseño móvil del resto de pantallas.
- Tests automatizados.

## Modelo de datos

Sin cambios en Supabase ni en `localStorage`.

```ts
// components/games/registry.ts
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

export type PlayableEntry = {
  // …campos actuales
  touch?: TouchScheme; // ausente = "REQUIERE TECLADO" en pointer: coarse
};

export type PlayableGameHandle = {
  start(): void;
  end(): number;
  press?(code: string, repeat?: boolean): void;
  release?(code: string): void;
  moveBy?(dx: number): void;
};

// lib/<juego>/engine.ts — se añade a los 4 motores
press(code: string, repeat?: boolean): void;
release(code: string): void;
// solo lib/bloque-buster/engine.ts
moveBy(dx: number): void; // dx en px del canvas (800 de ancho)
```

Botones de cada juego:

| Juego   | `code`       | `action`             | Lado      | `repeat`                       |
| ------- | ------------ | -------------------- | --------- | ------------------------------ |
| METEORO | `ArrowLeft`  | Rotar a la izquierda | izquierdo | no (estado mantenido)          |
| METEORO | `ArrowRight` | Rotar a la derecha   | izquierdo | no (estado mantenido)          |
| METEORO | `ArrowUp`    | Propulsar            | derecho   | no (estado mantenido)          |
| METEORO | `Space`      | Disparar             | derecho   | `{ delay: 50, interval: 50 }`  |
| CAÍDA   | `ArrowLeft`  | Mover a la izquierda | izquierdo | `{ delay: 170, interval: 50 }` |
| CAÍDA   | `ArrowRight` | Mover a la derecha   | izquierdo | `{ delay: 170, interval: 50 }` |
| CAÍDA   | `ArrowDown`  | Bajar más rápido     | izquierdo | `{ delay: 170, interval: 50 }` |
| CAÍDA   | `ArrowUp`    | Rotar                | derecho   | no                             |
| CAÍDA   | `Space`      | Caída instantánea    | derecho   | no                             |

Convenciones:

- `onKeyDown`/`onKeyUp` conservan sus filtros (foco en inputs, `preventDefault`, `e.repeat`) y delegan en la misma lógica que `press`/`release`.
- `press` y `moveBy` se ignoran en pausa o fuera de partida. `release` siempre se acepta.
- En METEORO, `press("Space", true)` cuenta como disparo nuevo. La cadencia real la fija `SHOOT_COOLDOWN` (0,2 s). El teclado sigue disparando una vez por pulsación.
- Arrastre: `dx` del dedo × (800 / ancho CSS del canvas). La paleta se limita a los bordes.
- Swipe: umbral de 24 px CSS y eje dominante. Tras cada giro el origen se reinicia, así que se encadenan giros sin levantar el dedo.
- Zona de gesto: todo el reproductor por debajo del HUD, canvas incluido.
- Entrada con Pointer Events. Cada botón sigue su propio `pointerId` con `setPointerCapture`.
- `pointerup`, `pointercancel`, `lostpointercapture`, pausa, fin y desmontaje sueltan el botón y cancelan su repetición.
- Modo táctil = `useCoarsePointer()` y `entry.touch` definido. El teclado físico sigue funcionando, incluido Espacio para empezar.

Layout inmersivo:

- `.av-player` en `position: fixed` a todo el viewport (`100dvh`), por encima de Nav (`z-index` 50–60) y por debajo de `.modal-bd` (80).
- Sin scroll de la página mientras está montado; el bloqueo se retira en el cleanup.
- HUD compacto arriba con PAUSA, FIN y SALIR. Marco del CRT reducido y `.crt-bottom` oculto.
- Vertical: canvas a lo ancho y controles debajo. Horizontal: canvas centrado y controles a los lados.
- El canvas mantiene 4:3 y ningún control lo tapa.
- Botones de al menos 56×56 px CSS, con 8 px de separación mínima.
- El selector «TEMA» solo se ve antes de empezar la partida.
- `env(safe-area-inset-*)` en los bordes, con `viewportFit: "cover"` en el `viewport` de la página de juego.

## Plan de implementación

Antes del paso 1: leer en `node_modules/next/dist/docs/01-app` las guías de Client Components y de `generateViewport`. Usar `/frontend-design` para los pasos 3 a 5.

1. **Entrada en los motores.** Añadir `press`/`release` a los 4 motores y `moveBy` a BLOQUE BUSTER, y hacer que el teclado use la misma lógica. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores; los 4 juegos se comportan igual con teclado y ratón.
2. **Contrato.** Añadir `TouchButton`, `TouchScheme`, `touch?` y los métodos opcionales del handle a `registry.ts`. Exponerlos en los 4 `*Game.tsx`. Aún sin declarar `touch` en ninguna entrada. Verificación: `npx tsc --noEmit` sin errores; en táctil sigue "REQUIERE TECLADO".
3. **Modo inmersivo e inicio.** En `GamePlayer`, clase inmersiva, bloqueo de scroll y pantalla "TOCA PARA EMPEZAR" cuando el modo táctil está activo. Estilos en `app/globals.css` y `viewport` en `app/juegos/[id]/jugar/page.tsx`. Verificación: con un `touch` temporal en local, el layout es correcto en 390×844 y 844×390; en escritorio nada cambia.
4. **Botones: METEORO y CAÍDA.** Crear `TouchControls.tsx` con el esquema `buttons` y declarar `touch` en ambas entradas. Verificación: partida completa de cada uno con emulación táctil.
5. **Gestos: BLOQUE BUSTER y SERPENTINA.** Añadir `drag` y `swipe` a `TouchControls.tsx` y declarar `touch` en ambas entradas. Verificación: partida completa de cada uno con emulación táctil.
6. **Pausa automática.** En modo táctil y con partida en curso, pausar al cambiar `(orientation: portrait)` o cuando `document.hidden` pase a `true`. Verificación: girar la emulación muestra "EN PAUSA"; REANUDAR continúa.
7. **Cierre.** Actualizar `CLAUDE.md` (SPEC 12, contrato `touch`, `TouchControls`) y los controles táctiles en `references/implemented-games.md`. Verificación: `npm run build` y `npm run lint` con código 0, y checklist en emulación y en un móvil real (`npm run build`, `npm run start` y abrir la IP local del equipo).

## Criterios de aceptación

General:

- [x] `npm run build` y `npm run lint` terminan con código 0.
- [x] En `pointer: coarse`, ninguno de los 4 juegos reales muestra "REQUIERE TECLADO".
- [x] Una entrada de `PLAYABLE` sin `touch` sigue mostrando "REQUIERE TECLADO".
- [x] La pantalla de inicio táctil muestra "TOCA PARA EMPEZAR" y los controles del juego; la partida no arranca hasta tocar.
- [x] En 390×844 y en 844×390 se ven a la vez HUD, canvas completo y controles, sin scroll.
- [x] El canvas mantiene la proporción 4:3 y ningún control lo tapa.
- [x] Nav y Footer no se ven durante el modo inmersivo y reaparecen al pulsar SALIR.
- [x] Tras salir, el resto de páginas vuelve a tener scroll.
- [x] Jugar no provoca scroll, zoom, selección de texto ni menú contextual.
- [x] PAUSA, REANUDAR, FIN y SALIR funcionan con el dedo.
- [x] El selector «TEMA» se ve antes de empezar y no durante la partida.

METEORO:

- [x] Se puede rotar, propulsar y disparar a la vez con varios dedos.
- [x] Mantener el botón de disparo dispara de forma continua, a un máximo de 5 disparos por segundo.
- [x] Mantener Espacio en el teclado sigue disparando una sola vez.

CAÍDA:

- [x] Un toque corto en ← o → mueve la pieza exactamente una columna.
- [x] Mantener ←, → o ↓ repite el movimiento.
- [x] Rotar y caída instantánea actúan una sola vez por toque, aunque se mantengan.

BLOQUE BUSTER:

- [x] La paleta se desplaza lo mismo que el dedo, tanto sobre el canvas como en la zona inferior.
- [x] Apoyar el dedo sin moverlo no mueve la paleta.

SERPENTINA:

- [x] Un swipe en cada una de las 4 direcciones gira la serpiente.
- [x] Dos giros sin levantar el dedo se ejecutan en orden.
- [x] Un toque sin desplazamiento no gira la serpiente.

Interrupciones y guardado:

- [x] Girar el dispositivo durante la partida muestra "EN PAUSA" y conserva puntuación y estado.
- [x] Cambiar de pestaña o de app durante la partida la deja en "EN PAUSA" al volver.
- [x] Ningún botón queda pulsado tras pausar, girar o terminar la partida.
- [ ] El modal de fin cabe en pantalla en ambas orientaciones y enfocar las iniciales no hace zoom en iOS.
- [x] GUARDAR desde el móvil crea una fila en `scores` con el `game_id` del juego.

Regresión y dispositivo real:

- [x] En escritorio, los 4 juegos y su layout se comportan igual que antes.
- [x] Los juegos simulados se ven igual que antes en móvil y escritorio.
- [ ] Los 4 juegos se completan de inicio a guardado en un móvil físico.
- [x] `CLAUDE.md` y `references/implemented-games.md` describen los controles táctiles.

## Decisiones tomadas y descartadas

- **Sí:** esquema híbrido por juego. Cada mecánica usa el control más natural.
- **No:** mando virtual único. Es impreciso en BLOQUE BUSTER.
- **No:** solo gestos. METEORO exige tres acciones simultáneas.
- **Sí:** vertical y horizontal. Ningún jugador queda bloqueado por la orientación.
- **Sí:** modo inmersivo por CSS. Funciona igual en iOS y Android.
- **No:** Fullscreen API. Su soporte en iPhone es limitado y exigiría un plan B.
- **Sí:** métodos `press`/`release` en los motores. Tipados y con una sola lógica de entrada.
- **No:** `KeyboardEvent` sintéticos. Son frágiles y no tienen tipos.
- **Sí:** `moveBy(dx)` en BLOQUE BUSTER. El arrastre es relativo, así que una posición absoluta (`pointTo`) no encaja.
- **No:** paleta en la posición absoluta del dedo. Salta al tocar y el dedo tapa el juego.
- **Sí:** disparo continuo en METEORO táctil. Repetir toques cansa el pulgar; la cadencia máxima es la misma que en teclado.
- **Sí:** repetición de 170 ms y 50 ms en CAÍDA. En teclado la da el sistema operativo; en táctil hay que crearla.
- **Sí:** pausa automática al girar u ocultar. Evita perder la partida por una interrupción.
- **Sí:** `(pointer: coarse)`. Reutiliza `useCoarsePointer`.
- **No:** `any-pointer: coarse`. Mostraría controles en portátiles con teclado y ratón.
- **Sí:** `touch` opcional en `PLAYABLE`. El registro sigue siendo la única fuente de verdad y ENJAMBRE no se bloquea.
- **No:** incluir ENJAMBRE. Aún no está implementado.
- **Sí:** un solo ranking. Separarlo exige migración y cambios en `/salon`.
- **Sí:** ocultar «TEMA» durante la partida táctil. El espacio es para el juego y los controles.

## Riesgos

| Riesgo                                                                             | Mitigación                                                                                 |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Un botón queda «pegado» si el dedo sale de él o el sistema cancela el toque        | `setPointerCapture` y soltar en `pointercancel`, `lostpointercapture`, pausa y desmontaje. |
| El navegador emite `mousemove` tras un toque y la paleta de BLOQUE BUSTER salta    | La zona de gesto cubre el canvas, que no recibe esos eventos.                              |
| La repetición de disparo coincide con el enfriamiento y pierde disparos            | Repetir cada 50 ms y dejar que `SHOOT_COOLDOWN` marque la cadencia.                        |
| `<Activity>` conserva la ruta oculta y el bloqueo de scroll afecta a otras páginas | Aplicarlo en un efecto y retirarlo en su cleanup, no con un selector CSS `:has()`.         |
| La barra del navegador cambia el alto visible                                      | `100dvh` en lugar de `100vh`.                                                              |
| El gesto de «atrás» de iOS compite con el swipe junto al borde                     | No se puede desactivar. Los gestos valen en toda la zona, lejos del borde.                 |
| iOS hace zoom al enfocar el campo de iniciales                                     | `font-size` de al menos 16 px en ese campo en modo táctil.                                 |
| El teclado virtual cambia la orientación detectada en Android                      | La pausa automática solo actúa con la partida en curso, no con el modal abierto.           |
| `shadowBlur` baja los fps en móviles modestos                                      | Se comprueba en el móvil real. Si hace falta optimizar, va en otra spec.                   |
| La emulación no reproduce multitáctil ni Safari de iOS                             | Pasada obligatoria en un móvil físico.                                                     |

## Qué **no** está en esta spec

- ENJAMBRE y los juegos simulados.
- Fullscreen API, bloqueo de orientación y PWA.
- Vibración, sonido, mando físico y controles configurables.
- Ranking separado por dispositivo.
- Rediseño móvil del resto de pantallas.
- Tests automatizados.

Cada uno de esos puntos, si se aborda, va en su propia spec.
