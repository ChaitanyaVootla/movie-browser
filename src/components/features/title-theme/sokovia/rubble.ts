/** What falls off the torn ground: painted rocks and dust, and how they fall. Lengths in layer px. */
import { between, type Rng } from "../kit";

export interface Rock {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  turn: number;
  spin: number;
  /** Which painted rock. */
  look: number;
  age: number;
}
export interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  turn: number;
  age: number;
  life: number;
  power: number;
  look: number;
}
export const LOOKS = 6;
const SPRITE = 48;
const PUFF = 96;

/** Depth of the root under the street at `u` (-1..1 across), as a share of its full depth. */
export const rootDepth = (u: number): number => 1 - Math.min(1, Math.abs(u)) ** 1.43;

export function shedRock(rng: Rng, at: { x: number; y: number }, side: number): Rock {
  const big = rng() ** 3;
  return { ...at, vx: between(rng, -0.07, 0.07) * side, vy: between(rng, 0, 0.12) * side, size: side * (0.011 + 0.052 * big), turn: rng() * 6.28, spin: between(rng, -5, 5) * (1 - 0.6 * big), look: Math.floor(rng() * LOOKS), age: 0 };
}
export function puffOf(rng: Rng, at: { x: number; y: number }, side: number, power: number): Puff {
  return { ...at, vx: between(rng, -0.1, 0.1) * side, vy: between(rng, 0.03, 0.2) * side, size: side * between(rng, 0.24, 0.46), turn: rng() * 6.28, age: 0, life: between(rng, 2, 3.6), power, look: Math.floor(rng() * 3) };
}
/** Falls everything one step and drops what is gone below `floor`. */
export function stepRubble(rocks: Rock[], puffs: Puff[], dt: number, side: number, floor: number): void {
  for (let i = rocks.length - 1; i >= 0; i--) {
    const r = rocks[i];
    r.age += dt;
    r.vy += side * 0.95 * dt; // slow: it is large and far away
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.turn += r.spin * dt;
    if (r.y > floor) rocks.splice(i, 1);
  }
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.age += dt;
    const slow = Math.exp(-dt * 1.5);
    p.vx *= slow;
    p.vy *= slow;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.size += side * 0.1 * dt;
    if (p.age > p.life) puffs.splice(i, 1);
  }
}

function sheet(side: number): { c: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  const c = document.createElement("canvas");
  c.width = c.height = side;
  const ctx = c.getContext("2d");
  return ctx ? { c, ctx } : null;
}
/** A broken stone: a few flat faces, the light from the upper right, soil still on it. */
export function paintRock(ctx: CanvasRenderingContext2D, rng: Rng, side: number): void {
  const n = 7 + Math.floor(rng() * 3);
  const flat = between(rng, 0.62, 0.95);
  const pts = Array.from({ length: n }, (_, i) => {
    const a = ((i + between(rng, -0.3, 0.3)) / n) * Math.PI * 2;
    const r = side * between(rng, 0.3, 0.47);
    return { x: side / 2 + Math.cos(a) * r, y: side / 2 + Math.sin(a) * r * flat };
  });
  const mid = { x: side * between(rng, 0.42, 0.6), y: side * between(rng, 0.38, 0.52) };
  const mid2 = { x: mid.x - side * 0.12, y: mid.y + side * 0.14 };
  const warm = rng() < 0.3;
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % n];
    const c = i % 3 === 0 ? mid2 : mid;
    const nx = (p.x + q.x) / 2 - side / 2;
    const ny = (p.y + q.y) / 2 - side / 2;
    const l = Math.max(0, (nx * 0.55 - ny * 0.8) / (side * 0.42)) * 0.85 + 0.12 + 0.1 * rng();
    const v = Math.round(24 + 128 * l);
    ctx.fillStyle = warm ? `rgb(${v},${Math.round(v * 0.9)},${Math.round(v * 0.8)})` : `rgb(${Math.round(v * 0.9)},${Math.round(v * 0.98)},${v})`;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(mid.x, mid.y);
    ctx.closePath();
    ctx.fill();
  });
  ctx.globalCompositeOperation = "source-atop";
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = rng() < 0.6 ? "rgba(8,10,12,.32)" : "rgba(190,205,212,.2)";
    ctx.fillRect(rng() * side, rng() * side, between(rng, 1, 3.4), between(rng, 1, 2.4));
  }
  ctx.globalCompositeOperation = "source-over";
}
/** Grey dust: many soft lumps, thicker on one side. */
export function paintPuff(ctx: CanvasRenderingContext2D, rng: Rng, side: number): void {
  for (let i = 0; i < 26; i++) {
    const a = rng() * 6.28;
    const d = side * 0.3 * Math.sqrt(rng());
    const r = side * between(rng, 0.07, 0.2);
    const [x, y] = [side / 2 + Math.cos(a) * d, side / 2 + Math.sin(a) * d];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const v = Math.round(120 + 60 * rng() - (y / side) * 50);
    g.addColorStop(0, `rgba(${v},${v + 8},${v + 12},.17)`);
    g.addColorStop(1, `rgba(${v},${v + 8},${v + 12},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
export interface Sprites {
  rocks: HTMLCanvasElement[];
  puffs: HTMLCanvasElement[];
}
export function paintSprites(rng: Rng): Sprites {
  const make = (n: number, side: number, paint: (ctx: CanvasRenderingContext2D, rng: Rng, side: number) => void) =>
    Array.from({ length: n }, () => sheet(side)).flatMap((s) => {
      if (!s) return [];
      paint(s.ctx, rng, side);
      return [s.c];
    });
  return { rocks: make(LOOKS, SPRITE, paintRock), puffs: make(3, PUFF, paintPuff) };
}
export function drawRubble(ctx: CanvasRenderingContext2D, sprites: Sprites, rocks: readonly Rock[], puffs: readonly Puff[], floor: number, side: number): void {
  for (const p of puffs) {
    const s = sprites.puffs[p.look % sprites.puffs.length];
    if (!s) continue;
    const k = p.age / p.life;
    ctx.globalAlpha = p.power * Math.min(1, k * 7) * (1 - k) ** 1.4;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.turn);
    ctx.drawImage(s, -p.size / 2, -p.size / 2, p.size, p.size);
    ctx.restore();
  }
  for (const r of rocks) {
    const s = sprites.rocks[r.look];
    if (!s) continue;
    ctx.globalAlpha = Math.min(1, r.age * 9) * Math.min(1, Math.max(0, (floor - r.y) / (side * 0.4)));
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.turn);
    ctx.drawImage(s, -r.size / 2, -r.size / 2, r.size, r.size);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
/** The thin band of ash and dust that always hangs under it. */
export function paintBand(ctx: CanvasRenderingContext2D, puffs: readonly HTMLCanvasElement[], rng: Rng, w: number, h: number): void {
  for (let i = 0; i < 46 && puffs.length; i++) {
    const u = between(rng, -1, 1);
    const s = h * between(rng, 0.5, 1.15);
    ctx.globalAlpha = between(rng, 0.12, 0.34) * (1 - u * u) ** 1.5;
    ctx.save();
    ctx.translate(w / 2 + u * w * 0.42, h * (0.5 + between(rng, -0.12, 0.12)));
    ctx.scale(2.1, 0.62);
    ctx.rotate(rng() * 6.28);
    ctx.drawImage(puffs[i % puffs.length], -s / 2, -s / 2, s, s);
    ctx.restore();
  }
  for (let i = 0; i < 90; i++) {
    const u = between(rng, -1, 1) * Math.sqrt(rng());
    ctx.globalAlpha = between(rng, 0.12, 0.5) * (1 - u * u);
    ctx.fillStyle = "rgb(176,190,196)";
    const s = between(rng, 0.5, 1.5);
    ctx.fillRect(w / 2 + u * w * 0.46, h * between(rng, 0.12, 0.9), s, s);
  }
  ctx.globalAlpha = 1;
}
