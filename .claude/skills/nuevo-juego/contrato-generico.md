# Paso 0 — Generalizar el contrato de juegos jugables

Se incluye en la spec solo si la Fase 1 encontró `MeteoroStats`, `tripleShot` o `CONTROLS` en `components/GamePlayer.tsx` o `components/games/registry.ts`. Hoy el HUD asume vidas sobre 3, nivel y el power-up `3x` de METEORO, y los controles de la pantalla de inicio son los de la nave: un juego con otros stats (líneas, siguiente pieza) o sin vidas no encaja.

Tras este paso, un juego nuevo solo aporta su motor, su componente y su entrada en el registro; `GamePlayer` no vuelve a cambiar por juego.

## Modelo propuesto

```ts
// components/games/registry.ts
export type PlayableStats = {
  score: number;
  lives?: number; // se omite en juegos sin vidas: el HUD oculta los corazones
  level?: number; // se omite si el juego no tiene niveles
  extras?: { key: string; label: string; value: string }[]; // stats propios, ya formateados
};

export type PlayableGameProps = {
  paused: boolean;
  onStats: (stats: PlayableStats) => void;
  onGameOver: (finalScore: number) => void;
  ref?: Ref<PlayableGameHandle>;
};

export type PlayableEntry = {
  component: ComponentType<PlayableGameProps>;
  controls: { keys: string[]; action: string }[]; // tabla de "PULSA ESPACIO"
  maxLives?: number; // total de corazones del HUD
};

export const PLAYABLE: Record<string, PlayableEntry> = {
  meteoro: {
    component: MeteoroGame,
    controls: [/* ← →, ↑, ESPACIO */],
    maxLives: 3,
  },
};
```

## Cambios

- `registry.ts`: tipos de arriba; `isPlayable` sin cambios de firma.
- `MeteoroGame.tsx` (o el adaptador entre motor y componente): traduce `MeteoroStats` a `PlayableStats`; `tripleShot > 0` → extra `{ key: "nucleo", label: "Núcleo", value: "3x · N.Ns" }`. `lib/meteoro/engine.ts` no cambia.
- `GamePlayer.tsx`: usa `PLAYABLE[id].component`; estado `PlayableStats`; pinta vidas solo con `lives` definido (sobre `maxLives`), nivel solo con `level` definido y un `hud-stat` por extra; controles leídos del registro. Se eliminan `MeteoroStats`, `CONTROLS` y el bloque `tripleShot`. El jugador simulado sigue igual.
- `app/salon/page.tsx`, `GameCard`, `/juegos/[id]`: siguen usando las claves de `PLAYABLE`; revisar solo que compilen.

## Criterios de aceptación del paso

- METEORO se ve y se juega idéntico: corazones, nivel, indicador `3x · N.Ns` y tabla de controles iguales que antes.
- `MeteoroStats` solo aparece dentro de `lib/meteoro/` y del componente de METEORO.
- `npx tsc --noEmit` y `npm run lint` sin errores.

## Decisión a registrar en la spec

- **Sí:** contrato genérico con `extras` formateados por cada juego. El HUD escala sin conocer la mecánica.
- **No:** un tipo de stats por juego con `switch` en `GamePlayer`. Cada juego nuevo volvería a tocar `GamePlayer`.
