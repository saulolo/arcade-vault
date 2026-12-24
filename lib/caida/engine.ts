// Motor de CAÍDA (SPEC 06): port 1:1 de references/started-games/03-tetris/game.js.
// Sin globals ni DOM más allá del canvas recibido. No dibuja HUD ni overlays.
export type CaidaStats = { score: number; lines: number; level: number };
export type CaidaCallbacks = {
  onStats: (stats: CaidaStats) => void; // solo cuando algún valor cambia
  onGameOver: (finalScore: number) => void; // la pieza nueva colisiona al aparecer
};
export type CaidaEngine = {
  start(): void; // tablero vacío, score 0, lines 0, level 1; arranca el loop
  pause(): void; // congela caída y teclas; sigue mostrando el último frame
  resume(): void; // reanuda sin acumular el tiempo pausado
  end(): number; // detiene la partida y devuelve la puntuación
  destroy(): void; // cancela RAF y retira listeners; idempotente
  press(code: string, repeat?: boolean): void; // tecla equivalente; ignorado en pausa o fuera de partida
  release(code: string): void; // sin efecto: ninguna tecla se mantiene como estado
};
const COLS = 10;
const ROWS = 20;
const BLOCK = 30;
const W = 800;
const H = 600;
const BOARD_X = 250;
const BOARD_Y = 0;
const BOARD_W = COLS * BLOCK;
const BOARD_H = ROWS * BLOCK;
const NEXT_X = 580;
const NEXT_Y = 30;
const NEXT_SIZE = 4 * BLOCK;
const LINE_SCORES = [0, 100, 300, 500, 800];
const LINES_PER_LEVEL = 10;
const START_INTERVAL = 1000; // ms por fila
const MIN_INTERVAL = 100;
const INTERVAL_STEP = 90;
const MAX_DT = 50; // ms
const KICKS = [0, -1, 1, -2, 2];
const NUT = 8; // la «tuerca»: gris metálico con contorno neón
// Paleta de la plataforma (app/globals.css) y tonos derivados.
const PALETTE = {
  bg: "#0a0a0f",
  well: "#0f0f18",
  grid: "rgba(0, 245, 255, 0.07)",
  frame: "#00f5ff",
  nextFrame: "rgba(0, 245, 255, 0.35)",
  shine: "rgba(255, 255, 255, 0.28)",
};
const COLORS = [
  "",
  "#00f5ff", // I
  "#f5ff00", // O
  "#ff006e", // T
  "#00ff88", // S
  "#ff3b3b", // Z
  "#3d7bff", // J
  "#ff9f1c", // L
  "#8b93a7", // tuerca
];
const PIECES: number[][][] = [
  [],
  [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ], // I
  [
    [2, 2],
    [2, 2],
  ], // O
  [
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0],
  ], // T
  [
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0],
  ], // S
  [
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0],
  ], // Z
  [
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0],
  ], // J
  [
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0],
  ], // L
  [
    [8, 8, 8],
    [8, 0, 8],
    [8, 8, 8],
  ], // tuerca
];
const GAME_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "KeyX",
  "Space",
]);
type Piece = { shape: number[][]; x: number; y: number };
type State = "idle" | "playing" | "gameover" | "ended";
function createBoard(): number[][] {
  return Array.from({ length: ROWS }, () => new Array<number>(COLS).fill(0));
}
function randomPiece(): Piece {
  const type = Math.floor(Math.random() * (PIECES.length - 1)) + 1;
  const shape = PIECES[type].map((row) => [...row]);
  const x = Math.floor(COLS / 2) - Math.floor(shape[0].length / 2);
  return { shape, x, y: 0 };
}
function rotateCW(shape: number[][]): number[][] {
  const rows = shape.length;
  const cols = shape[0].length;
  const result = Array.from({ length: cols }, () =>
    new Array<number>(rows).fill(0),
  );
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) result[c][rows - 1 - r] = shape[r][c];
  return result;
}
// Recorre las celdas ocupadas de una forma.
function eachCell(
  shape: number[][],
  fn: (col: number, row: number, type: number) => void,
) {
  shape.forEach((line, r) =>
    line.forEach((type, c) => {
      if (type) fn(c, r, type);
    }),
  );
}
export function createCaidaEngine(
  canvas: HTMLCanvasElement,
  callbacks: CaidaCallbacks,
): CaidaEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = context;
  let board = createBoard();
  let current = randomPiece();
  let next = randomPiece();
  let score = 0;
  let lines = 0;
  let level = 1;
  let state: State = "idle";
  // Loop
  let paused = false;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let dropAccum = 0;
  let dropInterval = START_INTERVAL;
  let listening = false;
  let destroyed = false;
  let lastStats: CaidaStats | null = null;
  // ── Lógica ──
  function collide(shape: number[][], ox: number, oy: number): boolean {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const nx = ox + c;
        const ny = oy + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && board[ny][nx]) return true;
      }
    }
    return false;
  }
  function tryMove(dx: number) {
    if (!collide(current.shape, current.x + dx, current.y)) current.x += dx;
  }
  function tryRotate() {
    const rotated = rotateCW(current.shape);
    for (const kick of KICKS) {
      if (!collide(rotated, current.x + kick, current.y)) {
        current.shape = rotated;
        current.x += kick;
        return;
      }
    }
  }
  function merge() {
    eachCell(current.shape, (c, r, type) => {
      board[current.y + r][current.x + c] = type;
    });
  }
  function clearLines() {
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r].every((v) => v !== 0)) {
        board.splice(r, 1);
        board.unshift(new Array<number>(COLS).fill(0));
        cleared++;
        r++;
      }
    }
    if (!cleared) return;
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.floor(lines / LINES_PER_LEVEL) + 1;
    dropInterval = Math.max(
      MIN_INTERVAL,
      START_INTERVAL - (level - 1) * INTERVAL_STEP,
    );
  }
  function ghostY(): number {
    let gy = current.y;
    while (!collide(current.shape, current.x, gy + 1)) gy++;
    return gy;
  }
  function spawn() {
    current = next;
    next = randomPiece();
    if (collide(current.shape, current.x, current.y)) gameOver();
  }
  function lockPiece() {
    merge();
    clearLines();
    spawn();
  }
  function hardDrop() {
    const gy = ghostY();
    score += (gy - current.y) * 2;
    current.y = gy;
    lockPiece();
  }
  function softDrop() {
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
      score += 1;
    } else {
      lockPiece();
    }
  }
  function gameOver() {
    state = "gameover";
    stopLoop(); // el canvas conserva el último frame, como el original
    emitStats();
    callbacks.onGameOver(score);
  }
  // ── Stats ──
  function emitStats() {
    if (
      lastStats &&
      lastStats.score === score &&
      lastStats.lines === lines &&
      lastStats.level === level
    )
      return;
    lastStats = { score, lines, level };
    callbacks.onStats(lastStats);
  }
  // ── Input ──
  function isTypingTarget(target: EventTarget | null) {
    if (!(target instanceof HTMLElement)) return false;
    return (
      target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.isContentEditable
    );
  }
  // Lógica común a teclado y controles táctiles.
  function press(code: string, repeat = false) {
    if (paused || state !== "playing") return;
    switch (code) {
      case "ArrowLeft":
        tryMove(-1);
        break;
      case "ArrowRight":
        tryMove(1);
        break;
      case "ArrowDown":
        softDrop();
        break;
      case "ArrowUp":
      case "KeyX":
        tryRotate();
        break;
      case "Space":
        if (!repeat) hardDrop();
        break;
    }
    emitStats();
  }
  function onKeyDown(e: KeyboardEvent) {
    if (isTypingTarget(e.target) || !GAME_KEYS.has(e.code)) return;
    if (paused || state !== "playing") return;
    e.preventDefault();
    press(e.code, e.repeat);
  }
  function addListeners() {
    if (listening) return;
    window.addEventListener("keydown", onKeyDown);
    listening = true;
  }
  function removeListeners() {
    if (!listening) return;
    window.removeEventListener("keydown", onKeyDown);
    listening = false;
  }
  // ── Dibujo (sin HUD ni overlays: los pinta la plataforma) ──
  function drawCell(x: number, y: number, type: number) {
    ctx.fillStyle = COLORS[type];
    ctx.fillRect(x + 1, y + 1, BLOCK - 2, BLOCK - 2);
    ctx.fillStyle = PALETTE.shine;
    ctx.fillRect(x + 1, y + 1, BLOCK - 2, 4);
    if (type === NUT) {
      ctx.strokeStyle = PALETTE.frame;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 2, y + 2, BLOCK - 4, BLOCK - 4);
    }
  }
  function drawShape(
    shape: number[][],
    col: number,
    row: number,
    originX: number,
    originY: number,
  ) {
    eachCell(shape, (c, r, type) =>
      drawCell(originX + (col + c) * BLOCK, originY + (row + r) * BLOCK, type),
    );
  }
  // Contorno luminoso: solo en la pieza activa (shadowBlur es caro).
  function drawGlow() {
    ctx.save();
    ctx.lineWidth = 1.5;
    ctx.shadowBlur = 12;
    eachCell(current.shape, (c, r, type) => {
      const color = type === NUT ? PALETTE.frame : COLORS[type];
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.strokeRect(
        BOARD_X + (current.x + c) * BLOCK + 1,
        BOARD_Y + (current.y + r) * BLOCK + 1,
        BLOCK - 2,
        BLOCK - 2,
      );
    });
    ctx.restore();
  }
  function drawBackground() {
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = PALETTE.well;
    ctx.fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);
    ctx.fillRect(NEXT_X, NEXT_Y, NEXT_SIZE, NEXT_SIZE);
    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(BOARD_X + c * BLOCK, BOARD_Y);
      ctx.lineTo(BOARD_X + c * BLOCK, BOARD_Y + BOARD_H);
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.moveTo(BOARD_X, BOARD_Y + r * BLOCK);
      ctx.lineTo(BOARD_X + BOARD_W, BOARD_Y + r * BLOCK);
    }
    ctx.stroke();
    ctx.strokeStyle = PALETTE.nextFrame;
    ctx.strokeRect(NEXT_X, NEXT_Y, NEXT_SIZE, NEXT_SIZE);
    ctx.save();
    ctx.strokeStyle = PALETTE.frame;
    ctx.shadowColor = PALETTE.frame;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2;
    ctx.strokeRect(BOARD_X - 1, BOARD_Y + 1, BOARD_W + 2, BOARD_H - 2);
    ctx.restore();
  }
  function draw() {
    drawBackground();
    if (state === "idle") return;
    drawShape(board, 0, 0, BOARD_X, BOARD_Y);
    ctx.globalAlpha = 0.2;
    drawShape(current.shape, current.x, ghostY(), BOARD_X, BOARD_Y);
    ctx.globalAlpha = 1;
    drawShape(current.shape, current.x, current.y, BOARD_X, BOARD_Y);
    drawGlow();
    const offX = Math.floor((4 - next.shape[0].length) / 2);
    const offY = Math.floor((4 - next.shape.length) / 2);
    drawShape(next.shape, offX, offY, NEXT_X, NEXT_Y);
  }
  // ── Loop ──
  function loop(ts: number) {
    rafId = requestAnimationFrame(loop);
    if (paused) {
      lastTime = null; // al reanudar, dt arranca en 0 (sin saltos)
      return; // el canvas conserva el último frame
    }
    const dt = lastTime === null ? 0 : Math.min(ts - lastTime, MAX_DT);
    lastTime = ts;
    dropAccum += dt;
    if (dropAccum >= dropInterval) {
      dropAccum = 0;
      if (!collide(current.shape, current.x, current.y + 1)) current.y++;
      else lockPiece();
    }
    if (state !== "playing") return;
    draw();
    emitStats();
  }
  function ensureLoop() {
    if (rafId === null && !destroyed) {
      lastTime = null;
      rafId = requestAnimationFrame(loop);
    }
  }
  function stopLoop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  }
  // Tablero vacío mientras se muestra la pantalla de inicio
  draw();
  return {
    start() {
      if (destroyed) return;
      board = createBoard();
      score = 0;
      lines = 0;
      level = 1;
      dropInterval = START_INTERVAL;
      dropAccum = 0;
      paused = false;
      lastStats = null;
      state = "playing";
      next = randomPiece();
      spawn();
      draw();
      addListeners();
      ensureLoop();
      emitStats();
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
      lastTime = null;
    },
    end() {
      if (state === "playing") {
        state = "ended";
        stopLoop();
      }
      return score;
    },
    destroy() {
      destroyed = true;
      stopLoop();
      removeListeners();
    },
    press,
    release() {},
  };
}
