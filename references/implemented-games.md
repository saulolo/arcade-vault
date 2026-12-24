# Juegos implementados — Arcade Vault

Juegos reales y jugables de la plataforma: tienen motor propio en canvas, entrada en `PLAYABLE` (`components/games/registry.ts`) y leaderboard en Supabase (tablas `games` y `scores`).

Datos de Supabase consultados el 18/12/2026.

## Controles táctiles (SPEC 12 y SPEC 13)

Los 4 juegos reales se juegan en dispositivos táctiles (`pointer: coarse`) con un reproductor inmersivo en vertical y horizontal. Todos muestran el mismo gamepad neón (D-pad + B/A, `references/gamepad-assets/`): carcasa bajo el canvas en vertical; D-pad a la izquierda y B/A a la derecha, sin carcasa, en horizontal. Cada entrada declara `touch: { pad, gesture? }` (`PlayableEntry`); `components/games/TouchControls.tsx` lo dibuja. La partida se pausa sola al girar el dispositivo o al ocultarse la página. El teclado físico sigue funcionando.

| Control | METEORO              | CAÍDA           | BLOQUE BUSTER   | SERPENTINA |
| ------- | -------------------- | --------------- | --------------- | ---------- |
| `↑`     | propulsar            | rotar           | —               | arriba     |
| `↓`     | —                    | bajar (repite)  | —               | abajo      |
| `←`     | rotar izq.           | mover (repite)  | mover paleta    | izquierda  |
| `→`     | rotar der.           | mover (repite)  | mover paleta    | derecha    |
| `A`     | disparar (continuo)  | rotar           | —               | —          |
| `B`     | propulsar            | caída           | —               | —          |
| Gesto   | —                    | —               | arrastre (drag) | swipe      |

`—` = botón atenuado, sin efecto.

## Skins

Regla del proyecto: todo juego real tiene los skins `clasico` (por defecto), `neon` y `retro`, legibles sobre fondo oscuro (ratio ≥ 3:1 en elementos jugables). Sistema en `lib/skins.ts` (`SkinId`, `SKINS`, `DEFAULT_SKIN`, `useSkin()`, elección global en `localStorage` `av_skin`). El juego con skins marca `skins: true` en su `PlayableEntry`, recibe `skin` en `PlayableGameProps` y su motor expone `setSkin(skin)`; `GamePlayer` muestra el selector «TEMA» (barra entre el HUD y el CRT) solo en esos juegos.

| Juego         | Skins                       | Paletas                    |
| ------------- | --------------------------- | -------------------------- |
| METEORO       | `clasico`, `neon`, `retro`  | `lib/meteoro/skins.ts`     |
| CAÍDA         | pendiente                   | —                          |
| BLOQUE BUSTER | `clasico`, `neon`, `retro`  | `lib/bloque-buster/skins.ts` |
| SERPENTINA    | `clasico`, `neon`, `retro`  | `lib/serpentina/skins.ts`  |

## Resumen

| #   | Juego         | id              | Categoría | Spec    | Partidas guardadas | Mejor puntuación |
| --- | ------------- | --------------- | --------- | ------- | ------------------ | ---------------- |
| 1   | METEORO       | `meteoro`       | SHOOTER   | SPEC 04 | 0                  | —                |
| 2   | CAÍDA         | `caida`         | PUZZLE    | SPEC 06 | 0                  | —                |
| 3   | BLOQUE BUSTER | `bloque-buster` | ARCADE    | SPEC 07 | 0                  | —                |
| 4   | SERPENTINA    | `serpentina`    | ARCADE    | SPEC 08 | 1                  | 70 (INVITADO)    |

## 1. METEORO

> Esquiva y pulveriza meteoros en gravedad cero.

- **Motor:** `lib/meteoro/engine.ts` (`createMeteoroEngine`) · **Componente:** `components/games/MeteoroGame.tsx`
- **Origen:** `references/started-games/02-asteroids`
- **HUD:** puntuación, 3 vidas, nivel
- **Controles:**
  - `←` `→`: rotar la nave
  - `↑`: propulsar
  - `ESPACIO`: disparar
- **Skins:** `clasico` (aspecto original), `neon` (negro puro, nave amarillo láser y meteoros violeta como tubos de neón con filamento claro y glow fuerte, disparos y llama rosa, power-up cian), `retro` (monitor vectorial de fósforo verde, sin glow, scanlines cada 3 px; elementos distinguidos por luminosidad y forma: esquinas rectas, disparos cuadrados). Paletas en `lib/meteoro/skins.ts`.

## 2. CAÍDA

> Encaja las piezas antes de que el techo te aplaste.

- **Motor:** `lib/caida/engine.ts` (`createCaidaEngine`) · **Componente:** `components/games/CaidaGame.tsx`
- **Origen:** `references/started-games/03-tetris`
- **Detalles:** tablero 10×20 centrado con caja de siguiente pieza; 8 piezas, incluida la «tuerca» hueca 3×3
- **HUD:** puntuación, nivel, líneas (sin vidas)
- **Controles:**
  - `←` `→`: mover la pieza
  - `↑` / `X`: rotar
  - `↓`: bajar más rápido
  - `ESPACIO`: caída instantánea

## 3. BLOQUE BUSTER

> Rebota la pelota y destruye muros de neón.

- **Motor:** `lib/bloque-buster/engine.ts` (`createBloqueBusterEngine`) · **Componente:** `components/games/BloqueBusterGame.tsx`
- **Origen:** `references/started-games/04-arkanoid`
- **Detalles:** el ángulo de rebote depende del punto de impacto en la paleta; 5 patrones (`lib/bloque-buster/levels.ts`) en bucle con velocidad `min(2, 1.1^(nivel-1))`
- **HUD:** puntuación, 3 vidas, nivel
- **Controles:**
  - `←` `→` / ratón: mover la paleta
- **Skins:** `clasico` (bloques de cristal con borde neón, paleta cian/magenta), `neon` (negro puro, tubos de borde grueso con filamento blanco y glow fuerte, muro violeta, paleta rosa con puntas cian, bola amarilla), `retro` (fósforo verde plano en 3 tonos; las filas se distinguen por tono + trama: sólido, rayas H/V, hueco, ajedrez, puntos; bola cuadrada). Paletas en `lib/bloque-buster/skins.ts`.

## 4. SERPENTINA

> Crece sin morder tu propia cola.

- **Motor:** `lib/serpentina/engine.ts` (`createSerpentinaEngine`) · **Componente:** `components/games/SerpentinaGame.tsx`
- **Origen:** `references/source-assets/snake-assets`
- **Detalles:** grilla 20×15 de celdas de 40 px; `10 × nivel` puntos por fruta; un nivel cada 5 frutas; velocidad `min(16, 7 + nivel)` pasos/s; cola de 2 giros
- **HUD:** puntuación, nivel, frutas (sin vidas)
- **Controles:**
  - `←` `↑` `→` `↓`: girar
  - `W` `A` `S` `D`: girar (alternativa)
- **Skins:** `clasico` (tubo verde con glow, frutas del atlas), `neon` (tubo rosa con núcleo blanco y glow fuerte sobre negro; fruta = anillo cian dibujado en canvas), `retro` (fósforo ámbar plano, casillas sueltas, cola en 4 tonos; fruta = silueta 8-bit de bloques). Paletas en `lib/serpentina/skins.ts`.
- **Aviso:** el atlas de frutas (`public/games/serpentina/fruits.png`) es arte de terceros sin licencia conocida; reemplazar antes de publicar.

## Catálogo simulado (no implementados)

Tienen fila en la tabla `games` de Supabase pero aún usan el jugador simulado: GLOTÓN (`gloton`), INVASORES (`invasores`), ROCAS (`rocas`), RANARIA (`ranaria`), DUELO PIXEL (`duelo-pixel`).
