# SPEC 11 — Juego ENJAMBRE · Leaderboard y cierre

> **Status:** Aprobado
> **Depends on:** SPEC 10, SPEC 05
> **Date:** 2026-12-18
> **Objective:** Añadir la fila `enjambre` a la tabla `games` con una migración para que sus partidas se guarden en `scores` y aparezcan en `/salon` y `/juegos/enjambre`, y cerrar la documentación del juego.

## Por qué existe esta spec

`scores.game_id` es una FK a `games.id`. La semilla de SPEC 05 solo tiene los 9 ids originales del catálogo, y `enjambre` no está entre ellos. Sin su fila, el insert de `submitScore` falla y el modal muestra el error.

El resto del leaderboard ya funciona por `PLAYABLE` desde SPEC 10 (`10-juego-enjambre-integracion.md`): `/salon`, la pestaña GLOBAL y el top de `/juegos/enjambre`. Esta parte añade la fila, verifica el ciclo completo y actualiza la documentación.

## Alcance

**Dentro:**

- Migración `supabase/migrations/20261218120000_add_enjambre_game.sql` con el `insert` de `('enjambre', 'ENJAMBRE')`, aplicada con MCP `apply_migration`.
- Verificación con MCP `execute_sql` de la fila en `games` y de las partidas guardadas en `scores`.
- GUARDAR → `submitScore` → `scores` con `game_id = 'enjambre'`, nunca `av_scores`.
- `/salon`: pestaña ENJAMBRE con datos reales y partidas en GLOBAL; `/juegos/enjambre`: top 10 real y "Mejor global". Todo vía `PLAYABLE`, sin tocar esos archivos.
- Cierre: actualizar `CLAUDE.md` y `references/implemented-games.md`.
- `npm run build` y `npm run lint` con código 0.

**Fuera de alcance (specs futuras):**

- `GRANT`, policies o columnas nuevas.
- Regenerar `types/database.ts`.
- `best`/`plays` reales en el catálogo.
- Anti-trampas o validación de la puntuación en servidor.
- Realtime del leaderboard.
- Sonido.
- Controles táctiles.
- Tecla `P` de pausa.
- Tests automatizados.

## Modelo de datos

```sql
-- supabase/migrations/20261218120000_add_enjambre_game.sql
-- GAME JAM ENJAMBRE: fila del juego nuevo para la FK scores.game_id → games.id.
insert into public.games (id, title)
values ('enjambre', 'ENJAMBRE')
on conflict (id) do nothing;
```

```ts
// Flujo existente, sin cambios de código (lib/leaderboard/client.ts)
await submitScore({ gameId: "enjambre", name, score }); // nunca lanza; inserta en public.scores

// Lecturas existentes (lib/leaderboard/server.ts), que ya incluyen enjambre por PLAYABLE
getGameTop("enjambre"); // top 10 score desc, created_at asc
getGlobalTop(Object.keys(PLAYABLE)); // GLOBAL con columna JUEGO = ENJAMBRE
```

Fila resultante en `public.games`: `id = 'enjambre'`, `title = 'ENJAMBRE'`, `created_at` = momento de aplicar la migración.

Convenciones:

- El timestamp del nombre de la migración (`20261218120000`) es posterior a las dos migraciones existentes (`20261127200932`, `20261127201421`).
- `on conflict (id) do nothing` hace la migración idempotente si se reaplica.
- Solo se añade una fila: las policies y `GRANT` de SPEC 05 ya cubren cualquier `game_id` nuevo.
- La puntuación guardada nunca supera `9_999_999` (tope del motor), dentro del `check` `score between 0 and 10000000`.

Consultas de verificación (MCP `execute_sql`):

```sql
select id, title from public.games where id = 'enjambre';
select game_id, name, score, created_at from public.scores
  where game_id = 'enjambre' order by created_at desc limit 5;
```

Documentación del cierre:

- `CLAUDE.md`, sección Project: añadir las specs de ENJAMBRE a la lista de specs (`Implementado`) y ENJAMBRE a la lista de juegos reales.
- `CLAUDE.md`, sección Routes and structure: línea nueva `ENJAMBRE: lib/enjambre/engine.ts (createEnjambreEngine, same handle shape; arena top-down 800×600, arrows + WASD in 8 directions, swarm that chases with limited acceleration and grows every 20 s wave, gem → multiplier up to ×8 and 150 px pulse, 3 lives; progression in lib/enjambre/waves.ts; no assets, sound or P key) + components/games/EnjambreGame.tsx`.
- `CLAUDE.md`: mencionar que `enjambre` se añadió a `games` con migración propia (fuera de la semilla de SPEC 05).
- `references/implemented-games.md`: fila 5 en la tabla Resumen (`ENJAMBRE`, `enjambre`, `ARCADE`, spec, partidas y mejor puntuación consultadas con MCP) y sección `## 5. ENJAMBRE` con `short`, motor, componente, origen «original (game jam)», detalles, HUD (puntuación, 3 vidas, nivel = oleada, Multi, Gemas) y controles (← ↑ → ↓ y W A S D: moverse). Actualizar la fecha de consulta de Supabase.

## Plan de implementación

1. **Migración.** Crear `supabase/migrations/20261218120000_add_enjambre_game.sql` con el `insert` del modelo de datos y aplicarla con MCP `apply_migration` (nombre `add_enjambre_game`). Verificación: MCP `execute_sql` `select id, title from public.games where id = 'enjambre'` devuelve una fila con `title = 'ENJAMBRE'`.
2. **Guardado.** Sin cambios de código. Jugar en `/juegos/enjambre/jugar` hasta perder y GUARDAR con unas iniciales. Verificación: el modal muestra GUARDANDO… y el toast de éxito; MCP `execute_sql` devuelve la fila en `scores` con `game_id = 'enjambre'` y la puntuación del modal; `localStorage.av_scores` no recibe la entrada.
3. **Leaderboard.** Sin cambios de código. Verificación: `/salon` muestra la pestaña ENJAMBRE con la partida y GLOBAL la incluye con JUEGO = ENJAMBRE; `/juegos/enjambre` muestra el top 10 real y "Mejor global".
4. **Cierre.** Actualizar `CLAUDE.md` y `references/implemented-games.md` como indica el modelo de datos. Verificación: `npm run build` y `npm run lint` con código 0; checklist de aceptación de las tres specs en el navegador.

## Criterios de aceptación

- [ ] `supabase/migrations/20261218120000_add_enjambre_game.sql` existe y solo contiene el `insert` de `enjambre`.
- [ ] MCP `execute_sql` `select id, title from public.games where id = 'enjambre'` devuelve `enjambre | ENJAMBRE`.
- [ ] Reaplicar la migración no falla ni duplica la fila.
- [ ] Perder la tercera vida o pulsar FIN y luego GUARDAR crea una fila en `scores` con `game_id = 'enjambre'` y la puntuación del modal.
- [ ] GUARDAR no añade nada a `av_scores` en `localStorage`.
- [ ] Sin conexión (o con Supabase caído), GUARDAR muestra REINTENTAR y no rompe la página.
- [ ] `/salon` muestra la pestaña ENJAMBRE con datos reales, sin "TU MEJOR MARCA"; con la tabla vacía muestra "SÉ EL PRIMERO" + JUGAR.
- [ ] La pestaña GLOBAL de `/salon` incluye las partidas de ENJAMBRE con JUEGO = ENJAMBRE.
- [ ] `/juegos/enjambre` muestra su top 10 real (`score desc`, fecha `dd/mm/aaaa`) y "Mejor global".
- [ ] `types/database.ts`, las policies y los `GRANT` no cambian.
- [ ] `CLAUDE.md` menciona las specs de ENJAMBRE, `lib/enjambre/engine.ts`, `lib/enjambre/waves.ts`, `EnjambreGame.tsx` y la migración de `enjambre`.
- [ ] `references/implemented-games.md` incluye ENJAMBRE en el Resumen y en su propia sección con HUD y controles.
- [ ] `npm run build` y `npm run lint` terminan con código 0.
- [ ] METEORO, CAÍDA, BLOQUE BUSTER, SERPENTINA y los juegos simulados guardan y muestran su leaderboard igual que antes.

## Decisiones tomadas y descartadas

- **Sí:** migración nueva con la fila `enjambre`. El id no está en la semilla de SPEC 05 y la FK de `scores.game_id` la exige.
- **Sí:** `on conflict (id) do nothing`. La migración es idempotente si se aplica dos veces por error.
- **No:** editar la migración de SPEC 05 para añadir el id. Ya está aplicada en el remoto; las migraciones son inmutables.
- **No:** `GRANT` ni policies nuevas. Las de SPEC 05 son por tabla y cubren cualquier `game_id`.
- **No:** regenerar `types/database.ts`. Solo cambian datos, no el esquema.
- **Sí:** timestamp `20261218120000`, fecha de la spec. Queda después de las migraciones existentes.
- **Sí:** guardado y lecturas sin cambios de código. `submitScore`, `getGameTop` y `getGlobalTop` ya trabajan con cualquier id de `PLAYABLE`.
- **Sí:** aplicar con MCP `apply_migration`. El proyecto no usa CLI ni Docker de Supabase.
- **Sí:** puntuación dentro del `check` de `scores.score` gracias al tope `MAX_SCORE = 9_999_999` del motor (SPEC 09 (`09-juego-enjambre-motor.md`)).
- **Sí:** las specs se nombran en `CLAUDE.md` como SPEC 09–11.
- **No:** actualizar `references/game-suggestions-todo.md`. Es del agente `game-planner`, que sincroniza el estado en su siguiente ronda.

## Riesgos

| Riesgo                                                             | Mitigación                                                                                |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Falta la fila en `games` y el guardado falla por FK                | Paso 1 con verificación por `execute_sql` antes de probar GUARDAR.                        |
| La migración se aplica dos veces                                   | `on conflict (id) do nothing`.                                                            |
| Puntuación supera el `check` de `scores.score`                     | Tope `MAX_SCORE = 9_999_999` en el motor.                                                 |
| La migración local y el remoto divergen                            | Aplicar con `apply_migration` el mismo SQL del archivo y comprobar con `list_migrations`. |
| `npm run build` se detiene con `SecurityFatalError`                | Reintentar el mismo comando, como indica `CLAUDE.md`.                                     |
| Lecturas dinámicas en el cuerpo de la página rompen `/juegos/[id]` | No se tocan las páginas: `RealBest` y `RealLeaderboard` ya van en su `<Suspense>`.        |

## Qué **no** está en esta spec

- `GRANT`, policies, columnas nuevas y regeneración de tipos.
- `best`/`plays` reales, anti-trampas y realtime.
- Sonido, controles táctiles y tecla `P`.
- Tests automatizados.

Cada uno de esos puntos, si se aborda, va en su propia spec.
