// Motor de BLOQUE BUSTER (SPEC 07): port de references/started-games/04-arkanoid/game.js.
// Sin globals ni DOM más allá del canvas recibido. No dibuja HUD ni overlays.
import type { SkinId } from "@/lib/skins";
import { PATTERNS, type BlockColor, type LevelBlock } from "./levels";
import {
  BLOQUE_BUSTER_SKINS,
  type BlockPattern,
  type BloqueBusterPalette,
} from "./skins";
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
  press(code: string, repeat?: boolean): void; // tecla equivalente; ignorado en pausa o fuera de partida
  release(code: string): void; // se acepta siempre, también en pausa
  moveBy(dx: number): void; // desplaza la paleta dx px del canvas; ignorado en pausa o fuera de partida
  setSkin(skin: SkinId): void; // cambia la paleta y redibuja sin tocar la partida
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
type GameKey = "ArrowLeft" | "ArrowRight";
const isGameKey = (code: string): code is GameKey =>
  code === "ArrowLeft" || code === "ArrowRight";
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
  let palette: BloqueBusterPalette = BLOQUE_BUSTER_SKINS.clasico;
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
  // Lógica común a teclado y controles táctiles.
  function press(code: string) {
    if (paused || state !== "playing") return;
    if (isGameKey(code)) held[code] = true;
  }
  // Soltar siempre cuenta, también en pausa: evita teclas «pegadas».
  function release(code: string) {
    if (isGameKey(code)) held[code] = false;
  }
  function moveBy(dx: number) {
    if (paused || state !== "playing") return;
    movePaddle(paddle.x + dx);
  }
  function onKeyDown(e: KeyboardEvent) {
    if (isTypingTarget(e.target) || !isGameKey(e.code)) return;
    if (paused || state !== "playing") return;
    e.preventDefault();
    press(e.code);
  }
  function onKeyUp(e: KeyboardEvent) {
    release(e.code);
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
    const { wall } = palette;
    ctx.save();
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = wall.color;
    ctx.lineWidth = wall.width;
    ctx.shadowColor = wall.color;
    ctx.shadowBlur = wall.glow;
    const edge = wall.width / 2;
    ctx.beginPath();
    ctx.moveTo(edge, H);
    ctx.lineTo(edge, edge);
    ctx.lineTo(W - edge, edge);
    ctx.lineTo(W - edge, H);
    ctx.stroke();
    ctx.restore();
  }
  // Rectángulo interior del bloque (o del destello) dentro de su celda.
  function blockRect(b: { x: number; y: number }, grow = 0) {
    const inset = palette.block.inset;
    return {
      x: b.x + inset - grow,
      y: b.y + inset - grow,
      w: BLOCK_W - inset * 2 + grow * 2,
      h: BLOCK_H - inset * 2 + grow * 2,
    };
  }
  // Añade al path actual la trama plana de un bloque (skins de paleta limitada).
  function tracePattern(pattern: BlockPattern, b: Block) {
    const r = blockRect(b);
    const line = palette.block.lineWidth;
    switch (pattern) {
      case "hollow": // marco grueso + punto central
        ctx.rect(r.x, r.y, r.w, line);
        ctx.rect(r.x, r.y + r.h - line, r.w, line);
        ctx.rect(r.x, r.y + line, line, r.h - line * 2);
        ctx.rect(r.x + r.w - line, r.y + line, line, r.h - line * 2);
        ctx.rect(r.x + r.w / 2 - 3, r.y + r.h / 2 - 3, 6, 6);
        return;
      case "hstripes":
        for (let y = 0; y < r.h; y += 4)
          ctx.rect(r.x, r.y + y, r.w, Math.min(2, r.h - y));
        return;
      case "vstripes":
        for (let x = 0; x < r.w; x += 4)
          ctx.rect(r.x + x, r.y, Math.min(2, r.w - x), r.h);
        return;
      case "checker":
        for (let y = 0; y < r.h; y += 3)
          for (let x = (y / 3) % 2 ? 3 : 0; x < r.w; x += 6)
            ctx.rect(
              r.x + x,
              r.y + y,
              Math.min(3, r.w - x),
              Math.min(3, r.h - y),
            );
        return;
      case "dots": // marco fino + puntos
        ctx.rect(r.x, r.y, r.w, 2);
        ctx.rect(r.x, r.y + r.h - 2, r.w, 2);
        ctx.rect(r.x, r.y, 2, r.h);
        ctx.rect(r.x + r.w - 2, r.y, 2, r.h);
        for (let y = 5; y < r.h - 4; y += 5)
          for (let x = 5; x < r.w - 4; x += 5) ctx.rect(r.x + x, r.y + y, 2, 2);
        return;
      default: // solid
        ctx.rect(r.x, r.y, r.w, r.h);
    }
  }
  // Un trazo por color: el glow cuesta 7 llamadas como mucho, no 60.
  function drawBlocks() {
    const style = palette.block;
    ctx.save();
    ctx.lineWidth = style.lineWidth;
    for (const [name, { color, pattern }] of Object.entries(palette.blocks)) {
      const group = blocks.filter((b) => b.color === name);
      if (!group.length) continue;
      ctx.beginPath();
      if (pattern !== "glass") {
        for (const b of group) tracePattern(pattern, b);
        ctx.fillStyle = color;
        ctx.fill();
        continue;
      }
      for (const b of group) {
        const r = blockRect(b);
        ctx.rect(r.x, r.y, r.w, r.h);
      }
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.globalAlpha = style.fillAlpha;
      ctx.shadowBlur = 0;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = style.glow;
      ctx.stroke();
      if (style.core) {
        ctx.shadowBlur = 0;
        ctx.lineWidth = 1;
        ctx.strokeStyle = style.core;
        ctx.stroke();
        ctx.lineWidth = style.lineWidth;
      }
    }
    ctx.restore();
  }
  // Destello: el bloque estalla en blanco, se expande y se apaga en su color.
  function drawFlashes() {
    ctx.save();
    ctx.lineWidth = 2;
    for (const f of flashes) {
      const t = f.elapsed / FLASH_MS;
      const { x, y, w, h } = blockRect(f, t * 6);
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.fillStyle = palette.flash;
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = palette.blocks[f.color].color;
      ctx.strokeRect(x, y, w, h);
    }
    ctx.restore();
  }
  // Nave-paleta: las puntas marcan dónde el rebote sale más abierto.
  function drawPaddle() {
    const tip = 12;
    const { body, tips, glow } = palette.paddle;
    ctx.save();
    ctx.shadowBlur = glow;
    ctx.shadowColor = body;
    ctx.fillStyle = body;
    ctx.fillRect(paddle.x, PADDLE_Y, PADDLE_W, PADDLE_H);
    ctx.shadowColor = tips;
    ctx.fillStyle = tips;
    ctx.fillRect(paddle.x, PADDLE_Y, tip, PADDLE_H);
    ctx.fillRect(paddle.x + PADDLE_W - tip, PADDLE_Y, tip, PADDLE_H);
    ctx.restore();
  }
  // Núcleo de plasma: centro claro con halo (o píxel cuadrado en retro).
  function drawBall() {
    const { halo, core, glow, shape } = palette.ball;
    const cx = ball.x + BALL / 2;
    const cy = ball.y + BALL / 2;
    ctx.save();
    if (shape === "square") {
      ctx.fillStyle = halo;
      ctx.fillRect(ball.x + 2, ball.y + 2, BALL - 4, BALL - 4);
      ctx.restore();
      return;
    }
    ctx.shadowBlur = glow;
    ctx.shadowColor = halo;
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, BALL / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = core;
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
    press,
    release,
    moveBy,
    // Redibuja el estado actual (reposo, pausa o fin incluidos) con la paleta nueva.
    setSkin(skin) {
      palette = BLOQUE_BUSTER_SKINS[skin];
      if (!destroyed) draw();
    },
  };
}
