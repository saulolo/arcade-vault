// Motor de SERPENTINA (SPEC 08): Snake sobre canvas, sin código de referencia.
// Sin globals ni DOM más allá del canvas recibido. No dibuja HUD ni overlays.
import { FRUITS, FRUIT_SHEET, type FruitSprite } from "./sprites";
export type SerpentinaStats = {
  score: number;
  level: number; // 1 + floor(fruits / 5)
  fruits: number;
};
export type SerpentinaCallbacks = {
  onStats: (stats: SerpentinaStats) => void; // solo cuando algún valor cambia
  onGameOver: (finalScore: number) => void; // choque o tablero lleno
};
export type SerpentinaEngine = {
  start(): void; // serpiente de 3, score 0, level 1; arranca el loop
  pause(): void; // congela el avance y las teclas; conserva el último frame
  resume(): void; // reanuda sin acumular el tiempo pausado
  end(): number; // detiene la partida y devuelve la puntuación
  destroy(): void; // cancela RAF y retira listeners; idempotente
};
const COLS = 20;
const ROWS = 15;
const CELL = 40;
const W = COLS * CELL; // 800
const H = ROWS * CELL; // 600
const FRUIT_BOX = 38;
const FRUITS_PER_LEVEL = 5;
const POINTS_PER_FRUIT = 10;
const BASE_SPEED = 7; // pasos por segundo (+ nivel)
const MAX_SPEED = 16;
const MAX_QUEUE = 2;
const MAX_DT = 50; // ms
const BODY_INSET = 4;
const TAIL_SHADE = 0.35; // intensidad de la punta de la cola (cabeza = 1)
// Paleta de la plataforma (app/globals.css). --bg y --green en RGB para mezclar.
const BG_RGB = [10, 10, 15];
const GREEN_RGB = [0, 255, 136];
const PALETTE = {
  bg: "#0a0a0f",
  grid: "rgba(0, 245, 255, 0.07)",
  green: "#00ff88",
  magenta: "#ff006e",
};
type Cell = { x: number; y: number };
type Direction = "up" | "down" | "left" | "right";
type State = "idle" | "playing" | "gameover" | "ended";
const VECTORS: Record<Direction, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const OPPOSITE: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};
const KEY_DIRECTIONS: Record<string, Direction> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowDown: "down",
  KeyS: "down",
  ArrowRight: "right",
  KeyD: "right",
};
const sameCell = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;
const initialSnake = (): Cell[] => [
  { x: 9, y: 7 },
  { x: 8, y: 7 },
  { x: 7, y: 7 },
];
// Verde de la serpiente atenuado hacia el fondo. Color opaco: los tramos que
// se solapan no acumulan transparencia.
function shade(intensity: number): string {
  const [r, g, b] = GREEN_RGB.map((channel, i) =>
    Math.round(BG_RGB[i] + (channel - BG_RGB[i]) * intensity),
  );
  return `rgb(${r}, ${g}, ${b})`;
}
export function createSerpentinaEngine(
  canvas: HTMLCanvasElement,
  callbacks: SerpentinaCallbacks,
): SerpentinaEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = context;
  let snake = initialSnake(); // [0] = cabeza
  let direction: Direction = "right";
  let queue: Direction[] = [];
  let fruit: { cell: Cell; sprite: FruitSprite } | null = null;
  let score = 0;
  let level = 1;
  let fruits = 0;
  let state: State = "idle";
  // Loop
  let paused = false;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let stepAccum = 0;
  let listening = false;
  let destroyed = false;
  let lastStats: SerpentinaStats | null = null;
  const sheet = new Image();
  sheet.onload = () => draw();
  sheet.src = FRUIT_SHEET;
  // ── Lógica ──
  function stepInterval(): number {
    return 1000 / Math.min(MAX_SPEED, BASE_SPEED + level);
  }
  // Celda libre al azar; null si la serpiente llena el tablero.
  function spawnFruit(): { cell: Cell; sprite: FruitSprite } | null {
    const occupied = new Set(snake.map((s) => s.y * COLS + s.x));
    const free: number[] = [];
    for (let i = 0; i < COLS * ROWS; i++) if (!occupied.has(i)) free.push(i);
    if (!free.length) return null;
    const index = free[Math.floor(Math.random() * free.length)];
    return {
      cell: { x: index % COLS, y: Math.floor(index / COLS) },
      sprite: FRUITS[Math.floor(Math.random() * FRUITS.length)],
    };
  }
  function step() {
    direction = queue.shift() ?? direction;
    const vector = VECTORS[direction];
    const head = { x: snake[0].x + vector.x, y: snake[0].y + vector.y };
    const eating = fruit !== null && sameCell(head, fruit.cell);
    // Si no come, la punta de la cola abandona su celda en este mismo paso.
    const body = eating ? snake : snake.slice(0, -1);
    const crashed =
      head.x < 0 ||
      head.x >= COLS ||
      head.y < 0 ||
      head.y >= ROWS ||
      body.some((segment) => sameCell(segment, head));
    if (crashed) {
      gameOver(); // el canvas conserva el último frame
      return;
    }
    snake = [head, ...body];
    if (eating) {
      score += POINTS_PER_FRUIT * level; // nivel vigente antes de comer
      fruits++;
      level = 1 + Math.floor(fruits / FRUITS_PER_LEVEL);
      fruit = spawnFruit();
    }
    draw();
    if (!fruit)
      gameOver(); // tablero lleno
    else emitStats();
  }
  function gameOver() {
    state = "gameover";
    stopLoop();
    emitStats();
    callbacks.onGameOver(score);
  }
  // ── Stats ──
  function emitStats() {
    if (
      lastStats &&
      lastStats.score === score &&
      lastStats.level === level &&
      lastStats.fruits === fruits
    )
      return;
    lastStats = { score, level, fruits };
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
  function onKeyDown(e: KeyboardEvent) {
    const turn = KEY_DIRECTIONS[e.code];
    if (!turn || e.ctrlKey || e.altKey || e.metaKey) return;
    if (isTypingTarget(e.target) || paused || state !== "playing") return;
    e.preventDefault();
    if (e.repeat || queue.length >= MAX_QUEUE) return;
    const last = queue.at(-1) ?? direction;
    if (turn !== last && turn !== OPPOSITE[last]) queue.push(turn);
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
  function drawBackground() {
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(c * CELL, 0);
      ctx.lineTo(c * CELL, H);
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.moveTo(0, r * CELL);
      ctx.lineTo(W, r * CELL);
    }
    ctx.stroke();
  }
  function drawFruit() {
    if (!fruit) return;
    const { cell, sprite } = fruit;
    const cx = cell.x * CELL + CELL / 2;
    const cy = cell.y * CELL + CELL / 2;
    if (!sheet.complete || !sheet.naturalWidth) {
      ctx.fillStyle = PALETTE.magenta;
      ctx.beginPath();
      ctx.arc(cx, cy, CELL * 0.3, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const scale = Math.min(FRUIT_BOX / sprite.w, FRUIT_BOX / sprite.h);
    const w = sprite.w * scale;
    const h = sprite.h * scale;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      sheet,
      sprite.x,
      sprite.y,
      sprite.w,
      sprite.h,
      cx - w / 2,
      cy - h / 2,
      w,
      h,
    );
  }
  // Tubo continuo de luz: cada tramo une un segmento con el anterior.
  // Se pinta de la cola a la cabeza para que lo más brillante quede encima.
  function drawSnake() {
    const size = CELL - BODY_INSET * 2;
    ctx.save();
    ctx.shadowColor = PALETTE.green;
    ctx.shadowBlur = 12;
    for (let i = snake.length - 1; i >= 0; i--) {
      const segment = snake[i];
      const ahead = snake[Math.max(0, i - 1)];
      ctx.fillStyle = shade(1 - (1 - TAIL_SHADE) * (i / (snake.length - 1)));
      ctx.beginPath();
      ctx.roundRect(
        Math.min(segment.x, ahead.x) * CELL + BODY_INSET,
        Math.min(segment.y, ahead.y) * CELL + BODY_INSET,
        Math.abs(segment.x - ahead.x) * CELL + size,
        Math.abs(segment.y - ahead.y) * CELL + size,
        10,
      );
      ctx.fill();
    }
    ctx.restore();
    drawEyes();
  }
  function drawEyes() {
    const forward = VECTORS[direction];
    const side = { x: -forward.y, y: forward.x };
    const cx = snake[0].x * CELL + CELL / 2;
    const cy = snake[0].y * CELL + CELL / 2;
    ctx.fillStyle = PALETTE.bg;
    for (const sign of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(
        cx + forward.x * 6 + side.x * 7 * sign,
        cy + forward.y * 6 + side.y * 7 * sign,
        4,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  function draw() {
    drawBackground();
    if (state === "idle") return;
    drawFruit();
    drawSnake();
  }
  // ── Loop (solo redibuja cuando la serpiente avanza) ──
  function loop(ts: number) {
    rafId = requestAnimationFrame(loop);
    if (paused) {
      lastTime = null; // al reanudar, dt arranca en 0 (sin saltos)
      return;
    }
    const dt = lastTime === null ? 0 : Math.min(ts - lastTime, MAX_DT);
    lastTime = ts;
    stepAccum += dt;
    const interval = stepInterval();
    if (stepAccum >= interval) {
      stepAccum -= interval; // conserva el resto: la velocidad media es exacta
      step();
    }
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
  // Rejilla vacía mientras se muestra la pantalla de inicio
  draw();
  return {
    start() {
      if (destroyed) return;
      snake = initialSnake();
      direction = "right";
      queue = [];
      score = 0;
      level = 1;
      fruits = 0;
      fruit = spawnFruit();
      stepAccum = 0;
      paused = false;
      lastStats = null;
      state = "playing";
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
      sheet.onload = null;
      stopLoop();
      removeListeners();
    },
  };
}
