# SPEC 10 — Juego ENJAMBRE · Integración

> **Status:** Aprobado
> **Depends on:** SPEC 09, SPEC 06
> **Date:** 2026-12-18
> **Objective:** Dar de alta ENJAMBRE en el catálogo con su portada y montarlo como juego real en `GamePlayer` vía `PLAYABLE`, con HUD de puntuación, vidas, oleada, multiplicador y gemas.

## Por qué existe esta spec

SPEC 09 (`09-juego-enjambre-motor.md`) deja el motor `createEnjambreEngine` listo pero sin montar. Esta parte lo conecta con la plataforma siguiendo el contrato genérico de SPEC 06: catálogo, Client Component, entrada en `PLAYABLE`.

`enjambre` no existe en `GAMES` ni en la semilla de `games`: es una entrada nueva, no la conversión de un simulado. La fila en Supabase llega en SPEC 11 (`11-juego-enjambre-leaderboard.md`).

## Alcance

**Dentro:**

- Entrada nueva `enjambre` en `GAMES` (`lib/games.ts`), justo después de `serpentina`.
- Portada CSS `cover-enjambre` en `app/globals.css`, en el estilo de las portadas existentes.
- Client Component `components/games/EnjambreGame.tsx` con la forma de `CaidaGame.tsx`.
- Mapeo `EnjambreStats` → `PlayableStats`: `wave` → `level`; extras Multi y Gemas.
- Entrada `enjambre` en `PLAYABLE` (`components/games/registry.ts`) con controles, `initialStats` y `maxLives: 3`.
- Verificación del HUD React, "PULSA ESPACIO", "REQUIERE TECLADO", PAUSA/REANUDAR, FIN, JUGAR DE NUEVO y badge `JUGABLE`, sin cambios en `GamePlayer`.

**Fuera de alcance (specs futuras):**

- Migración de la fila `enjambre` en `games`, guardado en `scores`, `/salon` con datos y cierre de documentación: SPEC 11 (`11-juego-enjambre-leaderboard.md`).
- Cambios en `GamePlayer`, `GameCard`, `HallOfFame` o `/juegos/[id]`.
- Sonido.
- Controles táctiles.
- Tecla `P` de pausa.
- `best`/`plays` reales, anti-trampas y realtime.
- Tests automatizados.

## Modelo de datos

```ts
// lib/games.ts — entrada nueva, insertada tras "serpentina"
{
  id: "enjambre",
  title: "ENJAMBRE",
  short: "Esquiva al enjambre y hazlo estallar con gemas.",
  long: "Una chispa de luz sobrevive en una arena cerrada mientras un enjambre de zánganos la persigue y crece con cada oleada. Atrapa las gemas para multiplicar tu puntuación y liberar una onda que pulveriza a los que se acercaron demasiado.",
  cat: "ARCADE",
  cover: "cover-enjambre",
  color: "magenta",
  best: 48200, // simulado, como el resto del catálogo
  plays: "2.3K", // simulado
},

// components/games/EnjambreGame.tsx — traducción de stats
function toPlayableStats({ wave, multiplier, gems, ...stats }: EnjambreStats): PlayableStats {
  return {
    ...stats, // score, lives
    level: wave,
    extras: [
      { key: "multi", label: "Multi", value: `×${multiplier}` },
      { key: "gemas", label: "Gemas", value: String(gems) },
    ],
  };
}

// components/games/registry.ts — nueva entrada (import EnjambreGame from "./EnjambreGame")
enjambre: {
  component: EnjambreGame,
  controls: [
    { keys: ["←", "↑", "→", "↓"], action: "Moverse" },
    { keys: ["W", "A", "S", "D"], action: "Moverse (alternativa)" },
  ],
  initialStats: {
    score: 0,
    lives: 3,
    level: 1,
    extras: [
      { key: "multi", label: "Multi", value: "×1" },
      { key: "gemas", label: "Gemas", value: "0" },
    ],
  },
  maxLives: 3,
},
```

Portada `cover-enjambre` (`app/globals.css`, junto a `.cover-snake`):

- `.cover-enjambre`: `background: radial-gradient(circle at 65% 45%, #2a0018, #0a0a18 70%)`.
- `.cover-enjambre::after`: `content: ""`, `position: absolute`, `inset: 0`; 12 `radial-gradient` de 4–5 px agrupados alrededor de `65% 45%` (10 `var(--magenta)` y 2 `var(--yellow)`), uno `var(--cyan)` de 7 px en `28% 60%` (la chispa) y un anillo `var(--green)` de 2 px y radio 26 px en `28% 60%` (la onda); `filter: drop-shadow(0 0 6px rgba(255, 0, 110, 0.6))`.
- `.cover-enjambre::before`: `content: "◆"`, `position: absolute`, `left: 44%`, `top: 66%`, `color: var(--green)`, `font-size: 18px`, `text-shadow: 0 0 8px var(--green)`, `z-index: 1` (la gema).

Convenciones:

- `EnjambreGame.tsx` es `"use client"`; canvas `className="game-canvas"`, `width={800}`, `height={600}`.
- `callbacksRef` mantiene `onStats`/`onGameOver` frescos sin recrear el motor; el motor se crea en un `useEffect` sin dependencias y se destruye en su cleanup.
- `paused` → `engine.pause()` / `engine.resume()` en un `useEffect` aparte.
- `useImperativeHandle(ref, () => ({ start, end }), [])` con `end()` devolviendo `0` si no hay motor.
- Las dos acciones de `controls` son distintas: `GamePlayer` usa `action` como `key` de React.
- `GamePlayer` muestra el nivel con 2 dígitos (`01`): la oleada se lee como «Nivel».

## Plan de implementación

Antes del paso 1: leer en `node_modules/next/dist/docs/01-app` la guía de Client Components y `"use client"` (según `AGENTS.md`).

1. **Catálogo y portada.** Añadir la entrada `enjambre` a `GAMES` tras `serpentina` y las reglas `.cover-enjambre`, `::after` y `::before` a `app/globals.css`. Verificación: `/biblioteca` muestra ENJAMBRE tras SERPENTINA en TODOS y en ARCADE con su portada; `/juegos/enjambre` y `/juegos/enjambre/jugar` responden (aún con el jugador simulado); `npm run build` sin errores.
2. **Componente.** Crear `components/games/EnjambreGame.tsx` con la forma de `CaidaGame.tsx`, usando `createEnjambreEngine` y `toPlayableStats`. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores.
3. **Registro.** Importar `EnjambreGame` en `registry.ts` y añadir la entrada `enjambre` a `PLAYABLE` tal como está en el modelo de datos. Verificación: `npx tsc --noEmit` sin errores; `/juegos/enjambre` y su tarjeta en `/biblioteca` muestran `JUGABLE`.
4. **Partida en `GamePlayer`.** Sin cambios de código. Verificación: en `/juegos/enjambre/jugar` aparece "PULSA ESPACIO" con las dos filas de controles; jugar hasta perder las 3 vidas y comprobar HUD, PAUSA, FIN y JUGAR DE NUEVO; los criterios de SPEC 09 (`09-juego-enjambre-motor.md`) se comprueban aquí en el navegador.

## Criterios de aceptación

- [ ] `npx tsc --noEmit`, `npm run lint` y `npm run build` terminan con código 0.
- [ ] `/biblioteca` muestra ENJAMBRE justo después de SERPENTINA en los filtros TODOS y ARCADE, con `cover-enjambre`.
- [ ] La portada muestra el enjambre magenta y amarillo, la chispa cian, la onda y la gema verdes, sin deformarse en la tarjeta ni en el detalle.
- [ ] `/juegos/enjambre` muestra título, `short`, `long`, `cover-enjambre` y el badge `JUGABLE`; la tarjeta de `/biblioteca` también muestra `JUGABLE`.
- [ ] `/juegos/enjambre/jugar` muestra "PULSA ESPACIO" con las filas «Moverse» (← ↑ → ↓) y «Moverse (alternativa)» (W A S D); la partida no arranca hasta Espacio o clic.
- [ ] El HUD React muestra Puntuación, 3 corazones, Nivel `01`, Multi `×1` y Gemas `0` antes y al empezar la partida.
- [ ] El HUD refleja en tiempo real la puntuación, cada vida perdida, la oleada como Nivel, el multiplicador y las gemas.
- [ ] Perder una vida devuelve Multi a `×1` en el HUD.
- [ ] El canvas no dibuja marcador, vidas, PAUSA ni GAME OVER; usa la paleta neón.
- [ ] PAUSA congela el enjambre con el overlay "EN PAUSA"; REANUDAR continúa sin saltos ni oleadas adelantadas.
- [ ] Perder la tercera vida o pulsar FIN abre el modal con la puntuación real.
- [ ] Escribir W, A, S o D en el campo de iniciales escribe la letra y no mueve la chispa.
- [ ] JUGAR DE NUEVO reinicia con puntuación 0, 3 vidas, Nivel `01`, Multi `×1`, Gemas `0` y la arena vacía.
- [ ] Salir a otra ruta y volver no duplica el loop ni los listeners (velocidad normal de la chispa y del enjambre).
- [ ] En `pointer: coarse` se muestra "REQUIERE TECLADO".
- [ ] El canvas ocupa el `.crt-screen` sin deformarse en desktop y en anchos de móvil.
- [ ] `GamePlayer.tsx`, `GameCard.tsx`, `HallOfFame.tsx` y `app/juegos/[id]/` no cambian (`git diff` vacío en esos archivos).
- [ ] METEORO, CAÍDA, BLOQUE BUSTER, SERPENTINA y los juegos simulados se comportan igual que antes.

## Decisiones tomadas y descartadas

- **Sí:** entrada nueva en `GAMES`. Ningún simulado sembrado describe esta mecánica.
- **No:** convertir `gloton` o `rocas`. Sus textos y portadas describen otros juegos.
- **Sí:** posición tras `serpentina`. Agrupa los jugables reales antes de los simulados en el catálogo.
- **Sí:** categoría `ARCADE`. Supervivencia por puntos sin piezas ni disparo.
- **Sí:** color `magenta`. Es el color del enjambre; `cyan` y `green` ya los usan otros ARCADE.
- **Sí:** portada nueva `cover-enjambre` en CSS puro. Ninguna portada existente representa un enjambre.
- **Sí:** `best: 48200` y `plays: "2.3K"` simulados. Todo el catálogo los tiene simulados; los reales están fuera de alcance.
- **Sí:** oleada mapeada a `level`. `GamePlayer` ya pinta Nivel con dos dígitos; un extra «Oleada» duplicaría el concepto.
- **No:** extra «Oleada» además de Nivel.
- **Sí:** extras Multi (`×N`) y Gemas. Son los dos stats propios que cambian decisiones del jugador.
- **No:** extra con el número de zánganos vivos. Cambia muchas veces por segundo y fuerza renders del HUD.
- **Sí:** dos filas de controles (flechas y W A S D). Mismo formato que SERPENTINA.
- **No:** fila de control para la gema. No es una tecla: se explica en `long`.
- **No:** paso 0 de contrato genérico. Existe desde SPEC 06.
- **No:** cambios en `GamePlayer`. El contrato genérico cubre vidas, nivel y extras.
- **Sí:** el guardado se verifica en SPEC 11 (`11-juego-enjambre-leaderboard.md`). Hasta aplicar la migración, GUARDAR falla por la FK y muestra el estado de error.

## Riesgos

| Riesgo                                                              | Mitigación                                                                            |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Doble montaje (Strict Mode) o navegación SPA duplica loop/listeners | `destroy()` idempotente en el cleanup; criterio de navegar y volver.                  |
| Teclas hacen scroll o activan botones con foco                      | `preventDefault` en el motor; `blur` al iniciar partida (ya en `GamePlayer`).         |
| Teclas del modal llegan al motor                                    | El motor ignora `keydown` en `input`/`textarea` y está detenido tras game over o FIN. |
| APIs de navegador durante el render del servidor                    | Todo acceso a canvas y `window` dentro de `useEffect`.                                |
| `next dev` sirve un `globals.css` obsoleto y la portada sale vacía  | Hacer otro cambio real en el archivo o reiniciar el servidor de desarrollo.           |
| GUARDAR falla antes de la migración de SPEC 11 (`11-juego-enjambre-leaderboard.md`)          | Implementar SPEC 11 justo después; no fusionar SPEC 10 sin SPEC 11.                            |
| Hook de formato borra líneas en blanco y reformatea archivos        | Esperado; revisar solo el diff funcional.                                             |

## Qué **no** está en esta spec

- Migración de `games`, guardado real, `/salon` y documentación (SPEC 11 (`11-juego-enjambre-leaderboard.md`)).
- Cambios en `GamePlayer` o en las páginas.
- Sonido, controles táctiles y tecla `P`.
- `best`/`plays` reales, anti-trampas y realtime.
- Tests automatizados.

Cada uno de esos puntos, si se aborda, va en su propia spec.
