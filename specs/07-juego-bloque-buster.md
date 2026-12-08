# SPEC 07 — Juego BLOQUE BUSTER (tercer juego real)

> **Status:** Implementado
> **Depends on:** SPEC 04, SPEC 05, SPEC 06
> **Date:** 2026-12-08
> **Objective:** Convertir el juego simulado `BLOQUE BUSTER` en un juego real portando `references/started-games/04-arkanoid/` a un motor TypeScript en canvas neón, con HUD de plataforma y leaderboard en Supabase.

## Por qué existe esta spec

`04-arkanoid` es el único juego de `references/started-games/` sin portar. El contrato genérico de SPEC 06 ya permite añadirlo solo con motor, componente y entrada en el registro.

Dos cosas del original no sirven para competir por puntos: la paleta no permite apuntar y la partida termina tras 5 niveles (~2.000 puntos como máximo). Esta spec cambia ambas.

## Alcance

**Dentro:**

- Conversión de la entrada existente `bloque-buster` de `GAMES` (id, título, categoría `ARCADE`, color `cyan`, portada `cover-bricks`, `short`/`long`, `best`/`plays` y posición sin cambios).
- Motor `lib/bloque-buster/engine.ts` y niveles `lib/bloque-buster/levels.ts`, portados de `game.js` y `levels.js`: grilla 10×6 de bloques 64×24, paleta 81×14, bola 16×16, 3 vidas, 10 puntos por bloque, los 5 patrones del original.
- Rebote en la paleta con ángulo según el punto de impacto.
- Niveles en bucle: tras el 5 vuelven los patrones 1–5 con más velocidad, con tope ×2.
- Fin de partida solo al perder la tercera vida.
- Control con ratón y con ← →.
- Dibujo en canvas 800×600 con la paleta neón, sin sprites. La rotura de un bloque es un destello de 150 ms.
- Se eliminan del canvas el HUD (score, nivel, vidas), los overlays PAUSA/GAME OVER/victoria y el selector de nivel.
- Client Component `components/games/BloqueBusterGame.tsx` y alta de `bloque-buster` en `PLAYABLE`.
- HUD React: Puntuación, Vidas (3) y Nivel.
- Pantalla "PULSA ESPACIO" con sus controles; "REQUIERE TECLADO" en `(pointer: coarse)`.
- GUARDAR → `submitScore` → `scores` con `game_id = 'bloque-buster'`; nunca `av_scores`.
- `/salon`, `/juegos/bloque-buster` y badge `JUGABLE` vía `PLAYABLE`, sin tocar esos archivos.
- Actualizar `CLAUDE.md`.

**Fuera de alcance (specs futuras):**

- Sonido (`ball-bounce.mp3`, `break-sound.mp3`).
- Spritesheet del original.
- Controles táctiles.
- Teclas `P` y `Esc` de pausa y selector de nivel.
- Power-ups, bloques con varios golpes, niveles nuevos.
- Física de colisión con los lados de los bloques.
- `best`/`plays` reales, anti-trampas, realtime.
- Tests automatizados.

## Modelo de datos

```ts
// lib/bloque-buster/levels.ts
export type BlockColor =
  "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green" | "gray";
export type LevelBlock = { col: number; row: number; color: BlockColor };
export declare const PATTERNS: LevelBlock[][]; // los 5 patrones de levels.js

// lib/bloque-buster/engine.ts
export type BloqueBusterStats = { score: number; lives: number; level: number };

export type BloqueBusterCallbacks = {
  onStats: (stats: BloqueBusterStats) => void; // solo cuando algún valor cambia
  onGameOver: (finalScore: number) => void; // se pierde la última vida
};

export type BloqueBusterEngine = {
  start(): void; // score 0, 3 vidas, nivel 1, paleta centrada; arranca el loop
  pause(): void; // congela bola, paleta y entrada; conserva el último frame
  resume(): void; // reanuda sin acumular el tiempo pausado
  end(): number; // detiene la partida y devuelve la puntuación
  destroy(): void; // cancela RAF y retira listeners; idempotente
};

export declare function createBloqueBusterEngine(
  canvas: HTMLCanvasElement,
  callbacks: BloqueBusterCallbacks,
): BloqueBusterEngine;

// components/games/registry.ts — nueva entrada
"bloque-buster": {
  component: BloqueBusterGame,
  controls: [{ keys: ["←", "→", "RATÓN"], action: "Mover la paleta" }],
  initialStats: { score: 0, lives: 3, level: 1 },
  maxLives: 3,
},
```

Constantes:

- Grilla: origen `x = 80, y = 80`. Paleta en `y = 560`, 400 px/s con teclado.
- Saque (al empezar, al perder vida y al cambiar de nivel): bola sobre la paleta, `vx = 200 × speed`, `vy = -300 × speed`, sale sola.
- Velocidad por nivel: `speed = min(2, 1.1 ^ (level - 1))`. El patrón es `PATTERNS[(level - 1) % 5]`.
- Rebote en paleta: `offset = clamp((centroBola - centroPaleta) / (paleta.w / 2), -1, 1)`; ángulo desde la vertical `offset × 60°`, con mínimo absoluto de 10° (con el signo del `vx` previo si `offset` es 0); la magnitud es `hypot(200, 300) × speed`.
- Bloques: al colisionar se invierte `vy`, como el original.
- Colores: `cyan`, `magenta`, `yellow`, `green` de la paleta de la plataforma; `red`, `hotpink` y `gray` con tonos neón propios.
- `dt` limitado a 50 ms y dividido en subpasos que muevan la bola 8 px como máximo; un bloque roto por subpaso.
- Teclas: `ArrowLeft`/`ArrowRight` con `preventDefault`; ignoradas con foco en `input`/`textarea` o con el motor pausado/detenido.
- Ratón: `mousemove` sobre el canvas, convertido a coordenadas internas con `getBoundingClientRect`; ignorado con el motor pausado/detenido.
- Fila de `games` para `bloque-buster`: ya sembrada en SPEC 05.

## Plan de implementación

Antes del paso 1: leer en `node_modules/next/dist/docs/01-app` la guía de Client Components (según `AGENTS.md`).

1. **Catálogo.** Sin cambios en `GAMES` ni en `cover-bricks`: se confirma que la entrada encaja. Verificación: `/biblioteca` muestra BLOQUE BUSTER en su posición; `/juegos/bloque-buster/jugar` sigue simulado.
2. **Niveles.** Crear `lib/bloque-buster/levels.ts` con los 5 patrones. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores; los patrones tienen 60, 40, 30, 39 y 39 bloques.
3. **Motor.** Crear `lib/bloque-buster/engine.ts` con la API y las constantes del modelo de datos. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores.
4. **Componente y registro.** Crear `components/games/BloqueBusterGame.tsx` con la forma de `CaidaGame.tsx` (canvas 800×600 `.game-canvas`, motor en `useEffect`, `destroy()` en el cleanup, `paused` → `pause/resume`, `useImperativeHandle` con `start`/`end`) y añadir `bloque-buster` a `PLAYABLE`. Verificación: `npx tsc --noEmit` sin errores; `/juegos/bloque-buster` muestra `JUGABLE`.
5. **Partida y leaderboard.** Sin cambios en `GamePlayer` y sin migración. Verificación: jugar en `/juegos/bloque-buster/jugar` hasta perder y GUARDAR; MCP `execute_sql` muestra la fila con `game_id = 'bloque-buster'`; `/salon` muestra la pestaña con datos reales.
6. **Cierre.** Actualizar `CLAUDE.md`: SPEC 07 en la lista del Proyecto, tres juegos reales, `lib/bloque-buster/` y `BloqueBusterGame.tsx`. Verificación: `npm run build` y `npm run lint` con código 0 y checklist de aceptación en navegador.

## Criterios de aceptación

- [x] `npm run build` y `npm run lint` terminan con código 0.
- [x] La entrada `bloque-buster` de `GAMES` no cambia; sigue en su posición de `/biblioteca` (filtro ARCADE).
- [x] `/juegos/bloque-buster` muestra `cover-bricks` y el badge `JUGABLE`.
- [x] `/juegos/bloque-buster/jugar` muestra "PULSA ESPACIO" con el control "Mover la paleta"; la partida no arranca hasta Espacio o clic.
- [x] La paleta se mueve con ← → y con el ratón, sin salirse del canvas; las flechas no hacen scroll.
- [x] La bola rebota en las paredes izquierda, derecha y superior.
- [x] Golpear con el borde izquierdo de la paleta envía la bola a la izquierda, y con el derecho, a la derecha; nunca sale en vertical pura.
- [x] Romper un bloque suma 10 puntos y muestra un destello en su posición.
- [x] Al romper todos los bloques se carga el siguiente patrón y el HUD sube de nivel; la puntuación se conserva.
- [x] El nivel 6 repite el patrón del nivel 1 con la bola más rápida que en el nivel 5.
- [x] Al caer la bola se pierde una vida en el HUD y se saca de nuevo; los bloques rotos siguen rotos.
- [x] El HUD React muestra Puntuación, Vidas y Nivel en tiempo real.
- [x] El canvas no dibuja marcador, vidas, PAUSA, GAME OVER ni botones de nivel; usa colores neón.
- [x] PAUSA congela el juego e ignora teclas y ratón, con el overlay "EN PAUSA"; REANUDAR continúa sin saltos.
- [x] Perder la tercera vida o pulsar FIN abre el modal con la puntuación real; GUARDAR crea una fila en `scores` con `game_id = 'bloque-buster'` y no añade nada a `av_scores`.
- [x] Escribir iniciales en el modal no mueve la paleta.
- [x] JUGAR DE NUEVO reinicia con puntuación 0, 3 vidas y nivel 1.
- [x] Salir a otra ruta y volver no duplica el loop ni los listeners (velocidad normal).
- [x] En `pointer: coarse` se muestra "REQUIERE TECLADO".
- [x] El canvas ocupa el `.crt-screen` sin deformarse en desktop y en anchos de móvil.
- [x] `/salon` muestra la pestaña BLOQUE BUSTER con datos reales y GLOBAL incluye sus partidas; `/juegos/bloque-buster` muestra su top 10 real y "Mejor global".
- [x] METEORO, CAÍDA y los juegos simulados se comportan igual que antes.
- [x] `CLAUDE.md` menciona SPEC 07, el motor y el componente.

## Decisiones tomadas y descartadas

- **Sí:** convertir el simulado `bloque-buster`. Sus textos ya describen la mecánica.
- **No:** entrada nueva. Dejaría un juego de bloques simulado duplicado.
- **No:** migración en `games`. El id está en la semilla de SPEC 05; sin `GRANT` ni regeneración de tipos.
- **No:** paso de contrato genérico. Ya existe desde SPEC 06.
- **Sí:** neón dibujado en canvas, sin assets. Coherente con METEORO y CAÍDA.
- **No:** spritesheet de Petraheim. Pide crédito al autor y desentona con la plataforma.
- **Sí:** sonido fuera de alcance. Irá en una spec común a todos los juegos.
- **Sí:** niveles en bucle. La puntuación distingue a los jugadores en el leaderboard.
- **No:** terminar con victoria en el nivel 5. Máximo 2.080 puntos y muchos empates.
- **Sí:** velocidad `1.1 ^ (level - 1)` con tope ×2. Reproduce los 5 multiplicadores del original y sigue siendo jugable.
- **Sí:** ángulo según impacto, máximo 60° y mínimo 10°. El jugador puede apuntar y no hay trayectorias en bucle.
- **No:** rebote 1:1. La paleta no influye en la trayectoria.
- **Sí:** ratón y flechas, con una sola fila en la tabla de controles. `GamePlayer` usa la acción como `key` de React.
- **Sí:** la bola sale sola, como el original.
- **No:** saque con Espacio.
- **Sí:** quitar `P`, `Esc` y el selector de nivel. La pausa es el botón PAUSA; saltar de nivel falsea el leaderboard.
- **Sí:** paleta de 81 px y bloques de 64×24, los valores de `game.js`. La documentación de la referencia (162 px, 32×16) está desfasada.
- **Sí:** puntuación dentro del `check` de `scores.score`. Un ciclo de 5 niveles vale 2.080; llegar a 10.000.000 es inalcanzable en la práctica.

## Riesgos

| Riesgo                                                              | Mitigación                                                           |
| ------------------------------------------------------------------- | -------------------------------------------------------------------- |
| A ×2 de velocidad la bola atraviesa la paleta o un bloque           | Subpasos de 8 px como máximo.                                        |
| Pestaña en segundo plano provoca salto de `dt`                      | `dt` limitado a 50 ms.                                               |
| Doble montaje (Strict Mode) o navegación SPA duplica loop/listeners | `destroy()` idempotente en el cleanup; criterio de navegar y volver. |
| `onStats` a 60 fps provoca renders excesivos                        | Emitir solo cuando cambia `score`, `lives` o `level`.                |
| El canvas escalado por CSS desajusta el ratón                       | Convertir con `getBoundingClientRect` en cada `mousemove`.           |
| Teclas hacen scroll o activan botones con foco                      | `preventDefault` en el motor; `blur` al iniciar partida.             |
| Teclas del modal llegan al motor                                    | Ignorar `input`/`textarea`; motor detenido tras `end()`/game over.   |
| `shadowBlur` en 60 bloques baja los fps                             | Glow solo en contornos, bola y paleta; medir en el nivel 1.          |
| APIs de navegador durante el render del servidor                    | Todo acceso a canvas/`window` dentro de `useEffect`.                 |

## Qué **no** está en esta spec

- Sonido, spritesheet y controles táctiles.
- Teclas de pausa y selector de nivel.
- Power-ups, bloques resistentes y niveles nuevos.
- `best`/`plays` reales, anti-trampas y realtime.
- Tests automatizados.

Cada uno de esos puntos, si se aborda, va en su propia spec.
