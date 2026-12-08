// Motor de BLOQUE BUSTER (SPEC 07): port de references/started-games/04-arkanoid/game.js.
// Sin globals ni DOM más allá del canvas recibido. No dibuja HUD ni overlays.
import { PATTERNS, type BlockColor, type LevelBlock } from "./levels";
export type BloqueBusterStats = { score: number; lives: number; level: number };
export type BloqueBusterCallbacks = {
  onStats: (stats: BloqueBusterStats) => void; // solo cuando algún valor cambia
  onGameOver: (finalScore: number) => void; // se pierde la última vida
};
export type BloqueBusterEngine = {
  start(): void; // score 0, 3 vidas, nivel 1, paleta centrada; arranca el loop
  pause(): void; // congela bola, paleta y entrada; conserva el último frame
  resume(): void; // reanuda sin acumular el tiempo pausado
  end(): number; // detiene la partida y devuelve la puntuación
  destroy(): void; // cancela RAF y retira listeners; idempotente
};
const W = 800;
const H = 600;
const BLOCK_W = 64;
const BLOCK_H = 24;
const GRID_X = 80;
const GRID_Y = 80;
const PADDLE_W = 81;
const PADDLE_H = 14;
const PADDLE_Y = 560;
const PADDLE_SPEED = 400; // px/s con teclado
const BALL = 16;
const BASE_VX = 200;
const BASE_VY = -300;
const LIVES = 3;
const BLOCK_SCORE = 10;
const SPEED_STEP = 1.1;
const MAX_SPEED = 2;
const MAX_ANGLE = Math.PI / 3; // 60° desde la vertical
const MIN_ANGLE = Math.PI / 18; // 10°
const MAX_DT = 50; // ms
const MAX_STEP = 8; // px que avanza la bola por subpaso
const FLASH_MS = 150;
// Paleta de la plataforma (app/globals.css) y tonos neón propios.
const PALETTE = {
  bg: "#0a0a0f",
  wall: "rgba(0, 245, 255, 0.45)",
  cyan: "#00f5ff",
  magenta: "#ff006e",
  core: "#ffffff",
};
const BLOCK_COLORS: Record<BlockColor, string> = {
  red: "#ff3b3b",
  yellow: "#f5ff00",
  cyan: PALETTE.cyan,
  magenta: PALETTE.magenta,
  hotpink: "#ff5fd2",
  green: "#00ff88",
  gray: "#9aa5c4",
};
const GAME_KEYS = new Set(["ArrowLeft", "ArrowRight"]);
type Block = { x: number; y: number; color: BlockColor };
type Flash = Block & { elapsed: number };
type State = "idle" | "playing" | "gameover" | "ended";
function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}
function toBlock({ col, row, color }: LevelBlock): Block {
  return { x: GRID_X + col * BLOCK_W, y: GRID_Y + row * BLOCK_H, color };
}
export function createBloqueBusterEngine(
  canvas: HTMLCanvasElement,
  callbacks: BloqueBusterCallbacks,
): BloqueBusterEngine {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D no disponible");
  const ctx: CanvasRenderingContext2D = context;
  const paddle = { x: (W - PADDLE_W) / 2 };
  const ball = { x: 0, y: 0, vx: 0, vy: 0 };
  let blocks: Block[] = []; // solo los que siguen en pie
  let flashes: Flash[] = [];
  let score = 0;
  let lives = LIVES;
  let level = 1;
  let state: State = "idle";
  // Loop
  let paused = false;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let listening = false;
  let destroyed = false;
  let lastStats: BloqueBusterStats | null = null;
  const held = { ArrowLeft: false, ArrowRight: false };
  // ── Lógica ──
  function levelSpeed() {
    return Math.min(MAX_SPEED, SPEED_STEP ** (level - 1));
  }
  function serve() {
    const speed = levelSpeed();
    ball.x = paddle.x + (PADDLE_W - BALL) / 2;
    ball.y = PADDLE_Y - BALL;
    ball.vx = BASE_VX * speed;
    ball.vy = BASE_VY * speed;
  }
  function loadLevel() {
    blocks = PATTERNS[(level - 1) % PATTERNS.length].map(toBlock);
    serve();
  }
  function movePaddle(x: number) {
    paddle.x = clamp(x, 0, W - PADDLE_W);
  }
  // El ángulo de salida depende del punto de impacto en la paleta.
  function bounceOnPaddle() {
    const offset = clamp(
      (ball.x + BALL / 2 - (paddle.x + PADDLE_W / 2)) / (PADDLE_W / 2),
      -1,
      1,
    );
    const side = Math.sign(offset) || Math.sign(ball.vx) || 1;
    const angle = side * Math.max(MIN_ANGLE, Math.abs(offset) * MAX_ANGLE);
    const magnitude = Math.hypot(BASE_VX, BASE_VY) * levelSpeed();
    ball.y = PADDLE_Y - BALL;
    ball.vx = magnitude * Math.sin(angle);
    ball.vy = -magnitude * Math.cos(angle);
  }
  function bounceOnWalls() {
    if (ball.x <= 0) {
      ball.x = 0;
      ball.vx = Math.abs(ball.vx);
    }
    if (ball.x + BALL >= W) {
      ball.x = W - BALL;
      ball.vx = -Math.abs(ball.vx);
    }
    if (ball.y <= 0) {
      ball.y = 0;
      ball.vy = Math.abs(ball.vy);
    }
  }
  function touchesPaddle() {
    const bottom = ball.y + BALL;
    return (
      ball.vy > 0 &&
      ball.x + BALL > paddle.x &&
      ball.x < paddle.x + PADDLE_W &&
      bottom >= PADDLE_Y &&
      bottom <= PADDLE_Y + PADDLE_H + MAX_STEP
    );
  }
  function hitBlockIndex() {
    return blocks.findIndex(
      (b) =>
        ball.x < b.x + BLOCK_W &&
        ball.x + BALL > b.x &&
        ball.y < b.y + BLOCK_H &&
        ball.y + BALL > b.y,
    );
  }
  // Avanza un subpaso. Devuelve false si hubo saque nuevo o fin de partida.
  function step(dt: number): boolean {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    bounceOnWalls();
    if (touchesPaddle()) bounceOnPaddle();
    const hit = hitBlockIndex();
    if (hit !== -1) {
      const [block] = blocks.splice(hit, 1); // un bloque por subpaso
      flashes.push({ ...block, elapsed: 0 });
      score += BLOCK_SCORE;
      ball.vy = -ball.vy;
      if (blocks.length === 0) {
        level++;
        loadLevel();
        return false;
      }
    }
    if (ball.y > H) {
      lives--;
      if (lives > 0) serve();
      else gameOver();
      return false;
    }
    return true;
  }
  function update(dt: number) {
    const seconds = dt / 1000;
    const dir = Number(held.ArrowRight) - Number(held.ArrowLeft);
    if (dir) movePaddle(paddle.x + dir * PADDLE_SPEED * seconds);
    for (const flash of flashes) flash.elapsed += dt;
    flashes = flashes.filter((f) => f.elapsed < FLASH_MS);
    const distance = Math.hypot(ball.vx, ball.vy) * seconds;
    const steps = Math.max(1, Math.ceil(distance / MAX_STEP));
    for (let i = 0; i < steps; i++) {
      if (!step(seconds / steps)) break;
    }
  }
  function gameOver() {
    state = "gameover";
    stopLoop();
    draw(); // el canvas conserva el último frame
    emitStats();
    callbacks.onGameOver(score);
  }
  // ── Stats ──
  function emitStats() {
    if (
      lastStats &&
      lastStats.score === score &&
      lastStats.lives === lives &&
      lastStats.level === level
    )
      return;
    lastStats = { score, lives, level };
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
    if (isTypingTarget(e.target) || !GAME_KEYS.has(e.code)) return;
    if (paused || state !== "playing") return;
    e.preventDefault();
    held[e.code as keyof typeof held] = true;
  }
  // Soltar siempre cuenta, también en pausa: evita teclas «pegadas».
  function onKeyUp(e: KeyboardEvent) {
    if (GAME_KEYS.has(e.code)) held[e.code as keyof typeof held] = false;
  }
  function onMouseMove(e: MouseEvent) {
    if (paused || state !== "playing") return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const mouseX = (e.clientX - rect.left) * (W / rect.width);
    movePaddle(mouseX - PADDLE_W / 2);
  }
  function addListeners() {
    if (listening) return;
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("mousemove", onMouseMove);
    listening = true;
  }
  function removeListeners() {
    if (!listening) return;
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    canvas.removeEventListener("mousemove", onMouseMove);
    listening = false;
  }
  // ── Dibujo (sin HUD ni overlays: los pinta la plataforma) ──
  // Muros en los tres lados que rebotan; abajo queda abierto.
  function drawBackground() {
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = PALETTE.wall;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1, H);
    ctx.lineTo(1, 1);
    ctx.lineTo(W - 1, 1);
    ctx.lineTo(W - 1, H);
    ctx.stroke();
  }
  // Un trazo por color: el glow cuesta 7 llamadas como mucho, no 60.
  function drawBlocks() {
    ctx.save();
    ctx.lineWidth = 2;
    for (const [name, color] of Object.entries(BLOCK_COLORS)) {
      const group = blocks.filter((b) => b.color === name);
      if (!group.length) continue;
      ctx.beginPath();
      for (const b of group)
        ctx.rect(b.x + 3, b.y + 3, BLOCK_W - 6, BLOCK_H - 6);
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.globalAlpha = 0.28;
      ctx.shadowBlur = 0;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 8;
      ctx.stroke();
    }
    ctx.restore();
  }
  // Destello: el bloque estalla en blanco, se expande y se apaga en su color.
  function drawFlashes() {
    ctx.save();
    ctx.lineWidth = 2;
    for (const f of flashes) {
      const t = f.elapsed / FLASH_MS;
      const grow = t * 6;
      const x = f.x + 3 - grow;
      const y = f.y + 3 - grow;
      const w = BLOCK_W - 6 + grow * 2;
      const h = BLOCK_H - 6 + grow * 2;
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.fillStyle = PALETTE.core;
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = BLOCK_COLORS[f.color];
      ctx.strokeRect(x, y, w, h);
    }
    ctx.restore();
  }
  // Nave-paleta: las puntas magenta marcan dónde el rebote sale más abierto.
  function drawPaddle() {
    const tip = 12;
    ctx.save();
    ctx.shadowBlur = 14;
    ctx.shadowColor = PALETTE.cyan;
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(paddle.x, PADDLE_Y, PADDLE_W, PADDLE_H);
    ctx.shadowColor = PALETTE.magenta;
    ctx.fillStyle = PALETTE.magenta;
    ctx.fillRect(paddle.x, PADDLE_Y, tip, PADDLE_H);
    ctx.fillRect(paddle.x + PADDLE_W - tip, PADDLE_Y, tip, PADDLE_H);
    ctx.restore();
  }
  // Núcleo de plasma: centro blanco con halo cian.
  function drawBall() {
    const cx = ball.x + BALL / 2;
    const cy = ball.y + BALL / 2;
    ctx.save();
    ctx.shadowBlur = 18;
    ctx.shadowColor = PALETTE.cyan;
    ctx.fillStyle = PALETTE.cyan;
    ctx.beginPath();
    ctx.arc(cx, cy, BALL / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.core;
    ctx.beginPath();
    ctx.arc(cx, cy, BALL / 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function draw() {
    drawBackground();
    if (state === "idle") return;
    drawBlocks();
    drawFlashes();
    drawPaddle();
    drawBall();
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
    update(dt);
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
  // Cancha vacía mientras se muestra la pantalla de inicio
  draw();
  return {
    start() {
      if (destroyed) return;
      score = 0;
      lives = LIVES;
      level = 1;
      flashes = [];
      held.ArrowLeft = false;
      held.ArrowRight = false;
      paused = false;
      lastStats = null;
      state = "playing";
      movePaddle((W - PADDLE_W) / 2);
      loadLevel();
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
  };
}
