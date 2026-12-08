# Piezas de integración de un juego jugable

Checklist que toda spec de `/nuevo-juego` cubre. Origen: SPEC 04 (METEORO) y SPEC 05 (leaderboard). `<id>` es el slug del juego, `<Name>` su nombre en PascalCase. Cada pieza es un paso del plan que deja el sistema funcional y termina en su verificación.

## 0. Contrato genérico (condicional)

Solo si la Fase 1 detectó acoplamiento a METEORO. Contenido en [`contrato-generico.md`](contrato-generico.md). Va primero: los pasos siguientes ya escriben contra el contrato genérico.

## 1. Catálogo y portada

- Entrada en `GAMES` (`lib/games.ts`) con el tipo `Game` actual; `best`/`plays` simulados.
- Si convierte un simulado: se edita esa entrada (id intacto) en vez de añadir otra.
- Portada: clase `cover-<id>` en `app/globals.css`, en el estilo de las portadas existentes (fondo, siluetas neón del juego).
- Verificación: `/biblioteca` lo muestra en su posición; `/juegos/<id>` y `/juegos/<id>/jugar` responden (aún simulado); `npm run build` sin errores.

## 2. Motor `lib/<id>/engine.ts`

Port del juego a TypeScript sin framework, con la forma de `lib/meteoro/engine.ts`:

- `create<Name>Engine(canvas, { onStats, onGameOver })` → `{ start, pause, resume, end, destroy }`.
- `start()` reinicia la partida (puntuación 0, estado inicial) y arranca el loop; `pause()` congela el update y conserva el último frame; `end()` detiene y devuelve la puntuación; `destroy()` cancela `requestAnimationFrame` y retira listeners, idempotente.
- Estado encapsulado: sin globals, sin `getElementById`, sin `window.*` compartido. Listeners de teclado añadidos en `start()`, retirados en `destroy()`.
- `preventDefault` de las teclas del juego; ignora eventos con foco en `input`/`textarea`.
- `dt` limitado a 50 ms (o el paso fijo del original si es por ticks, como un juego de caída por intervalos).
- `onStats` solo cuando algún valor cambia (contadores de tiempo redondeados a 0.1).
- El canvas dibuja solo el juego: HUD, "GAME OVER", "PAUSA" y pantallas de inicio del original se eliminan (los lleva la plataforma).
- Constantes con los mismos valores que el original, salvo decisión explícita en la spec.
- Colores de la paleta neón con glow (`shadowBlur`) en contornos y proyectiles, no en partículas masivas.
- Assets del original → `public/games/<id>/`, cargados por el motor con rutas absolutas `/games/<id>/...`.
- Verificación: `npx tsc --noEmit` y `npm run lint` sin errores.

## 3. Componente y registro

- `components/games/<Name>Game.tsx`: Client Component con la forma de `components/games/MeteoroGame.tsx` (`callbacksRef` para callbacks frescos, motor creado en `useEffect` con `destroy()` en el cleanup, `paused` sincronizado con `pause/resume`, `useImperativeHandle` con `start`/`end`). Canvas con clase `game-canvas` y resolución interna 4:3 (800×600 salvo que el juego pida otra proporción decidida en la spec).
- Alta en `PLAYABLE` (`components/games/registry.ts`). Con eso `GameCard` y `/juegos/[id]` muestran `JUGABLE`, `/salon` crea su pestaña real y lo incluye en GLOBAL, y `/juegos/<id>` usa el top real: todo vía `PLAYABLE`, sin tocar esos archivos.
- Verificación: `npx tsc --noEmit` sin errores.

## 4. `GamePlayer`

- HUD React con los stats del juego (puntuación siempre; vidas, nivel y extras según la spec).
- Pantalla de inicio "PULSA ESPACIO" con la tabla de controles del juego; "REQUIERE TECLADO" en `(pointer: coarse)`.
- PAUSA/REANUDAR, FIN, JUGAR DE NUEVO y `onGameOver` → modal: ya funcionan para cualquier id de `PLAYABLE`; la spec solo verifica.
- GUARDAR llama a `submitScore` (`lib/leaderboard/client.ts`) → tabla `scores`; nunca `av_scores`.
- Verificación: partida completa en `/juegos/<id>/jugar` hasta guardar; MCP `execute_sql` muestra la fila con `game_id = '<id>'`.

## 5. Leaderboard en Supabase

- Id **no** sembrado: migración `supabase/migrations/<YYYYMMDDHHMMSS>_add_<id>_game.sql` con `insert into public.games (id, title) values ('<id>', '<TITLE>');`, aplicada con MCP `apply_migration`. Sin ella el insert en `scores` falla por la FK y el modal muestra "SIN SEÑAL". Solo añade filas: no hacen falta `GRANT` nuevos ni regenerar `types/database.ts`.
- Id ya sembrado (simulado convertido): sin migración; registrarlo en Decisiones.
- Verificación: MCP `execute_sql` `select * from games where id = '<id>'` devuelve la fila.

## 6. Cierre

- `CLAUDE.md`: añadir la spec a la lista del Proyecto, el motor `lib/<id>/engine.ts` y el componente; actualizar "METEORO es el único juego real" si deja de ser cierto.
- Verificación: `npm run build` y `npm run lint` con código 0 y checklist de aceptación en navegador.

## Criterios de aceptación estándar

Adaptar el texto al juego y añadir los de su mecánica concreta (puntos por acción, niveles, power-ups, condición de derrota):

- `npm run build` y `npm run lint` terminan con código 0.
- `<id>` aparece en `/biblioteca` en su posición y filtro; `/juegos/<id>` muestra `cover-<id>` y el badge `JUGABLE`.
- `/juegos/<id>/jugar` muestra "PULSA ESPACIO" con sus controles; la partida no arranca hasta Espacio o clic.
- Las teclas del juego funcionan y no hacen scroll de la página.
- El HUD React refleja cada stat del juego en tiempo real.
- El canvas no dibuja HUD ni texto de fin/pausa; usa colores de la paleta neón.
- PAUSA congela el juego con el overlay "EN PAUSA"; REANUDAR continúa sin saltos.
- Perder o pulsar FIN abre el modal con la puntuación real; GUARDAR crea una fila en `scores` con `game_id = '<id>'` y no añade nada a `av_scores`.
- Escribir iniciales en el modal no afecta al juego.
- JUGAR DE NUEVO reinicia al estado inicial.
- Salir a otra ruta y volver no duplica el loop ni los listeners.
- En `pointer: coarse` se muestra "REQUIERE TECLADO".
- El canvas ocupa el `.crt-screen` sin deformarse en desktop y móvil.
- `/salon` muestra la pestaña `<TITLE>` con datos reales y GLOBAL incluye sus partidas; `/juegos/<id>` muestra su top 10 real y "Mejor global".
- METEORO, el resto de jugables y los juegos simulados se comportan igual que antes.
- `CLAUDE.md` menciona el motor, el componente y la spec.

## Riesgos estándar

| Riesgo                                                              | Mitigación                                                           |
| ------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Doble montaje (Strict Mode) o navegación SPA duplica loop/listeners | `destroy()` idempotente en el cleanup; criterio de navegar y volver. |
| `onStats` a 60 fps provoca renders excesivos                        | Emitir solo cuando cambia algún valor.                               |
| Teclas hacen scroll o activan botones con foco                      | `preventDefault` en el motor; `blur` al iniciar partida.             |
| Teclas del modal llegan al motor                                    | Ignorar `input`/`textarea`; motor detenido tras `end()`/game over.   |
| `shadowBlur` baja los fps                                           | Glow solo en contornos y proyectiles.                                |
| Pestaña en segundo plano provoca salto de `dt`                      | `dt` limitado a 50 ms.                                               |
| APIs de navegador durante el render del servidor                    | Todo acceso a canvas/`window` dentro de `useEffect`.                 |
| Falta la fila en `games` y el guardado falla por FK                 | Migración de fila en el paso 5 y verificación con `execute_sql`.     |
| Puntuación supera el `check` de `scores.score`                      | Validado en la Fase 3; si no cabe, decisión explícita en la spec.    |
