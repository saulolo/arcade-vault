# Juegos implementados — Arcade Vault

Juegos reales y jugables de la plataforma: tienen motor propio en canvas, entrada en `PLAYABLE` (`components/games/registry.ts`) y leaderboard en Supabase (tablas `games` y `scores`).

Datos de Supabase consultados el 18/12/2026.

## Skins

Regla del proyecto: todo juego real tiene los skins `clasico` (por defecto), `neon` y `retro`, legibles sobre fondo oscuro (ratio ≥ 3:1 en elementos jugables). Sistema en `lib/skins.ts` (`SkinId`, `SKINS`, `DEFAULT_SKIN`, `useSkin()`, elección global en `localStorage` `av_skin`). El juego con skins marca `skins: true` en su `PlayableEntry`, recibe `skin` en `PlayableGameProps` y su motor expone `setSkin(skin)`; `GamePlayer` muestra el selector «TEMA» (barra entre el HUD y el CRT) solo en esos juegos.

| Juego         | Skins                       | Paletas                    |
| ------------- | --------------------------- | -------------------------- |
| METEORO       | pendiente                   | —                          |
| CAÍDA         | pendiente                   | —                          |
| BLOQUE BUSTER | pendiente                   | —                          |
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
