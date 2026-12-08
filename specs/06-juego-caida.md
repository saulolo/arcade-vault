# SPEC 06 — Juego CAÍDA (segundo juego real)

> **Status:** Implementado
> **Depends on:** SPEC 04, SPEC 05
> **Date:** 2026-12-08
> **Objective:** Convertir el juego simulado `CAÍDA` en un juego real portando `references/started-games/03-tetris/` a un motor TypeScript en canvas, con HUD de plataforma y leaderboard en Supabase, generalizando antes el contrato de juegos jugables.

## Por qué existe esta spec

SPEC 04 dejó el patrón de juego real y SPEC 05 el leaderboard, pero el contrato quedó acoplado a METEORO: `GamePlayer.tsx` y `registry.ts` usan `MeteoroStats` (vidas sobre 3, nivel, `tripleShot`) y una constante `CONTROLS` con los controles de la nave. Un juego de piezas no tiene vidas, sí tiene líneas y otros controles: no encaja sin tocar `GamePlayer` por juego.

Esta spec primero generaliza el contrato (paso 0) y después repite el patrón con `caida`. Desde aquí, un juego nuevo solo aporta motor, componente y entrada en el registro.

## Alcance

**Dentro:**

- Paso 0: contrato genérico `PlayableStats` / `PlayableEntry` en `components/games/registry.ts`; `GamePlayer` deja de conocer `MeteoroStats`, `tripleShot` y `CONTROLS`; METEORO se ve y se juega igual que antes.
- Conversión de la entrada existente `caida` de `GAMES` (id, título `CAÍDA`, categoría `PUZZLE`, color `magenta`, portada `cover-tetro`, `short`/`long`, `best`/`plays` y posición sin cambios).
- Motor `lib/caida/engine.ts`, port 1:1 de `game.js`: tablero 10×20, celda 30 px, 8 piezas (las 7 clásicas + la «tuerca» 3×3 hueca), rotación horaria con patadas de pared `[0, -1, 1, -2, 2]`, pieza fantasma, bajada suave (+1 por fila), caída dura (+2 por celda), `LINE_SCORES = [0, 100, 300, 500, 800]` × nivel, nivel `floor(lines / 10) + 1`, caída cada `max(100, 1000 - (level - 1) * 90)` ms.
- Fin de partida cuando la pieza recién generada colisiona al aparecer.
- Motor sin globals: sin `getElementById`, sin `getComputedStyle`, sin `localStorage`; listeners añadidos en `start()` y retirados en `destroy()`; `requestAnimationFrame` cancelado en `destroy()`.
- Canvas 800×600: tablero 300×600 centrado y caja de pieza siguiente (4×4 celdas) a su derecha, dibujadas en canvas con la paleta neón y glow en contornos.
- Se eliminan del canvas el panel lateral (SCORE/LINES/LEVEL/CONTROLS), el overlay PAUSA/GAME OVER, el botón Reiniciar y el conmutador de tema.
- Client Component `components/games/CaidaGame.tsx` y alta de `caida` en `PLAYABLE`.
- HUD React: Puntuación, Líneas (extra) y Nivel; sin corazones.
- Pantalla "PULSA ESPACIO" con los controles de CAÍDA; "REQUIERE TECLADO" en `(pointer: coarse)`.
- GUARDAR → `submitScore` → `scores` con `game_id = 'caida'`; nunca `av_scores`.
- `/salon` (pestaña CAÍDA real y partidas en GLOBAL), `/juegos/caida` (top 10 real, "Mejor global", badge `JUGABLE`) vía `PLAYABLE`, sin tocar esos archivos.
- Actualizar `CLAUDE.md`.

**Fuera de alcance (specs futuras):**

- Sonido.
- Controles táctiles.
- Tecla `P` de pausa: la pausa es el botón PAUSA del HUD.
- Conmutador de tema claro/oscuro del original.
- Cambios de mecánica o balance (pieza de reserva, 7-bag, T-spins, bloqueo con retardo).
- Auto-repetición propia de movimiento (DAS/ARR): se usa la repetición del sistema operativo, como el original.
- `best`/`plays` reales, anti-trampas, realtime.
- Portar `04-arkanoid`: su propia spec.
- Tests automatizados.

## Modelo de datos

```ts
// components/games/registry.ts — contrato genérico (paso 0)
export type PlayableStats = {
  score: number;
  lives?: number; // omitido en juegos sin vidas: el HUD oculta los corazones
  level?: number; // omitido si el juego no tiene niveles
  extras?: { key: string; label: string; value: string }[]; // stats propios ya formateados
};

export type PlayableGameProps = {
  paused: boolean;
  onStats: (stats: PlayableStats) => void;
  onGameOver: (finalScore: number) => void;
  ref?: Ref<PlayableGameHandle>; // PlayableGameHandle sin cambios: start() / end()
};

export type PlayableEntry = {
  component: ComponentType<PlayableGameProps>;
  controls: { keys: string[]; action: string }[]; // tabla de "PULSA ESPACIO"
  initialStats: PlayableStats; // HUD antes del primer onStats y al reiniciar
  maxLives?: number; // total de corazones
};

export const PLAYABLE: Record<string, PlayableEntry> = {
  meteoro: {
    component: MeteoroGame,
    controls: [/* ← → Rotar la nave · ↑ Propulsar · ESPACIO Disparar */],
    initialStats: { score: 0, lives: 3, level: 1 },
    maxLives: 3,
  },
  caida: {
    component: CaidaGame,
    controls: [
      { keys: ["←", "→"], action: "Mover la pieza" },
      { keys: ["↑", "X"], action: "Rotar" },
      { keys: ["↓"], action: "Bajar más rápido" },
      { keys: ["ESPACIO"], action: "Caída instantánea" },
    ],
    initialStats: {
      score: 0,
      level: 1,
      extras: [{ key: "lineas", label: "Líneas", value: "0" }],
    },
  },
};

// lib/caida/engine.ts
export type CaidaStats = { score: number; lines: number; level: number };

export type CaidaCallbacks = {
  onStats: (stats: CaidaStats) => void; // solo cuando algún valor cambia
  onGameOver: (finalScore: number) => void; // la pieza nueva colisiona al aparecer
};

export type CaidaEngine = {
  start(): void; // tablero vacío, score 0, lines 0, level 1, intervalo 1000 ms; arranca el loop
  pause(): void; // congela caída y teclas; sigue mostrando el último frame
  resume(): void; // reanuda sin acumular el tiempo pausado
  end(): number; // detiene la partida y devuelve la puntuación
  destroy(): void; // cancela RAF y retira listeners; idempotente
};

export declare function createCaidaEngine(
  canvas: HTMLCanvasElement,
  callbacks: CaidaCallbacks,
): CaidaEngine;
```

Convenciones:

- `CaidaGame.tsx` traduce `CaidaStats` → `PlayableStats` (`lines` → extra `{ key: "lineas", label: "Líneas", value }`, sin `lives`). `MeteoroGame.tsx` traduce `MeteoroStats` → `PlayableStats` (`tripleShot > 0` → extra `{ key: "nucleo", label: "Núcleo", value: "3x · N.Ns" }`).
- Constantes con los valores de `game.js`: `COLS = 10`, `ROWS = 20`, `BLOCK = 30`, `PIECES` (8 formas), `LINE_SCORES`, intervalo inicial 1000 ms, mínimo 100 ms, paso 90 ms.
- Geometría del canvas: tablero en `x = 250, y = 0` (300×600); caja siguiente 120×120 en `x = 580, y = 30`, sin texto.
- Colores por pieza mapeados a la paleta (`--cyan`, `--magenta`, `--yellow`, `--green` y tonos derivados); la tuerca, gris metálico con contorno neón; fantasma con alfa 0.2; rejilla en tono tenue fijo.
- Teclas: `ArrowLeft`/`ArrowRight` mover, `ArrowUp`/`KeyX` rotar, `ArrowDown` bajada suave, `Space` caída dura. `preventDefault` en todas; ignoradas con foco en `input`/`textarea` o con el motor pausado/detenido. `Space` con `e.repeat` se ignora.
- `dt` del loop limitado a 50 ms; `dropAccum` se reinicia a 0 al bajar una fila, como el original.
- Fila de `games` para `caida`: ya sembrada en SPEC 05.

## Plan de implementación

Antes del paso 0: leer en `node_modules/next/dist/docs/01-app` las guías de Client Components y `"use client"` (según `AGENTS.md`).

0. **Contrato genérico.** Tipos del modelo de datos en `registry.ts`; `MeteoroGame.tsx` traduce a `PlayableStats`; `GamePlayer.tsx` usa `PLAYABLE[id].component`, estado `PlayableStats` inicializado con `initialStats`, pinta corazones solo con `lives` definido (sobre `maxLives`), nivel solo con `level` definido, un `hud-stat` por extra y los controles del registro. Se eliminan `MeteoroStats`, `CONTROLS` y el bloque `tripleShot` de `GamePlayer`. Jugador simulado sin cambios. Verificación: METEORO idéntico (corazones, nivel, `3x · N.Ns`, tabla de controles); `MeteoroStats` solo en `lib/meteoro/` y `MeteoroGame.tsx`; `npx tsc --noEmit` y `npm run lint` sin errores.
1. **Catálogo.** Sin cambios en `GAMES` ni en `cover-tetro`: se confirma que la entrada `caida` encaja. Verificación: `/biblioteca` muestra CAÍDA en su posición; `/juegos/caida/jugar` sigue simulado.
2. **Motor.** Crear `lib/caida/engine.ts` portando `game.js` con la API del modelo de datos, sin HUD, overlays ni tema en canvas, con la paleta neón. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores.
3. **Componente y registro.** Crear `components/games/CaidaGame.tsx` con la forma de `MeteoroGame.tsx` (canvas 800×600 `.game-canvas`, motor en `useEffect`, `destroy()` en el cleanup, `paused` → `pause/resume`, `useImperativeHandle` con `start`/`end`) y añadir `caida` a `PLAYABLE`. Verificación: `npx tsc --noEmit` sin errores; `/juegos/caida` muestra `JUGABLE`.
4. **`GamePlayer`.** Sin cambios de código tras el paso 0: se verifica la partida completa. Verificación: en `/juegos/caida/jugar` jugar hasta perder, GUARDAR y comprobar con MCP `execute_sql` la fila con `game_id = 'caida'`; `av_scores` sin entrada nueva.
5. **Leaderboard.** Sin migración (id sembrado). Verificación: MCP `execute_sql` `select * from games where id = 'caida'` devuelve la fila; `/salon` muestra la pestaña CAÍDA con datos reales y GLOBAL incluye la partida.
6. **Cierre.** Actualizar `CLAUDE.md`: SPEC 06 en la lista del Proyecto, METEORO y CAÍDA como juegos reales, `lib/caida/engine.ts`, `CaidaGame.tsx` y el contrato `PlayableStats`/`PlayableEntry`. Verificación: `npm run build` y `npm run lint` con código 0 y checklist de aceptación en navegador.

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` terminan con código 0.
- [ ] `MeteoroStats`, `tripleShot` y `CONTROLS` no aparecen en `GamePlayer.tsx` ni en `registry.ts`.
- [ ] METEORO muestra los mismos corazones, nivel, indicador `3x · N.Ns` y tabla de controles que antes, y se juega igual.
- [ ] La entrada `caida` de `GAMES` no cambia; CAÍDA sigue en su posición de `/biblioteca` y del rail de la landing.
- [ ] `/juegos/caida` muestra `cover-tetro` y el badge `JUGABLE`; solo METEORO y CAÍDA lo muestran.
- [ ] `/juegos/caida/jugar` muestra "PULSA ESPACIO" con los cuatro controles de CAÍDA; la partida no arranca hasta Espacio o clic, y el Espacio de arranque no provoca una caída dura.
- [ ] ←/→ mueven, ↑ y X rotan (con patada junto a la pared), ↓ baja 1 fila sumando 1 punto, Espacio cae al fondo sumando 2 puntos por celda; ninguna de esas teclas hace scroll.
- [ ] Aparecen las 8 piezas, incluida la tuerca 3×3 hueca; la pieza fantasma marca el aterrizaje.
- [ ] Limpiar 1/2/3/4 líneas suma 100/300/500/800 × nivel; cada 10 líneas sube el nivel y la caída se acelera.
- [ ] El HUD React muestra Puntuación, Líneas y Nivel en tiempo real, sin corazones.
- [ ] La caja de pieza siguiente se dibuja en el canvas a la derecha del tablero y coincide con la pieza que aparece después.
- [ ] El canvas no dibuja marcador, controles, PAUSA ni GAME OVER; piezas y contornos usan la paleta neón.
- [ ] PAUSA congela la caída e ignora teclas, con el overlay "EN PAUSA"; REANUDAR continúa sin que la pieza salte filas.
- [ ] Llenar hasta arriba o pulsar FIN abre el modal con la puntuación real; GUARDAR crea una fila en `scores` con `game_id = 'caida'` y no añade nada a `av_scores`.
- [ ] Escribir iniciales en el modal no mueve ni rota piezas.
- [ ] JUGAR DE NUEVO reinicia con tablero vacío, puntuación 0, 0 líneas y nivel 1.
- [ ] Salir a otra ruta y volver no duplica el loop ni los listeners (velocidad normal, un movimiento por pulsación).
- [ ] En `pointer: coarse` se muestra "REQUIERE TECLADO".
- [ ] El canvas ocupa el `.crt-screen` sin deformarse en desktop y en anchos de móvil.
- [ ] `/salon` muestra la pestaña CAÍDA con datos reales (sin "TU MEJOR MARCA") y GLOBAL incluye sus partidas con JUEGO = CAÍDA; `/juegos/caida` muestra su top 10 real y "Mejor global".
- [ ] Los juegos simulados restantes siguen con el jugador simulado y `av_scores`.
- [ ] `CLAUDE.md` menciona SPEC 06, `lib/caida/engine.ts`, `CaidaGame.tsx` y el contrato genérico.

## Decisiones tomadas y descartadas

- **Sí:** contrato genérico con `extras` formateados por cada juego. El HUD escala sin conocer la mecánica.
- **No:** un tipo de stats por juego con `switch` en `GamePlayer`. Cada juego nuevo volvería a tocar `GamePlayer`.
- **Sí:** `initialStats` en `PlayableEntry`. El HUD muestra el estado correcto antes del primer `onStats` (corazones en METEORO, líneas en CAÍDA).
- **Sí:** convertir el simulado `caida`. Decisión del usuario; el id ya está sembrado en `games`.
- **No:** entrada nueva con migración. Duplicaría el juego de piezas en el catálogo.
- **No:** migración de fila en `games`. `caida` está en la semilla de SPEC 05; sin `GRANT` ni regeneración de tipos.
- **Sí:** mantener título, color, portada `cover-tetro`, `short`/`long`, `best`/`plays` y posición. Los textos ya describen la mecánica real.
- **Sí:** canvas 800×600 con tablero centrado y pieza siguiente en canvas. Respeta el 4:3 del `.crt-screen` y el HUD React sigue siendo solo texto.
- **No:** pieza siguiente en el HUD React. Añadiría un extra no textual al contrato.
- **Sí:** caja de pieza siguiente sin texto. El canvas no dibuja rótulos de HUD.
- **Sí:** port 1:1 con la tuerca y la puntuación, velocidad y patadas del original. Solo cambian la integración y el color.
- **No:** quitar la tuerca y quedarse con las 7 piezas clásicas.
- **Sí:** HUD Puntuación + Líneas + Nivel. Igual que el panel del original.
- **No:** extra "SIG. NIVEL".
- **Sí:** quitar `P`; la pausa es el botón PAUSA. El motor no conoce el estado de pausa de la plataforma.
- **No:** `P` vía callback `onPauseRequest`. Otra pieza en el contrato.
- **Sí:** mantener `X` como rotación junto a ↑.
- **Sí:** ignorar `Space` repetido (`e.repeat`). Evita caídas duras en cadena al mantener pulsado y que el Espacio de arranque encadene caídas.
- **Sí:** sonido fuera de alcance, como en SPEC 04. El original no tiene sonido ni assets: no hay `public/games/caida/`.
- **Sí:** puntuación dentro del `check` de `scores.score`. Un tetris a nivel 30 vale 24.000; llegar a 10.000.000 exige cientos de tetris.

## Riesgos

| Riesgo                                                              | Mitigación                                                                                      |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| El paso 0 rompe METEORO (HUD o controles)                           | Criterios específicos de METEORO idéntico y verificación al cerrar el paso 0.                   |
| Doble montaje (Strict Mode) o navegación SPA duplica loop/listeners | `destroy()` idempotente en el cleanup; criterio de navegar y volver.                            |
| `onStats` en cada tecla o frame provoca renders excesivos           | Emitir solo cuando cambia `score`, `lines` o `level`.                                           |
| El Espacio que arranca la partida llega al motor como caída dura    | Listeners del motor añadidos en `start()`; `Space` con `e.repeat` ignorado; criterio explícito. |
| Teclas hacen scroll o activan botones con foco                      | `preventDefault` en el motor; `blur` al iniciar partida.                                        |
| Teclas del modal llegan al motor                                    | Ignorar `input`/`textarea`; motor detenido tras `end()`/game over.                              |
| REANUDAR tras una pausa larga baja varias filas de golpe            | `resume()` reinicia `lastTime`; `dt` limitado a 50 ms.                                          |
| `shadowBlur` en 200 celdas baja los fps                             | Glow solo en contornos de la pieza activa y del tablero, no en cada celda fijada.               |
| APIs de navegador durante el render del servidor                    | Todo acceso a canvas/`window` dentro de `useEffect`.                                            |
| Puntuación supera el `check` de `scores.score`                      | Validado: el máximo realista queda muy por debajo de 10.000.000.                                |

## Qué **no** está en esta spec

- Sonido, controles táctiles, tecla `P` y tema claro.
- Cambios de mecánica o balance, DAS/ARR propio.
- `best`/`plays` reales, anti-trampas y realtime.
- Port de Arkanoid.
- Tests automatizados.

Cada uno de esos puntos, si se aborda, va en su propia spec.
