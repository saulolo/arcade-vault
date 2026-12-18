# SPEC 09 — Juego ENJAMBRE · Motor (quinto juego real)

> **Status:** Aprobado
> **Depends on:** SPEC 04, SPEC 06
> **Date:** 2026-12-18
> **Objective:** Crear el motor TypeScript en canvas de ENJAMBRE, una arena top-down donde una chispa esquiva un enjambre que la persigue y crece por oleadas, y detona gemas que multiplican la puntuación.

## Por qué existe esta spec

ENJAMBRE es un juego original del game jam, sin código de referencia en `references/started-games/`. La mecánica, las constantes y el dibujo se definen aquí.

Es el primer juego real de la plataforma con movimiento libre en 8 direcciones y enemigos con IA de persecución. Ningún jugable actual cubre ese hueco: METEORO tiene inercia y disparo, SERPENTINA va por celdas.

Esta parte solo crea el motor con el contrato de SPEC 04/06. La integración en la plataforma va en SPEC 10 (`10-juego-enjambre-integracion.md`) y el leaderboard en SPEC 11 (`11-juego-enjambre-leaderboard.md`).

## Alcance

**Dentro:**

- Módulo de progresión `lib/enjambre/waves.ts`: tamaño de oleada, velocidad del enjambre y tipo de cada zángano.
- Motor `lib/enjambre/engine.ts` con `createEnjambreEngine(canvas, { onStats, onGameOver })` → `start/pause/resume/end/destroy`.
- Arena 800×600 sin muros interiores; la chispa del jugador no sale de ella.
- Movimiento libre en 8 direcciones con flechas y W A S D, velocidad constante y diagonal normalizada.
- Enjambre de zánganos que persiguen a la chispa con aceleración limitada (derrapan y se pasan de largo) y separación entre ellos.
- Dos tipos: zángano (`--magenta`) y veloz (`--yellow`, desde la oleada 4).
- Oleadas de 20 s; cada una suma más zánganos que la anterior, que aparecen desde los bordes tras un aviso de 600 ms.
- Bonus «enjambre limpio» si la arena queda vacía antes de que acabe la oleada.
- Gemas: una a la vez en la arena, caducan a los 7 s. Recogerla suma puntos, sube el multiplicador (máximo ×8) y libera una onda de 150 px que pulveriza los zánganos que alcanza.
- Puntuación por supervivencia, gema y zángano pulverizado, siempre multiplicada; tope `9_999_999`.
- 3 vidas. Un choque quita una vida, reinicia el multiplicador a ×1, despeja los zánganos cercanos y da 2 s de invulnerabilidad.
- Fin de partida al perder la tercera vida.
- Dibujo neón en canvas sin assets: rejilla de puntos, borde, chispa con estela, zánganos triangulares, gema rombo, onda, partículas y avisos de aparición.
- Sin HUD, sin texto, sin overlays de pausa o fin en el canvas.

**Fuera de alcance (specs futuras):**

- Componente React, registro en `PLAYABLE`, catálogo y portada: SPEC 10 (`10-juego-enjambre-integracion.md`).
- Migración, guardado y leaderboard: SPEC 11 (`11-juego-enjambre-leaderboard.md`).
- Sonido.
- Controles táctiles y control con ratón.
- Tecla `P` de pausa: la pausa es el botón PAUSA del HUD.
- Disparo, power-ups distintos de la gema, jefes y obstáculos.
- Vidas extra.
- Selector de dificultad.
- `best`/`plays` reales, anti-trampas y realtime.
- Tests automatizados.

## Modelo de datos

```ts
// lib/enjambre/waves.ts — progresión pura, sin estado
export const WAVE_DURATION_MS = 20_000; // duración de cada oleada
export const MAX_DRONES = 70; // zánganos vivos + avisos pendientes como máximo
export const VELOZ_FROM_WAVE = 4; // primera oleada con veloces
export const VELOZ_EVERY = 4; // 1 de cada 4 apariciones de la oleada es veloz

export type DroneKind = "zangano" | "veloz";

export declare function waveSize(wave: number): number; // 6 + 3 × (wave − 1)
export declare function droneSpeed(wave: number): number; // min(190, 110 + 8 × (wave − 1)) px/s
export declare function droneKind(wave: number, index: number): DroneKind;
// "veloz" si wave ≥ VELOZ_FROM_WAVE y index % VELOZ_EVERY === VELOZ_EVERY − 1; si no, "zangano"

// lib/enjambre/engine.ts
export type EnjambreStats = {
  score: number;
  lives: number; // 3 → 0
  wave: number; // oleada actual, desde 1
  multiplier: number; // 1 → 8
  gems: number; // gemas recogidas en la partida
};

export type EnjambreCallbacks = {
  onStats: (stats: EnjambreStats) => void; // solo cuando algún valor cambia
  onGameOver: (finalScore: number) => void; // se pierde la tercera vida
};

export type EnjambreEngine = {
  start(): void; // score 0, 3 vidas, oleada 1, ×1, 0 gemas, chispa centrada; arranca el loop
  pause(): void; // congela todo y suelta las teclas; conserva el último frame
  resume(): void; // reanuda sin acumular el tiempo pausado
  end(): number; // detiene la partida y devuelve la puntuación
  destroy(): void; // cancela RAF y retira listeners; idempotente
};

export declare function createEnjambreEngine(
  canvas: HTMLCanvasElement,
  callbacks: EnjambreCallbacks,
): EnjambreEngine;

// Estado interno (no exportado)
type Vec = { x: number; y: number };
type Drone = Vec & {
  vx: number;
  vy: number;
  r: number; // 9 zángano, 7 veloz
  maxSpeed: number; // velocidad de la oleada × tipo × variación ±8 %
  accel: number; // 240 zángano, 320 veloz (px/s²)
  kind: DroneKind;
};
type PendingSpawn = Vec & { kind: DroneKind; wave: number; t: number }; // t: ms restantes de aviso
type Gem = Vec & { age: number }; // ms desde que apareció
type Pulse = Vec & { t: number }; // ms desde la detonación
type Particle = Vec & { vx: number; vy: number; life: number; color: string };
```

Constantes (en `lib/enjambre/engine.ts`, salvo las de `waves.ts`):

- Canvas: `WIDTH = 800`, `HEIGHT = 600`, origen arriba a la izquierda.
- Chispa: `PLAYER_RADIUS = 10`, `PLAYER_SPEED = 280` px/s, posición inicial `(400, 300)`, confinada a `[10, 790] × [10, 590]`.
- Vidas: `START_LIVES = 3`, `INVULN_MS = 2000`, `HIT_CLEAR_RADIUS = 180` px.
- Zánganos: radio 9 (zángano) y 7 (veloz); velocidad máxima `droneSpeed(wave)` × 1 (zángano) o × 1.3 (veloz), × un factor aleatorio fijo por zángano en `[0.92, 1.08]`; aceleración 240 y 320 px/s². La velocidad se fija al aparecer con la oleada vigente.
- Separación: dos zánganos a menos de `SEPARATION_RADIUS = 22` px se empujan con `SEPARATION_ACCEL = 400` px/s² escalada por `(1 − d / 22)`.
- Choque: distancia entre centros `< PLAYER_RADIUS + r − 2` (2 px de tolerancia).
- Aparición: cola de avisos; uno cada `SPAWN_INTERVAL_MS = 250`; aviso de `SPAWN_TELEGRAPH_MS = 600` antes de que el zángano sea sólido. Posición al azar sobre el perímetro con 12 px de margen, a `≥ SPAWN_MIN_DIST = 250` px de la chispa (hasta 10 intentos; si no, la esquina más alejada de la chispa). Si zánganos vivos + avisos alcanzan `MAX_DRONES`, la aparición se descarta.
- Oleadas: la 1 empieza al llamar a `start()`. Cada `WAVE_DURATION_MS` sube la oleada y se encolan `waveSize(wave)` apariciones.
- Enjambre limpio: si no quedan zánganos vivos ni avisos pendientes, se espera `CLEAR_DELAY_MS = 1000`, se suman `CLEAR_BONUS = 250 × oleada` (sin multiplicador) y empieza la siguiente oleada con su temporizador a 0.
- Gemas: `GEM_FIRST_MS = 1500` tras `start()`, `GEM_RESPAWN_MS = 2000` tras recogerla o caducar, `GEM_LIFETIME_MS = 7000`, parpadeo los últimos `GEM_BLINK_MS = 2000` (visible 150 ms, oculta 150 ms). Posición al azar con `GEM_MARGIN = 40` px de los bordes y `≥ GEM_MIN_DIST = 150` px de la chispa (hasta 10 intentos; si no, el punto simétrico de la chispa respecto al centro). Rombo de semidiagonal `GEM_SIZE = 12`; se recoge a distancia `< PLAYER_RADIUS + 12`.
- Multiplicador: empieza en 1; `+1` por gema hasta `MULT_MAX = 8`; vuelve a 1 al perder una vida.
- Onda: nace en la gema recogida, radio de 0 a `PULSE_RADIUS = 150` px en `PULSE_DURATION_MS = 300` (lineal). Pulveriza cada zángano sólido con distancia al centro `≤ radio actual + r`. Los avisos pendientes no se ven afectados.
- Puntos: `SURVIVAL_POINTS = 10` × multiplicador por cada 1000 ms de juego; `GEM_POINTS = 100` × multiplicador vigente antes de subirlo; `DRONE_POINTS = 25` × multiplicador vigente cuando la onda lo pulveriza; `CLEAR_BONUS` sin multiplicador. Los zánganos despejados por un choque no dan puntos.
- Tope: `MAX_SCORE = 9_999_999`; la puntuación nunca lo supera.
- Partículas: 6 por zángano pulverizado (su color), 16 `--cyan` al perder una vida; velocidad 60–160 px/s en dirección aleatoria, vida 350 ms; máximo `MAX_PARTICLES = 240` (las más antiguas se descartan).
- Loop: `requestAnimationFrame`; `dt` limitado a 50 ms y dividido en subpasos de 1000/60 ms como máximo (≤ 3 por frame) para que ni la chispa ni un veloz atraviesen nada.

Colores (paleta de la plataforma):

| Elemento                  | Color                                                               | Glow (`shadowBlur`) |
| ------------------------- | ------------------------------------------------------------------- | ------------------- |
| Fondo                     | `#0a0a0f`                                                           | no                  |
| Rejilla de puntos (40 px) | `rgba(0, 245, 255, 0.06)`, puntos de 2×2                            | no                  |
| Borde de la arena         | `rgba(0, 245, 255, 0.35)`, 2 px                                     | 8                   |
| Chispa                    | contorno `#00f5ff` 2 px, núcleo `#ffffff` de radio 4                | 14 (contorno)       |
| Estela de la chispa       | últimas 8 posiciones, `#00f5ff` con alfa 0.3 → 0                    | no                  |
| Zángano                   | triángulo `#ff006e`, relleno alfa 0.25, contorno 1.5 px             | no                  |
| Veloz                     | triángulo `#f5ff00`, relleno alfa 0.25, contorno 1.5 px             | no                  |
| Aviso de aparición        | anillo discontinuo del color del tipo, radio 24 → r, alfa 0.2 → 0.8 | no                  |
| Gema                      | rombo `#00ff88` girando a 2 rad/s, contorno 2 px                    | 12                  |
| Onda                      | circunferencia `#00ff88` 3 px, alfa 1 → 0                           | 10                  |
| Partículas                | color de origen, cuadrados de 2×2                                   | no                  |

Convenciones:

- Los triángulos de los zánganos apuntan en la dirección de su velocidad; se dibujan todos en un único `beginPath` por tipo.
- Glow solo en borde, chispa, gema y onda; nunca en zánganos ni partículas.
- Durante la invulnerabilidad la chispa parpadea: visible 100 ms, oculta 100 ms.
- Teclas por `e.code`: `ArrowUp`/`KeyW` arriba, `ArrowLeft`/`KeyA` izquierda, `ArrowDown`/`KeyS` abajo, `ArrowRight`/`KeyD` derecha. `preventDefault` en las 8.
- El motor guarda un conjunto de teclas pulsadas: `keydown` añade y `keyup` quita. `e.repeat` no cambia nada (la tecla ya está en el conjunto).
- `keydown` se ignora con foco en `input`/`textarea`, con Ctrl, Alt o Meta pulsados, o con el motor pausado o detenido. `keyup` siempre quita la tecla, para que ninguna quede atascada.
- `blur` de `window`, `pause()` y `resume()` vacían el conjunto de teclas.
- Listeners (`keydown`, `keyup` y `blur` en `window`) añadidos en `start()` (una sola vez) y retirados en `destroy()`.
- Dirección = suma de los ejes pulsados, normalizada; teclas opuestas se anulan.
- Persecución: cada zángano acelera hacia la chispa con su `accel` y su velocidad se recorta a `maxSpeed`. Así derrapa al cambiar de rumbo y el jugador puede regatearlo.
- `onStats` se emite al arrancar y después solo cuando cambia `score`, `lives`, `wave`, `multiplier` o `gems`.
- `start()` siempre reinicia: vacía zánganos, avisos, gema, onda y partículas, resetea temporizadores y cancela el RAF previo antes de pedir otro.
- Al perder la tercera vida: se dibuja el último frame, se detiene el loop y se llama a `onGameOver(score)` una sola vez.
- `end()` detiene el loop sin llamar a `onGameOver` y devuelve la puntuación.

## Plan de implementación

1. **Progresión.** Crear `lib/enjambre/waves.ts` con las constantes y las tres funciones del modelo de datos. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores; `waveSize(1) = 6`, `waveSize(10) = 33`, `droneSpeed(1) = 110`, `droneSpeed(11) = 190`, `droneSpeed(20) = 190`; `droneKind(3, 3) = "zangano"` y `droneKind(4, 3) = "veloz"`.
2. **Esqueleto del motor.** Crear `lib/enjambre/engine.ts` con los tipos exportados, el estado encapsulado en el closure, el loop con `dt` limitado y subpasos, `start/pause/resume/end/destroy`, los listeners de teclado y `blur`, el movimiento de la chispa confinada a la arena y el dibujo de fondo, rejilla, borde, chispa y estela. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores; sin `document.getElementById`, `localStorage` ni variables de módulo mutables (`grep`).
3. **Enjambre y oleadas.** Cola de avisos, aparición en el perímetro, persecución con aceleración limitada, separación, oleadas cada 20 s, bonus de enjambre limpio, choque con la chispa, vidas, invulnerabilidad, despeje de 180 px y fin de partida. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores.
4. **Gemas, onda y puntuación.** Aparición y caducidad de la gema, recogida, multiplicador, onda que pulveriza, puntos de supervivencia, gema, zángano y bonus, tope `MAX_SCORE`, partículas y emisión de `onStats` solo al cambiar. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores.

Los criterios de la mecánica se comprueban en el navegador tras SPEC 10 (`10-juego-enjambre-integracion.md`), cuando el motor ya está montado en `/juegos/enjambre/jugar`.

## Criterios de aceptación

- [ ] `npx tsc --noEmit` y `npm run lint` terminan sin errores.
- [ ] `lib/enjambre/engine.ts` exporta `EnjambreStats`, `EnjambreCallbacks`, `EnjambreEngine` y `createEnjambreEngine`; `lib/enjambre/waves.ts` exporta `waveSize`, `droneSpeed`, `droneKind` y sus constantes.
- [ ] El motor no usa globals, `getElementById`, `localStorage` ni assets externos.
- [ ] Al empezar, la chispa está en el centro, la arena está vacía y los 6 primeros zánganos aparecen desde los bordes tras su anillo de aviso, nunca a menos de 250 px de la chispa.
- [ ] Flechas y W A S D mueven la chispa en 8 direcciones; en diagonal no va más rápida; no sale de la arena; las teclas no hacen scroll.
- [ ] Al soltar una tecla, o al cambiar de pestaña y volver, la chispa no se queda moviéndose sola.
- [ ] Los zánganos persiguen a la chispa, derrapan al cambiar ella de rumbo y no se apilan en un único punto.
- [ ] Cada 20 s sube la oleada y llegan `6 + 3 × (oleada − 1)` zánganos nuevos; a partir de la oleada 4 aparecen veloces amarillos, más pequeños y rápidos.
- [ ] Nunca hay más de 70 zánganos entre vivos y avisos.
- [ ] Si la arena queda vacía, 1 s después sube la oleada y se suman `250 × oleada` puntos.
- [ ] Sobrevivir suma `10 × multiplicador` por segundo; la puntuación no avanza en pausa.
- [ ] Hay como mucho una gema a la vez; caduca a los 7 s, parpadeando los últimos 2 s, y reaparece 2 s después.
- [ ] Recoger una gema suma `100 × multiplicador` (el vigente antes de subirlo), sube el multiplicador en 1 hasta ×8 y suma 1 a `gems`.
- [ ] La onda de la gema crece hasta 150 px en 300 ms y pulveriza los zánganos que toca, cada uno `25 × multiplicador`, con partículas de su color.
- [ ] Tocar un zángano quita una vida, devuelve el multiplicador a ×1, elimina sin puntos los zánganos a menos de 180 px y da 2 s de invulnerabilidad con la chispa parpadeando.
- [ ] Durante la invulnerabilidad tocar zánganos no quita vidas.
- [ ] Perder la tercera vida detiene el juego y llama a `onGameOver` una sola vez con la puntuación final.
- [ ] La puntuación nunca supera 9.999.999.
- [ ] `onStats` no se emite en cada frame: solo al arrancar y cuando cambia algún stat.
- [ ] El canvas no dibuja texto, marcador, vidas ni overlays de pausa o fin; usa solo los colores de la tabla.
- [ ] `pause()` congela zánganos, gema, onda, partículas y temporizadores; `resume()` continúa sin saltos ni oleadas adelantadas.
- [ ] Tras `destroy()` no queda ningún RAF ni listener; llamarlo dos veces no falla.
- [ ] Llamar a `start()` dos veces seguidas no duplica el loop (velocidad normal).

## Decisiones tomadas y descartadas

- **Sí:** juego nuevo `enjambre`. Ningún simulado sembrado encaja con una arena de supervivencia contra un enjambre.
- **No:** convertir `gloton`. Es un laberinto con píldora de poder y su texto lo describe así.
- **No:** convertir `rocas`. Repetiría METEORO.
- **Sí:** juego de supervivencia sin disparo. El tema es esquivar; el disparo lo convertiría en otro shooter como METEORO.
- **Sí:** la gema detona una onda. Da al jugador una forma activa de aclarar el enjambre: atraerlo hacia la gema y recogerla en el momento justo.
- **No:** gema solo como multiplicador. Sin forma de reducir el enjambre la arena se llena y la partida depende solo de la velocidad.
- **Sí:** persecución con aceleración limitada. Los zánganos derrapan y el jugador puede regatearlos; con giro instantáneo sería imposible esquivar a 70.
- **No:** boids completos (cohesión y alineación). Más coste y el enjambre se volvería una bola predecible; basta con separación.
- **Sí:** chispa más rápida que cualquier zángano: 280 px/s frente a 267 px/s, el máximo de un veloz (190 × 1.3 × 1.08). Siempre hay salida si el jugador lee la arena.
- **Sí:** oleadas por tiempo (20 s) y no por limpiar la arena. El enjambre crece aunque el jugador solo esquive, que es el tema.
- **Sí:** bonus de enjambre limpio. Premia jugar con la onda y adelanta la oleada siguiente.
- **Sí:** aviso de 600 ms y distancia mínima de 250 px al aparecer. Nadie pierde una vida por un zángano que nace encima.
- **Sí:** tope de 70 zánganos. Mantiene la arena legible y la separación O(n²) en unos 2.400 pares por subpaso.
- **Sí:** veloces desde la oleada 4. Añaden variedad cuando el jugador ya domina el regate básico.
- **Sí:** 3 vidas con despeje de 180 px e invulnerabilidad de 2 s. Evita perder dos vidas seguidas dentro del enjambre.
- **No:** vidas extra. `GamePlayer` pinta `maxLives - lives` corazones vacíos y no admite más vidas que `maxLives`.
- **Sí:** el choque devuelve el multiplicador a ×1. Es el riesgo que equilibra perseguir gemas entre el enjambre.
- **No:** multiplicador que decae con el tiempo. Más difícil de leer en el HUD sin aportar decisiones.
- **Sí:** flechas y W A S D por `e.code`, movimiento mientras se mantiene la tecla. Mismas teclas que SERPENTINA; el resto del contrato, igual que SPEC 04/06.
- **No:** ratón. Seguir el puntero haría el regate trivial y el canvas escalado complica la precisión.
- **No:** tecla `P`. La pausa es el botón PAUSA del HUD.
- **Sí:** `keyup` siempre procesado y `blur` vacía las teclas. Evita movimiento atascado al escribir iniciales o cambiar de ventana.
- **Sí:** subpasos de 1000/60 ms. A 50 ms un veloz recorre más de 13 px, casi el doble de su radio.
- **Sí:** glow solo en borde, chispa, gema y onda. Con 70 zánganos y 240 partículas, `shadowBlur` por elemento baja los fps.
- **Sí:** todo dibujado en canvas, sin assets ni `public/games/enjambre/`. Sin riesgos de licencia.
- **Sí:** módulo `waves.ts` aparte. Las fórmulas de progresión quedan puras y verificables sin canvas.
- **Sí:** tope `MAX_SCORE = 9_999_999` en el motor. El máximo realista ronda 70.000 puntos por minuto con juego perfecto (≈ 210 zánganos/min × 200, 30 gemas/min × 800, 4.800 de supervivencia); harían falta más de 2 horas para llegar al `check` de 10.000.000, pero el tope garantiza que el insert nunca falle.
- **No:** quitar el multiplicador de la supervivencia. Mantener todo multiplicado hace que el multiplicador sea el centro del juego.

## Riesgos

| Riesgo                                                                | Mitigación                                                                         |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Doble montaje (Strict Mode) o navegación SPA duplica loop o listeners | `destroy()` idempotente; `start()` cancela el RAF previo antes de pedir otro.      |
| `onStats` a 60 fps provoca renders excesivos                          | Emitir solo cuando cambia algún stat; la supervivencia suma en bloques de 1 s.     |
| Teclas hacen scroll o activan botones con foco                        | `preventDefault` en las 8 teclas del juego.                                        |
| Teclas del modal (W A S D) llegan al motor                            | `keydown` ignorado en `input`/`textarea`; motor detenido tras game over o `end()`. |
| Tecla atascada al perder el foco                                      | `keyup` siempre procesado; `blur`, `pause()` y `resume()` vacían el conjunto.      |
| `shadowBlur` con muchos elementos baja los fps                        | Glow solo en 4 tipos de elemento; zánganos en un `beginPath` por tipo.             |
| Separación O(n²) cara                                                 | Tope de 70 zánganos; comparación por distancia al cuadrado antes de `sqrt`.        |
| Pestaña en segundo plano provoca salto de `dt`                        | `dt` limitado a 50 ms y `resume()` reinicia `lastTime`.                            |
| Un zángano rápido atraviesa la chispa sin chocar                      | Subpasos de 1000/60 ms como máximo.                                                |
| Zángano que nace sobre la chispa                                      | Aviso de 600 ms y distancia mínima de 250 px.                                      |
| La puntuación supera el `check` de `scores.score`                     | Tope `MAX_SCORE = 9_999_999` aplicado en cada suma.                                |

## Qué **no** está en esta spec

- Componente React, registro, catálogo, portada, migración y leaderboard (SPEC 10 y SPEC 11).
- Sonido, controles táctiles, ratón y tecla `P`.
- Disparo, power-ups adicionales, jefes, obstáculos y vidas extra.
- Selector de dificultad.
- `best`/`plays` reales, anti-trampas y realtime.
- Tests automatizados.

Cada uno de esos puntos, si se aborda, va en su propia spec.
