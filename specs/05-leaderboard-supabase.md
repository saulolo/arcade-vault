# SPEC 05 — Leaderboard real en Supabase (tablas `games` y `scores`)

> **Status:** Implementado
> **Depends on:** SPEC 03, SPEC 04
> **Date:** 2026-11-27
> **Objective:** Crear las tablas `games` y `scores` en Supabase para que las partidas de los juegos jugables (hoy METEORO) se guarden ahí y `/salon` y `/juegos/[id]` muestren un leaderboard real, global y por juego.

## Por qué existe esta spec

SPEC 03 dejó Supabase conectado pero sin tablas. SPEC 04 trajo el primer juego real, pero su puntuación final solo llega a `av_scores` (localStorage) y nadie la ve: `/salon` y `/juegos/[id]` siguen mostrando `seededScores` falsos.

Esta spec cierra ese ciclo solo para los juegos jugables. Auth real queda fuera: las puntuaciones son anónimas, identificadas por las iniciales del modal.

## Alcance

**Dentro:**

- Migración `supabase/migrations/<YYYYMMDDHHMMSS>_create_games_and_scores.sql` con las tablas `games` y `scores`, índices, RLS y semilla de los 9 ids de `GAMES`.
- Aplicar la migración con MCP `apply_migration` y regenerar `types/database.ts` con `generate_typescript_types`.
- Lectura server en `lib/leaderboard/server.ts`: top 10 por juego y top 10 global de juegos jugables.
- Escritura cliente en `lib/leaderboard/client.ts`: insertar una partida.
- `GamePlayer`: para ids en `PLAYABLE`, el modal guarda en Supabase en vez de `av_scores`, con estados GUARDANDO / ERROR + REINTENTAR / GUARDADA.
- `/salon`: chip `GLOBAL` primero en `hall-tabs`; pestaña GLOBAL y pestañas de juegos jugables con datos reales; pestañas de juegos simulados sin cambios (`seededScores`).
- Pestaña GLOBAL con columna `JUEGO` (RANGO, JUGADOR, JUEGO, PUNTUACIÓN, FECHA).
- Estado vacío en pestañas reales: "SÉ EL PRIMERO" + botón `JUGAR` a `/juegos/<id>/jugar` (en GLOBAL, a METEORO); podio con huecos `---` si hay menos de 3 filas.
- Estado error en pestañas reales: aviso "SIN SEÑAL" sin romper la página; las pestañas simuladas siguen funcionando.
- Fila "TU MEJOR MARCA" oculta en GLOBAL y en pestañas de juegos jugables; se mantiene como hoy en las simuladas.
- `/juegos/[id]` para jugables: tabla con el top 10 real y "Mejor global" con la puntuación más alta real (`—` si no hay filas); mismos estados vacío/error.
- Input de iniciales del modal con `maxLength={16}`.
- Actualizar `CLAUDE.md` (tablas, `lib/leaderboard/`, flujo de guardado).

**Fuera de alcance (specs futuras):**

- Auth real (Supabase Auth) y columna `user_id` en `scores`: spec de auth.
- "TU MEJOR MARCA" real: depende de auth.
- Migrar el catálogo a la base de datos: `lib/games.ts` sigue siendo la fuente de verdad visual.
- Guardar en Supabase las partidas de juegos simulados: siguen en `av_scores`.
- Migrar o sincronizar puntuaciones antiguas de `av_scores` a Supabase.
- Anti-trampas (validación server, firmas, rate limit).
- Realtime (actualización en vivo del leaderboard), paginación, filtros por fecha (semanal/mensual).
- `best` y `plays` reales en `GameCard` y en la landing.
- Ranking por jugador (agrupado por nombre).
- Tests automatizados.

## Modelo de datos

```sql
-- supabase/migrations/<YYYYMMDDHHMMSS>_create_games_and_scores.sql
create table public.games (
  id         text primary key,                 -- slug de lib/games.ts ("meteoro")
  title      text not null,
  created_at timestamptz not null default now()
);

create table public.scores (
  id         bigint generated always as identity primary key,
  game_id    text not null references public.games(id),
  name       text not null check (char_length(btrim(name)) between 1 and 16),
  score      integer not null check (score >= 0 and score <= 10000000),
  created_at timestamptz not null default now()
);

create index scores_game_score_idx on public.scores (game_id, score desc);
create index scores_score_idx on public.scores (score desc);

-- RLS: lectura pública de ambas; inserción pública solo en scores; sin update/delete
alter table public.games  enable row level security;
alter table public.scores enable row level security;
-- policy select on games  to anon, authenticated using (true)
-- policy select on scores to anon, authenticated using (true)
-- policy insert on scores to anon, authenticated with check (true)  -- los checks de columna validan

-- Semilla: los 9 ids de GAMES con su title
insert into public.games (id, title) values ('meteoro', 'METEORO'), ('bloque-buster', 'BLOQUE BUSTER'), ...;
```

```ts
// lib/leaderboard/server.ts  (solo Server Components; usa lib/supabase/server.ts)
export type LeaderRow = {
  rank: number; // 1..10
  name: string;
  score: number;
  date: string; // "dd/mm/aaaa" desde created_at, formateado en servidor
  gameId: string; // usado en GLOBAL para la columna JUEGO (título vía getGame)
};
export type LeaderResult = { ok: true; rows: LeaderRow[] } | { ok: false };

export declare function getGameTop(
  gameId: string,
  limit?: number,
): Promise<LeaderResult>; // limit 10
export declare function getGlobalTop(
  gameIds: string[],
  limit?: number,
): Promise<LeaderResult>; // ids de PLAYABLE

// lib/leaderboard/client.ts  (solo Client Components; usa lib/supabase/client.ts)
export declare function submitScore(entry: {
  gameId: string;
  name: string;
  score: number;
}): Promise<{ ok: boolean }>;

// components/HallOfFame.tsx — nuevas props desde app/salon/page.tsx (Server Component)
type HallOfFameProps = {
  global: LeaderResult;
  byGame: Record<string, LeaderResult>; // solo ids de PLAYABLE
};
```

Convenciones:

- Orden del top: `score desc, created_at asc` (empate: gana quien llegó antes).
- Cada partida es una fila; el mismo nombre puede aparecer varias veces.
- `name` se guarda con `trim()`; el modal ya lo propone desde `av_user` o "INVITADO".
- `av_scores` no cambia de formato y sigue usándose solo para juegos simulados.
- Solo publishable key; ninguna secret key.

## Plan de implementación

Antes del paso 1: leer en `node_modules/next/dist/docs/01-app` las guías de data fetching en Server Components, `Suspense`/streaming y `cacheComponents` (según `AGENTS.md`).

1. **Migración.** Crear el archivo SQL del modelo de datos, aplicarlo con MCP `apply_migration` y regenerar `types/database.ts`. Verificación: MCP `list_tables` muestra `games` (9 filas) y `scores`; MCP `get_advisors` (security) sin avisos de RLS; `npx tsc --noEmit` sin errores.
2. **Capa de datos.** Crear `lib/leaderboard/server.ts` y `lib/leaderboard/client.ts` con la API del modelo de datos; errores de Supabase devuelven `{ ok: false }` sin lanzar. Verificación: `npx tsc --noEmit` y `npm run lint` sin errores.
3. **Guardado en `GamePlayer`.** Para ids en `PLAYABLE`, GUARDAR llama a `submitScore` en vez de `saveScore`: botón deshabilitado con texto "GUARDANDO…", error con "REINTENTAR", éxito con el toast actual. Input con `maxLength={16}`. Juegos simulados sin cambios. Verificación: partida de METEORO guardada aparece en `scores` (MCP `execute_sql`); `av_scores` no recibe la entrada; `/juegos/caida/jugar` sigue guardando en `av_scores`.
4. **`/salon`.** `app/salon/page.tsx` obtiene `getGlobalTop` y `getGameTop` por cada id de `PLAYABLE` y los pasa a `HallOfFame` dentro de `<Suspense>`. `HallOfFame` añade el chip `GLOBAL` (pestaña inicial), columna `JUEGO` en GLOBAL, estados vacío/error, podio con `---` y oculta "TU MEJOR MARCA" en pestañas reales. Verificación: GLOBAL y METEORO muestran la partida del paso 3; CAÍDA sigue con datos simulados.
5. **`/juegos/[id]`.** Para jugables, la tabla y "Mejor global" usan `getGameTop` (dentro de `<Suspense>`), con los mismos estados vacío/error. Verificación: `/juegos/meteoro` muestra el top real; `/juegos/caida` sin cambios.
6. **Cierre.** Actualizar `CLAUDE.md`. Verificación: `npm run build` y `npm run lint` con código 0 y checklist de aceptación en navegador.

## Criterios de aceptación

- [x] `npm run build` y `npm run lint` terminan con código 0.
- [x] Existe `supabase/migrations/<timestamp>_create_games_and_scores.sql` y está aplicada en el proyecto `fdgofioxluntopwullcf`.
- [x] `games` contiene exactamente los 9 ids de `GAMES` con su `title`.
- [x] `types/database.ts` incluye `games` y `scores` y no se editó a mano.
- [x] RLS está activo en ambas tablas; con la publishable key un `update` o `delete` sobre `scores` no afecta filas.
- [x] Un insert con `name` vacío, `name` de 17+ caracteres o `score` negativo es rechazado por la base de datos.
- [x] Terminar una partida de METEORO y pulsar GUARDAR crea una fila en `scores` con `game_id = 'meteoro'`, las iniciales y la puntuación del modal.
- [x] Guardar una partida de METEORO no añade ninguna entrada a `av_scores`.
- [x] Mientras inserta, el botón muestra "GUARDANDO…" y está deshabilitado; con la red cortada aparece el error con "REINTENTAR".
- [x] El input de iniciales no admite más de 16 caracteres.
- [x] `/salon` abre en la pestaña `GLOBAL`, con columnas RANGO, JUGADOR, JUEGO, PUNTUACIÓN y FECHA, ordenada por puntuación descendente, máximo 10 filas.
- [x] La pestaña METEORO de `/salon` muestra la partida recién guardada tras recargar.
- [x] Con `scores` vacía, GLOBAL y METEORO muestran "SÉ EL PRIMERO" y el botón `JUGAR` lleva a `/juegos/meteoro/jugar`.
- [x] Con 1 o 2 filas, el podio muestra `---` en los puestos vacíos sin errores en consola.
- [x] Con Supabase inalcanzable (URL inválida en `.env.local`), GLOBAL y METEORO muestran "SIN SEÑAL" y la pestaña CAÍDA sigue mostrando datos.
- [x] "TU MEJOR MARCA" no aparece en GLOBAL ni en METEORO; sí aparece en pestañas simuladas con sesión iniciada.
- [x] `/juegos/meteoro` muestra el top 10 real y "Mejor global" igual a la puntuación más alta de `scores` para `meteoro` (`—` si no hay filas).
- [x] `/juegos/caida`, `/juegos/caida/jugar` y las pestañas de juegos simulados de `/salon` se comportan igual que en SPEC 04.
- [x] `CLAUDE.md` menciona las tablas `games`/`scores`, `lib/leaderboard/` y que los jugables guardan en Supabase.

## Decisiones tomadas y descartadas

- **Sí:** tabla `games` mínima (`id`, `title`, `created_at`). Da integridad referencial a `scores` sin duplicar el catálogo.
- **No:** migrar el catálogo completo a la base de datos. Toca todas las pantallas; `lib/games.ts` sigue siendo la fuente visual.
- **No:** columnas completas del tipo `Game` en la tabla. Duplicarían `lib/games.ts` sin usarse.
- **Sí:** sembrar los 9 ids. Los juegos que se vuelvan reales no necesitan migración de semilla.
- **Sí:** leaderboard con lectura y escritura reales, vista global y por juego. Decisión del usuario.
- **Sí:** GLOBAL = top 10 de partidas de todos los jugables mezclados, con columna `JUEGO`. Crece sola al registrar juegos nuevos.
- **No:** mejor marca por juego o ranking por jugador en GLOBAL.
- **Sí:** cada partida es una fila, top 10. Comportamiento clásico de arcade y SQL simple.
- **No:** agrupar por nombre. Sin identidad real, agrupar iniciales mezcla jugadores distintos.
- **Sí:** identidad = iniciales del modal, anónimo. No hay auth real todavía.
- **No:** `user_id` o nombre de `av_user` como identidad. La sesión es falsa; `user_id` llega con la spec de auth.
- **Sí:** solo jugables escriben y leen en Supabase. Evita llenar la base de datos con puntuaciones simuladas.
- **Sí:** Supabase reemplaza a `av_scores` para jugables. Sin doble escritura ni sincronización.
- **No:** doble escritura o fallback a `av_scores`. Dos fuentes de verdad divergentes.
- **Sí:** escritura desde el cliente (`client.ts`) y lectura en Server Components (`server.ts`). Encaja con los clientes de SPEC 03 y no requiere route handlers.
- **No:** `POST/GET /api/scores`. Más código sin beneficio mientras no haya validación server.
- **Sí:** RLS con select e insert públicos, sin update/delete; validación con `check` de columna. Mínimo razonable sin auth.
- **Sí:** tope `score <= 10000000` y `name` de 1–16 caracteres. Frena basura evidente sin pretender ser anti-trampas.
- **Sí:** `HallOfFame` sigue siendo Client Component (pestañas) y recibe los datos como props desde `app/salon/page.tsx`. Mantiene la interacción sin pedir datos desde el navegador.
- **Sí:** estados vacío "SÉ EL PRIMERO" y error "SIN SEÑAL". Muestran la realidad en vez de esconderla.
- **No:** fallback a `seededScores` en pestañas reales. Ocultaría fallos y mezclaría datos falsos con reales.
- **Sí:** ocultar "TU MEJOR MARCA" en pestañas reales. Sin `user_id` no existe "tu" marca.
- **No:** calcularla por iniciales o mantenerla falsa.

## Riesgos

| Riesgo                                                                                  | Mitigación                                                                                                  |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Cualquiera con la publishable key puede insertar puntuaciones falsas                    | Aceptado en el prototipo; `check` de columna limita valores. Anti-trampas y auth van en specs propias.      |
| `cacheComponents: true` exige `Suspense` alrededor de datos dinámicos (`cookies()`)     | Leer las guías antes del paso 1; envolver las lecturas en `<Suspense>` en `/salon` y `/juegos/[id]`.        |
| `/juegos/[id]` usa `generateStaticParams`; la lectura real podría quedar cacheada/vieja | Lectura dinámica dentro de `<Suspense>`; criterio de aceptación "aparece tras recargar".                    |
| Proyecto Supabase pausado (plan free)                                                   | `{ ok: false }` → "SIN SEÑAL"; las pestañas simuladas siguen funcionando.                                   |
| Semilla de `games` desalineada con `GAMES` al añadir juegos                             | Documentar en `CLAUDE.md` que un juego nuevo necesita su fila en `games` (migración) si no estaba sembrado. |
| Formato de fecha distinto entre servidor y cliente (hidratación)                        | Fecha formateada en `lib/leaderboard/server.ts` como string `dd/mm/aaaa`; el cliente no la reformatea.      |
| Doble clic en GUARDAR inserta dos filas                                                 | Botón deshabilitado mientras `submitScore` está en curso y oculto tras éxito.                               |

## Qué **no** está en esta spec

- Auth real, `user_id` y "TU MEJOR MARCA" real.
- Catálogo completo en base de datos.
- Puntuaciones de juegos simulados en Supabase y migración de `av_scores`.
- Anti-trampas, Realtime, paginación y filtros por fecha.
- `best`/`plays` reales en tarjetas y landing.
- Ranking agrupado por jugador.
- Tests automatizados.

Cada uno de esos puntos, si se aborda, va en su propia spec.
