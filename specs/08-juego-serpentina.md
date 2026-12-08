# SPEC 08 — Juego SERPENTINA (cuarto juego real)

> **Status:** Implementado
> **Depends on:** SPEC 04, SPEC 05, SPEC 06
> **Date:** 2026-12-08
> **Objective:** Convertir el juego simulado `SERPENTINA` en un Snake real con un motor TypeScript propio en canvas neón, frutas pixel art, HUD de plataforma y leaderboard en Supabase.

## Por qué existe esta spec

`SERPENTINA` está en el catálogo, pero su partida es simulada. No hay código de referencia: la mecánica se define aquí.

El único material es `references/source-assets/snake-assets/snake-assets/`: la hoja `fruits.png` (3790×442, fondo transparente) y su atlas `sprites.js`. Las coordenadas del atlas son correctas, pero la mayoría de sus nombres no corresponde al dibujo (la entrada `banana` es una manzana). El motor usa las coordenadas con nombres corregidos.

## Alcance

**Dentro:**

- Conversión de la entrada existente `serpentina` de `GAMES`. Id, título, categoría `ARCADE`, color `green`, portada `cover-snake`, `short`, `best`/`plays` y posición no cambian. Solo cambia `long`.
- Motor `lib/serpentina/engine.ts` y atlas `lib/serpentina/sprites.ts`.
- Hoja de frutas copiada a `public/games/serpentina/fruits.png`.
- Tablero de 20×15 celdas de 40 px en canvas 800×600.
- Serpiente inicial de 3 segmentos que avanza hacia la derecha por pasos de una celda.
- Control con flechas y con W A S D.
- Una fruta en pantalla, en una celda libre al azar, con uno de los 22 sprites al azar.
- Comer alarga la serpiente un segmento y suma `10 × nivel`.
- Un nivel cada 5 frutas. La velocidad es `min(16, 7 + nivel)` pasos por segundo.
- Fin de partida al chocar con una pared o con el propio cuerpo, o al llenar el tablero.
- Serpiente de luz `--green` con glow, ojos en la cabeza, cola que se atenúa y rejilla tenue.
- Client Component `components/games/SerpentinaGame.tsx` y alta de `serpentina` en `PLAYABLE`.
- HUD React: Puntuación, Nivel y Frutas. Sin vidas.
- Pantalla "PULSA ESPACIO" con sus controles; "REQUIERE TECLADO" en `(pointer: coarse)`.
- GUARDAR → `submitScore` → `scores` con `game_id = 'serpentina'`; nunca `av_scores`.
- `/salon`, `/juegos/serpentina` y badge `JUGABLE` vía `PLAYABLE`, sin tocar esos archivos.
- Actualizar `CLAUDE.md`.

**Fuera de alcance (specs futuras):**

- Sonido.
- Controles táctiles.
- Vidas, bordes atravesables, obstáculos, fruta especial o power-ups.
- Puntos distintos según la fruta.
- Selector de dificultad.
- Tecla `P` de pausa.
- Animación de movimiento entre celdas y animación de muerte.
- Portada nueva.
- `best`/`plays` reales, anti-trampas, realtime.
- Tests automatizados.

## Modelo de datos

```ts
// lib/games.ts — entrada serpentina, solo cambia `long`
long: "Una serpiente de luz recorre la grilla devorando frutas. Cada bocado la alarga y cada cinco la hace más veloz. Un muro o un mordisco a su propia cola y se acabó.",

// lib/serpentina/sprites.ts
export type FruitSprite = {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
};
export declare const FRUIT_SHEET: string; // "/games/serpentina/fruits.png"
export declare const FRUITS: FruitSprite[]; // 22 recortes, y = 136, h = 160

// lib/serpentina/engine.ts
export type SerpentinaStats = {
  score: number;
  level: number; // 1 + floor(fruits / 5)
  fruits: number;
};

export type SerpentinaCallbacks = {
  onStats: (stats: SerpentinaStats) => void; // solo cuando algún valor cambia
  onGameOver: (finalScore: number) => void; // choque o tablero lleno
};

export type SerpentinaEngine = {
  start(): void;
  pause(): void;
  resume(): void;
  end(): number;
  destroy(): void;
};

export declare function createSerpentinaEngine(
  canvas: HTMLCanvasElement,
  callbacks: SerpentinaCallbacks,
): SerpentinaEngine;
```

Nombres de `FRUITS`, en orden de izquierda a derecha, con las `x`/`w` de `sprites.js`:

`apple`, `banana`, `pineapple`, `grape`, `pumpkin`, `turnip`, `eggplant`, `strawberry`, `cherry`, `carrot`, `mushroom`, `broccoli`, `watermelon`, `pepper`, `kiwi`, `lemon`, `orange`, `peach`, `peanut`, `raspberry`, `tomato`, `salad`.

Convenciones:

- Celdas `{ x, y }` con origen arriba a la izquierda. `x` va de 0 a 19, `y` de 0 a 14.
- Posición inicial: cabeza en `(9, 7)`, cuerpo en `(8, 7)` y `(7, 7)`.
- Teclas por `e.code`: `ArrowUp`/`KeyW`, `ArrowLeft`/`KeyA`, `ArrowDown`/`KeyS`, `ArrowRight`/`KeyD`.
- El motor guarda una cola de hasta 2 giros y aplica uno por paso.
- Se descarta un giro igual u opuesto a la última dirección encolada (o a la actual si la cola está vacía).
- Se ignoran las repeticiones (`e.repeat`) y las pulsaciones con Ctrl, Alt o Meta.
- Entrar en la celda que la cola abandona en ese mismo paso no es choque. Al comer, la cola no se mueve.
- Los puntos de una fruta usan el nivel vigente antes de comerla.
- La fruta se dibuja dentro de una caja de 38×38 px sin deformarse, con `imageSmoothingEnabled = false`.
- Si la hoja no ha cargado o falla, la fruta se dibuja como un círculo `--magenta`.
- El motor dibuja solo cuando cambia el estado (inicio, paso, carga de la hoja), no en cada frame.
- `dt` limitado a 50 ms. `resume()` no acumula el tiempo pausado.

## Plan de implementación

Antes del paso 1: leer en `node_modules/next/dist/docs/01-app` la guía de Client Components (según `AGENTS.md`).

1. **Catálogo.** Cambiar el `long` de `serpentina` en `lib/games.ts`. Verificación: `/juegos/serpentina` muestra el texto nuevo; `/juegos/serpentina/jugar` sigue simulado; `npm run build` sin errores.
2. **Assets y motor.** Copiar `fruits.png` a `public/games/serpentina/`. Crear `lib/serpentina/sprites.ts` y `lib/serpentina/engine.ts` con la API del modelo de datos. El motor no tiene globals, añade el listener en `start()`, lo retira en `destroy()`, ignora teclas con foco en `input`/`textarea` y hace `preventDefault` de sus 8 teclas. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores; `/games/serpentina/fruits.png` responde 200.
3. **Componente y registro.** Crear `components/games/SerpentinaGame.tsx` con la forma de `MeteoroGame.tsx` (canvas 800×600 `.game-canvas`). Mapear `fruits` al extra `{ key: "frutas", label: "Frutas" }`. Añadir a `PLAYABLE`: controles `["←", "↑", "→", "↓"]` «Girar» y `["W", "A", "S", "D"]` «Girar (alternativa)», `initialStats` `{ score: 0, level: 1, extras: [Frutas "0"] }`, sin `maxLives`. Verificación: `npx tsc --noEmit` sin errores.
4. **Partida completa y guardado.** Sin cambios en `GamePlayer`. Jugar en `/juegos/serpentina/jugar` hasta guardar. Verificación: MCP `execute_sql` muestra la fila con `game_id = 'serpentina'`; `av_scores` no recibe la entrada; `/salon` y `/juegos/serpentina` muestran la puntuación.
5. **Cierre.** Actualizar `CLAUDE.md`: SPEC 08 en la lista, SERPENTINA como cuarto juego real, motor y componente. Verificación: `npm run build` y `npm run lint` con código 0 y checklist de aceptación en navegador.

## Criterios de aceptación

- [ ] `npm run build` y `npm run lint` terminan con código 0.
- [ ] `serpentina` mantiene su posición en `/biblioteca` (filtros TODOS y ARCADE) y no hay entradas nuevas en `GAMES`.
- [ ] `/juegos/serpentina` muestra `cover-snake`, el texto nuevo y el badge `JUGABLE`.
- [ ] `/juegos/serpentina/jugar` muestra "PULSA ESPACIO" con las dos filas de controles; la partida no arranca hasta Espacio o clic.
- [ ] Al empezar, la serpiente mide 3 segmentos, avanza hacia la derecha y hay una fruta en una celda libre.
- [ ] Las flechas y W A S D giran la serpiente; las flechas no hacen scroll de la página.
- [ ] Pulsar la dirección opuesta no hace nada.
- [ ] Dos giros rápidos dentro del mismo paso se ejecutan en dos pasos consecutivos.
- [ ] Comer una fruta alarga la serpiente un segmento, suma `10 × nivel` y aumenta Frutas en 1.
- [ ] La fruta nueva nunca aparece sobre la serpiente.
- [ ] Las frutas se ven como sprites pixel art completos, sin recortes ni restos del sprite vecino.
- [ ] Con 5 frutas el HUD muestra nivel 02 y la serpiente se mueve más rápido.
- [ ] La velocidad no sube a partir del nivel 9.
- [ ] Chocar con cualquiera de las 4 paredes abre el modal con la puntuación real.
- [ ] Chocar con el propio cuerpo abre el modal; perseguir la punta de la cola sin comer no.
- [ ] El HUD no muestra corazones.
- [ ] El canvas no dibuja HUD ni texto de fin o pausa.
- [ ] PAUSA congela la serpiente con el overlay "EN PAUSA"; REANUDAR continúa sin saltar celdas.
- [ ] FIN abre el modal con la puntuación actual; GUARDAR crea una fila en `scores` con `game_id = 'serpentina'` y no añade nada a `av_scores`.
- [ ] Escribir W, A, S o D en el campo de iniciales escribe la letra y no afecta al juego.
- [ ] JUGAR DE NUEVO reinicia con puntuación 0, nivel 1, 0 frutas y 3 segmentos.
- [ ] Salir a otra ruta y volver no duplica el loop ni los listeners.
- [ ] En `pointer: coarse` se muestra "REQUIERE TECLADO".
- [ ] El canvas ocupa el `.crt-screen` sin deformarse en desktop y móvil.
- [ ] `/salon` muestra la pestaña SERPENTINA con datos reales y GLOBAL incluye sus partidas.
- [ ] `/juegos/serpentina` muestra su top 10 real y "Mejor global".
- [ ] METEORO, CAÍDA, BLOQUE BUSTER y los juegos simulados se comportan igual que antes.
- [ ] `CLAUDE.md` menciona `lib/serpentina/engine.ts`, `SerpentinaGame.tsx` y SPEC 08.

## Decisiones tomadas y descartadas

- **Sí:** convertir `serpentina`. Ya tiene entrada, portada y fila en `games`.
- **No:** un juego de serpiente nuevo. Habría dos en el catálogo.
- **No:** migración de `games`, `GRANT` ni regenerar tipos. El id `serpentina` ya está sembrado por SPEC 05.
- **No:** paso de contrato genérico. SPEC 06 ya lo dejó (`PlayableStats`).
- **No:** `cover-serpentina`. La portada `cover-snake` existente ya representa el juego.
- **Sí:** pared y cuerpo terminan la partida. Es la regla clásica.
- **No:** bordes atravesables o 3 vidas.
- **Sí:** `10 × nivel` por fruta y un nivel cada 5 frutas. Premia sobrevivir a más velocidad.
- **No:** fruta dorada temporal. **No:** puntuación sin niveles.
- **Sí:** tablero 20×15 de 40 px, de 8 a 16 pasos por segundo. Las frutas se leen bien.
- **No:** tablero 32×24 de 25 px.
- **Sí:** flechas y W A S D.
- **Sí:** fila pixel art de `fruits.png`. Decisión del usuario, que asume que es arte de terceros (ver Riesgos).
- **No:** frutas propias dibujadas en canvas.
- **No:** las filas vectorial y fotográfica de la hoja. Chocan con la estética pixel.
- **Sí:** los 22 sprites al azar, incluidas verduras y seta. Dan variedad y todos valen lo mismo.
- **Sí:** atlas tipado con nombres corregidos.
- **No:** cargar `sprites.js` tal cual. Define un global en `window` y sus nombres están mal.
- **Sí:** serpiente de luz verde. Coherente con el texto del juego y la paleta neón.
- **No:** pixel art plano para la serpiente.
- **No:** sonido, como en SPEC 04.
- **Sí:** puntuación máxima teórica 89.700 (297 frutas). Cabe en el `check` de `scores.score`.

## Riesgos

| Riesgo                                                                                   | Mitigación                                                                                                      |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `fruits.png` procede del Snake de Google (spriters-resource) y no consta licencia de uso | Aceptado para un prototipo de curso. Antes de publicar el producto hay que sustituirlo por arte propio o libre. |
| Doble montaje (Strict Mode) o navegación SPA duplica loop o listeners                    | `destroy()` idempotente en el cleanup; criterio de navegar y volver.                                            |
| `onStats` a 60 fps provoca renders excesivos                                             | Emitir solo cuando cambia algún valor.                                                                          |
| Giros rápidos se pierden o permiten invertir sobre el cuello                             | Cola de 2 giros validada contra la última dirección encolada.                                                   |
| Teclas hacen scroll o activan botones con foco                                           | `preventDefault` en el motor; `blur` al iniciar partida.                                                        |
| Teclas del modal (incluidas W A S D) llegan al motor                                     | Ignorar `input`/`textarea`; motor detenido tras `end()` o game over.                                            |
| La hoja carga tarde o falla                                                              | Círculo `--magenta` de reserva y redibujo al cargar.                                                            |
| `shadowBlur` con una serpiente larga baja los fps                                        | Se redibuja solo cuando cambia el estado, como máximo 16 veces por segundo.                                     |
| Pestaña en segundo plano provoca salto de `dt`                                           | `dt` limitado a 50 ms.                                                                                          |
| APIs de navegador durante el render del servidor                                         | Todo acceso a canvas, `Image` y `window` ocurre dentro de `useEffect`.                                          |

## Qué **no** está en esta spec

- Sonido y controles táctiles.
- Vidas, bordes atravesables, obstáculos y fruta especial.
- Selector de dificultad.
- Portada nueva.
- `best`/`plays` reales, anti-trampas y realtime.
- Tests automatizados.

Cada uno de esos puntos, si se aborda, va en su propia spec.
