/**
 * Drawing the tumbleweed scene on a 2D canvas: the stem cage with depth and
 * sun shading, its contact shadow, dust puffs, loose bits and wind-blown dust.
 *
 * Cost: per tumbleweed, one rotation of ~700 points and five strokes (one path
 * per shade); the puffs and shadows are pre-rendered sprites.
 */

import type { Body } from "./physics";
import type { TumbleweedModel } from "./model";

/** Dry straw, from the shadowed core to the sunlit tips. */
const TONES: readonly (readonly [number, number, number])[] = [
  [34, 21, 10],
  [62, 40, 19],
  [98, 67, 34],
  [142, 104, 58],
  [196, 160, 102],
];
const TONE_ALPHA = [0.75, 0.85, 0.92, 0.97, 1] as const;
const TONE_WIDTH = [0.7, 0.8, 0.9, 1, 1.1] as const;
/** Distance haze, mixed into far layers: the desert's pale sky-sand. */
const HAZE: readonly [number, number, number] = [214, 196, 170];
const LAYER_HAZE = [0, 0.22, 0.42] as const;
/** The sun: high, from the right and a little in front (the pilot still's shadows fall left). */
const LIGHT = (() => {
  const v = [0.5, -0.7, 0.5];
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l] as const;
})();

export interface Sprites {
  dust: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
  core: HTMLCanvasElement;
}

function radialSprite(size: number, stops: readonly (readonly [number, string])[]): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) return c;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

export function makeSprites(): Sprites {
  return {
    dust: radialSprite(64, [
      [0, "rgba(222,198,164,0.8)"],
      [0.45, "rgba(210,182,146,0.4)"],
      [1, "rgba(200,172,138,0)"],
    ]),
    shadow: radialSprite(64, [
      [0, "rgba(46,30,16,0.7)"],
      [0.55, "rgba(46,30,16,0.32)"],
      [1, "rgba(40,24,12,0)"],
    ]),
    core: radialSprite(64, [
      [0, "rgba(58,38,18,0.5)"],
      [0.55, "rgba(58,38,18,0.22)"],
      [1, "rgba(52,36,20,0)"],
    ]),
  };
}

/** Scratch buffers for the projected points, grown as needed. */
let sx = new Float32Array(0);
let sy = new Float32Array(0);
let shade = new Float32Array(0);
/** Segments sorted by tone (a counting sort per frame), and where each tone starts. */
let order = new Uint16Array(0);
let segTone = new Uint8Array(0);
const toneStart = new Int32Array(TONES.length + 1);
const toneFill = new Int32Array(TONES.length);

function rgba(t: readonly [number, number, number], haze: number, a: number): string {
  const r = Math.round(t[0] + (HAZE[0] - t[0]) * haze);
  const g = Math.round(t[1] + (HAZE[1] - t[1]) * haze);
  const b = Math.round(t[2] + (HAZE[2] - t[2]) * haze);
  return `rgba(${r},${g},${b},${a})`;
}
const toneCache = new Map<string, string>();
function tone(i: number, layer: number): string {
  const key = `${i}:${layer}`;
  let s = toneCache.get(key);
  if (!s) {
    const haze = LAYER_HAZE[Math.min(2, layer)] ?? 0;
    s = rgba(TONES[i], haze, TONE_ALPHA[i] * (1 - haze * 0.35));
    toneCache.set(key, s);
  }
  return s;
}

/** Screen-space centre of a body (its bottom sits on ground - h), with the squash bob. */
export function bodyCentre(b: Body): { x: number; y: number } {
  const sqY = 1 + b.squash;
  return { x: b.x, y: b.ground - b.h - b.r * sqY };
}

export function drawShadow(ctx: CanvasRenderingContext2D, sprites: Sprites, b: Body, alpha: number): void {
  const lift = Math.min(1, b.h / (b.r * 4));
  const w = b.r * 3.2 * (1 - lift * 0.3);
  const h = b.r * 0.5 * (1 - lift * 0.3);
  ctx.globalAlpha = alpha * (1 - lift * 0.65) * (b.layer === 0 ? 1 : 0.8);
  // The sun is to the right: the shadow stretches off to the left, like the figure's.
  ctx.drawImage(sprites.shadow, b.x - w * 0.5 - b.r * (0.75 + lift * 0.6), b.ground - h * 0.6, w, h);
}

export function drawBody(
  ctx: CanvasRenderingContext2D,
  sprites: Sprites,
  model: TumbleweedModel,
  b: Body,
  alpha: number
): void {
  const pts = model.points;
  const n = pts.length / 3;
  if (sx.length < n) {
    sx = new Float32Array(n);
    sy = new Float32Array(n);
    shade = new Float32Array(n);
  }
  // Roll about the screen's z axis (theta), with the axis wobbling (yaw about
  // y, a slow nod about x), so it tumbles rather than spins like a wheel.
  const ct = Math.cos(b.theta);
  const st = Math.sin(b.theta);
  const cy = Math.cos(b.yaw);
  const sy0 = Math.sin(b.yaw);
  const pitch = 0.35 * Math.sin(b.pitchPhase);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const sqY = 1 + b.squash;
  const sqX = 1 - b.squash * 0.55;
  const { x: cx, y: cyS } = bodyCentre(b);
  const r = b.r;
  for (let i = 0; i < n; i++) {
    let x = pts[i * 3];
    let y = pts[i * 3 + 1];
    let z = pts[i * 3 + 2];
    // yaw (about y)
    let t = x * cy + z * sy0;
    z = -x * sy0 + z * cy;
    x = t;
    // pitch (about x)
    t = y * cp - z * sp;
    z = y * sp + z * cp;
    y = t;
    // roll (about z)
    t = x * ct - y * st;
    y = x * st + y * ct;
    x = t;
    // A little perspective: the near side is larger.
    const p = 1 + z * 0.12;
    sx[i] = cx + x * r * sqX * p;
    sy[i] = cyS + y * r * sqY * p;
    const lit = Math.max(0, (x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2]) * model.invLen[i]);
    shade[i] = 0.58 * ((z + 1) / 2) + 0.42 * lit;
  }

  ctx.globalAlpha = alpha * 0.85;
  const core = r * 1.15;
  ctx.drawImage(sprites.core, cx - core, cyS - core, core * 2, core * 2);

  ctx.globalAlpha = alpha;
  const segs = model.segments;
  const width = Math.max(0.6, r / 32);
  const nSeg = segs.length / 2;
  if (order.length < nSeg) {
    order = new Uint16Array(nSeg);
    segTone = new Uint8Array(nSeg);
  }
  const k = TONES.length;
  toneStart.fill(0);
  for (let s = 0; s < nSeg; s++) {
    const m = (shade[segs[s * 2]] + shade[segs[s * 2 + 1]]) * 0.5;
    const t = Math.min(k - 1, Math.max(0, Math.floor(m * k)));
    segTone[s] = t;
    toneStart[t + 1]++;
  }
  for (let t = 0; t < k; t++) toneStart[t + 1] += toneStart[t];
  for (let t = 0; t < k; t++) toneFill[t] = toneStart[t];
  for (let s = 0; s < nSeg; s++) order[toneFill[segTone[s]]++] = s;
  for (let toneIdx = 0; toneIdx < k; toneIdx++) {
    const from = toneStart[toneIdx];
    const to = toneStart[toneIdx + 1];
    if (from === to) continue;
    ctx.beginPath();
    // Stems are chains: a segment that starts where the last one ended continues the line.
    let end = -1;
    for (let o = from; o < to; o++) {
      const s = order[o];
      const a = segs[s * 2];
      const c = segs[s * 2 + 1];
      if (a !== end) ctx.moveTo(sx[a], sy[a]);
      ctx.lineTo(sx[c], sy[c]);
      end = c;
    }
    ctx.strokeStyle = tone(toneIdx, b.layer);
    ctx.lineWidth = width * TONE_WIDTH[toneIdx];
    ctx.stroke();
  }
}

/** A dust puff (sprite). */
export interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  grow: number;
  life: number;
  max: number;
  alpha: number;
  layer: number;
  /** Pixels per metre of its layer (how fast the wind moves it on screen). */
  ppm: number;
}

/** A loose bit of stem, broken off and carried by the wind. */
export interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  len: number;
  bend: number;
  life: number;
  max: number;
  ground: number;
  layer: number;
  flutter: number;
  ppm: number;
}

/** A streak of blown dust low over the ground (strong wind only). */
export interface Streak {
  x: number;
  y: number;
  vx: number;
  len: number;
  thick: number;
  life: number;
  max: number;
  alpha: number;
}

/** Alpha by position: 0 where the picture has faded into the dark (its left edge on desktop, its bottom). */
export type FadeAt = (x: number, y: number) => number;

export function drawPuffs(ctx: CanvasRenderingContext2D, sprites: Sprites, puffs: readonly Puff[], layer: number, alpha: number, fadeAt: FadeAt): void {
  for (const p of puffs) {
    if (p.layer !== layer) continue;
    const u = p.life / p.max;
    ctx.globalAlpha = alpha * fadeAt(p.x, p.y) * p.alpha * (1 - u) * Math.min(1, u * 6);
    // Dust sits on the ground and billows up, not down into it.
    ctx.drawImage(sprites.dust, p.x - p.r, p.y - p.r * 1.15, p.r * 2, p.r * 1.45);
  }
}

export function drawBits(ctx: CanvasRenderingContext2D, bits: readonly Bit[], layer: number, alpha: number, fadeAt: FadeAt): void {
  let any = false;
  ctx.beginPath();
  for (const b of bits) {
    if (b.layer !== layer || fadeAt(b.x, b.y) < 0.5) continue;
    any = true;
    const c = Math.cos(b.a);
    const s = Math.sin(b.a);
    const h = b.len / 2;
    const bx = -s * b.bend;
    const by = c * b.bend;
    ctx.moveTo(b.x - c * h, b.y - s * h);
    ctx.quadraticCurveTo(b.x + bx, b.y + by, b.x + c * h, b.y + s * h);
  }
  if (!any) return;
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = tone(3, layer);
  ctx.lineWidth = layer === 0 ? 1 : 0.75;
  ctx.stroke();
}

export function drawStreaks(ctx: CanvasRenderingContext2D, sprites: Sprites, streaks: readonly Streak[], alpha: number, fadeAt: FadeAt): void {
  for (const s of streaks) {
    const u = s.life / s.max;
    ctx.globalAlpha = alpha * fadeAt(s.x, s.y) * s.alpha * Math.sin(Math.PI * Math.min(1, u));
    ctx.drawImage(sprites.dust, s.x - s.len / 2, s.y - s.thick / 2, s.len, s.thick);
  }
}
