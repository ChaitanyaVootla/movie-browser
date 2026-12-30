/** The light of the shot: the beam, the fan it splashes into, sparks and concrete dust. Canvas 2D, sprites painted once. */
import type { Point } from "../kit";

export interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  r: number;
  kind: "hot" | "cold" | "dust";
}
/** One deflected ray. */
export interface Ray {
  a: number;
  len: number;
  w: number;
  seed: number;
}
const MAX = 200;
export function splash(bits: Bit[], rng: () => number, at: Point, out: Point, n: number, u: number): void {
  const a0 = Math.atan2(out.y, out.x);
  for (let i = 0; i < n && bits.length < MAX; i++) {
    const a = a0 + (rng() + rng() + rng() - 1.5) * 1.5;
    const v = u * (1.4 + 7 * rng() ** 1.7);
    bits.push({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - u * 0.5, age: 0, life: 0.25 + 0.75 * rng() ** 1.5, r: u * (0.0035 + 0.007 * rng() ** 2), kind: rng() < 0.68 ? "hot" : "cold" });
  }
}
export function kick(bits: Bit[], rng: () => number, x: number, y: number, w: number, n: number, u: number, dir: number): void {
  for (let i = 0; i < n && bits.length < MAX; i++)
    bits.push({ x: x + (rng() - 0.5) * w, y: y - rng() * u * 0.05, vx: (dir * (0.2 + rng()) + (rng() - 0.5)) * u * 0.5, vy: -rng() * u * 0.32, age: 0, life: 0.9 + rng() * 1.1, r: u * (0.12 + 0.16 * rng()), kind: "dust" });
}
export function stepBits(bits: Bit[], dt: number, u: number, floor: number): boolean {
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i];
    b.age += dt;
    if (b.age >= b.life) {
      bits[i] = bits[bits.length - 1];
      bits.pop();
      continue;
    }
    const drag = Math.exp(-dt * (b.kind === "dust" ? 1.8 : 1.5));
    b.vx *= drag;
    b.vy = b.vy * drag + (b.kind === "dust" ? 0.1 : b.kind === "hot" ? 5.5 : 2) * u * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.kind !== "dust" && b.y > floor && b.vy > 0) {
      b.y = floor;
      b.vy *= -0.36;
      b.vx *= 0.7;
    }
  }
  return bits.length > 0;
}
const cache = new Map<string, HTMLCanvasElement>();
function sprite(name: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const have = cache.get(name);
  if (have) return have;
  const e = document.createElement("canvas");
  e.width = w;
  e.height = h;
  const c = e.getContext("2d");
  if (c) paint(c);
  cache.set(name, e);
  return e;
}
const round = (name: string, stops: [number, string][]) =>
  sprite(name, 128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [k, v] of stops) g.addColorStop(k, v);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
export const flash = () => round("flash", [[0, "rgba(255,255,255,1)"], [0.1, "rgba(226,242,255,0.9)"], [0.28, "rgba(128,192,255,0.34)"], [0.6, "rgba(70,138,236,0.1)"], [1, "rgba(50,110,220,0)"]]);
const dust = () => round("dust", [[0, "rgba(150,138,122,0.4)"], [0.5, "rgba(134,122,108,0.14)"], [1, "rgba(120,110,98,0)"]]);
/** A stroke of light: white core, blue skirt, soft at the far end. */
const shaft = () =>
  sprite("shaft", 256, 64, (c) => {
    const img = c.createImageData(256, 64);
    for (let y = 0; y < 64; y++)
      for (let x = 0; x < 256; x++) {
        const v = Math.abs(y - 31.5) / 32;
        const end = Math.min(1, x / 10) * (1 - (x / 255) ** 3);
        const core = Math.exp(-((v / 0.13) ** 2));
        const skirt = Math.exp(-((v / 0.4) ** 2)) * (1 - v);
        const a = Math.min(1, core + skirt * 0.55) * end;
        const i = (y * 256 + x) * 4;
        img.data[i] = 104 + 151 * core;
        img.data[i + 1] = 176 + 79 * core;
        img.data[i + 2] = 255;
        img.data[i + 3] = 255 * a;
      }
    c.putImageData(img, 0, 0);
  });
function stroke(ctx: CanvasRenderingContext2D, from: Point, angle: number, len: number, w: number, alpha: number): void {
  ctx.save();
  ctx.translate(from.x, from.y);
  ctx.rotate(angle);
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(shaft(), -w * 0.1, -w / 2, len, w);
  ctx.restore();
}
export interface Shot {
  from: Point;
  at: Point;
  out: Point;
  rays: Ray[];
  /** 0..1 strength, and how far the front has come. */
  k: number;
  reach: number;
  clock: number;
  /** The ground: deflected light ends there. */
  floor: number;
}
export function makeRays(rng: () => number): Ray[] {
  return Array.from({ length: 13 }, (_, i) => ({ a: (i - 6) * 0.25 + (rng() - 0.5) * 0.3, len: 0.55 + 1.7 * rng() ** 1.6, w: 0.06 + 0.2 * rng() ** 1.5, seed: rng() * 9 }));
}
export function paintFx(ctx: CanvasRenderingContext2D, bits: readonly Bit[], shot: Shot | null, u: number): void {
  for (const b of bits) {
    if (b.kind !== "dust") continue;
    const k = b.age / b.life;
    const r = b.r * (0.6 + 1.7 * k);
    ctx.globalAlpha = 0.75 * Math.min(1, k * 8) * (1 - k) ** 1.5;
    ctx.drawImage(dust(), b.x - r, b.y - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = "lighter";
  if (shot && shot.k > 0.01) {
    const { from, at, out, k, clock } = shot;
    const a = Math.atan2(at.y - from.y, at.x - from.x);
    const len = Math.hypot(at.x - from.x, at.y - from.y);
    const jitter = 1 + 0.12 * Math.sin(clock * 211);
    stroke(ctx, from, a, len * shot.reach * 1.1, u * 0.66 * jitter * k, 0.6 * k);
    stroke(ctx, from, a, len * shot.reach * 1.04, u * 0.3 * jitter * k, k);
    if (shot.reach >= 1) {
      const a0 = Math.atan2(out.y, out.x);
      for (const r of shot.rays) {
        const wob = Math.sin(clock * (31 + r.seed * 7) + r.seed * 5);
        const dir = a0 + r.a + wob * 0.07;
        const down = Math.sin(dir);
        const len = Math.min(u * r.len * (0.75 + 0.3 * wob), down > 0.05 ? Math.max(0, shot.floor - at.y) / down : Infinity);
        stroke(ctx, at, dir, len, u * r.w, k * (0.5 + 0.35 * wob));
      }
      const s = u * (0.95 + 0.1 * Math.sin(clock * 157)) * k;
      ctx.globalAlpha = Math.min(1, k);
      ctx.drawImage(flash(), at.x - s, at.y - s, s * 2, s * 2);
      ctx.globalAlpha = 0.5 * k;
      ctx.drawImage(flash(), at.x - s * 1.9, at.y - s * 0.22, s * 3.8, s * 0.44);
    }
  }
  ctx.lineCap = "round";
  for (const b of bits) {
    if (b.kind === "dust") continue;
    const k = 1 - b.age / b.life;
    ctx.globalAlpha = Math.min(1, k * 1.6);
    ctx.strokeStyle = b.kind === "cold" ? "rgb(190,224,255)" : k > 0.7 ? "rgb(255,240,212)" : k > 0.35 ? "rgb(255,190,104)" : "rgb(232,104,40)";
    ctx.lineWidth = b.r * 2 * (0.5 + 0.5 * k);
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.032, b.y - b.vy * 0.032);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}
