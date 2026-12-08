// Patrones de BLOQUE BUSTER (SPEC 07): port de references/started-games/04-arkanoid/levels.js.
// La velocidad por nivel no vive aquí: la calcula el motor.
export type BlockColor =
  "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green" | "gray";
export type LevelBlock = { col: number; row: number; color: BlockColor };
const COLS = 10;
const ROWS = 6;
// Recorre la grilla; la celda queda vacía cuando `pick` devuelve null.
function buildPattern(
  pick: (col: number, row: number) => BlockColor | null,
): LevelBlock[] {
  const blocks: LevelBlock[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const color = pick(col, row);
      if (color) blocks.push({ col, row, color });
    }
  }
  return blocks;
}
// 1: muro completo
const WALL_ROWS: BlockColor[] = [
  "red",
  "yellow",
  "cyan",
  "magenta",
  "hotpink",
  "green",
];
// 2: pirámide (primera y última columna de cada fila)
const PYRAMID_ROWS: BlockColor[] = [
  "gray",
  "cyan",
  "hotpink",
  "yellow",
  "magenta",
  "green",
];
const PYRAMID_START = [4, 3, 2, 1, 0, 0];
const PYRAMID_END = [5, 6, 7, 8, 9, 9];
// 4: muro con huecos
const GAPS_ROWS: BlockColor[] = [
  "cyan",
  "magenta",
  "green",
  "yellow",
  "hotpink",
  "red",
];
const GAPS = [
  [2, 5, 8],
  [0, 4, 7, 9],
  [1, 3, 6],
  [2, 5, 8, 9],
  [0, 4, 7],
  [1, 3, 6, 9],
];
export const PATTERNS: LevelBlock[][] = [
  buildPattern((_col, row) => WALL_ROWS[row]),
  buildPattern((col, row) =>
    col >= PYRAMID_START[row] && col <= PYRAMID_END[row]
      ? PYRAMID_ROWS[row]
      : null,
  ),
  // 3: ajedrez
  buildPattern((col, row) => {
    if ((col + row) % 2 !== 0) return null;
    return row < 3 ? "yellow" : "magenta";
  }),
  buildPattern((col, row) => (GAPS[row].includes(col) ? null : GAPS_ROWS[row])),
  // 5: marco con cruz interior
  buildPattern((col, row) => {
    const isFrame =
      col === 0 || col === COLS - 1 || row === 0 || row === ROWS - 1;
    if (isFrame) return "cyan";
    return col === 4 || row === 2 ? "hotpink" : null;
  }),
];
