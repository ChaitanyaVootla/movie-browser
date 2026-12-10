/**
 * Drawing the tumbleweed scene on a 2D canvas: the stem cage with depth and
 * sun shading, its contact shadow, dust puffs, loose bits and wind-blown dust.
 *
 * Cost: per tumbleweed, one rotation of ~700 points and five strokes (one path
 * per shade); the puffs and shadows are pre-rendered sprites.
 */

import type { Grit, Haze } from "./dust";
import type { Body } from "./physics";
import { rng } from "./model";
import type { TumbleweedModel } from "./model";

type Rgb = readonly [number, number, number];

/**
 * Optional tint (the desert-wind preset's `tint`): every colour below keeps its
 * lightness and takes the tint's hue. Null = the pilot's ochre, exactly as tuned.
 * Set by `makeSprites` (one tumbleweed scene per page).
 */
let tintRgb: Rgb | null = null;
const luma = (c: Rgb) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
/** A colour moved to the tint's hue at its own lightness. */
export function tinted(c: Rgb, tint: Rgb | null = tintRgb): Rgb {
  if (!tint) return c;
  const k = luma(c) / Math.max(1, luma(tint));
  const ch = (i: number) => Math.round(Math.min(255, Math.max(0, tint[i] * k)));
  return [ch(0), ch(1), ch(2)];
}
const rgbTriplet = (c: Rgb) => {
  const t = tinted(c);
  return t[0] + "," + t[1] + "," + t[2];
};
function parseHex(hex: string | null | undefined): Rgb | null {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** "rgba(r,g,b,a)" of a tuned colour, through the tint. */
const rgbaOf = (c: Rgb, a: number) => "rgba(" + rgbTriplet(c) + "," + a + ")";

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
  /** Wisps of blowing dust (soft, streaky, wider than tall). */
  wisps: HTMLCanvasElement[];
  /** The floor veil: warm, densest just above the ground, open at the top. */
  veil: HTMLCanvasElement;
  /** A streak of blown sand (drawn head right; mirrored for a left wind). */
  streak: HTMLCanvasElement;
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

/**
 * Sun-bleached ochre: a step darker and warmer than the pale salt flat, so the
 * dust reads against it (and against the blue sky above the horizon).
 */
const DUST: Rgb = [204, 158, 102];
let DUST_RGB = "204,158,102";
/** The shadowed underside of a dust cloud. */
const SHADE: Rgb = [122, 84, 46];
let DUST_SHADE = "122,84,46";
const dust = (a: number) => "rgba(" + DUST_RGB + "," + a + ")";

function wispSprite(seed: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  const W = 192;
  const H = 64;
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (!g) return c;
  const r = rng(seed);
  // Overlapping soft lenses, stretched along the wind, thinning toward the ends.
  // Each lens stays wholly inside the sprite, so no edge is ever cut straight.
  for (let i = 0; i < 9; i++) {
    const rad = 10 + r() * 12;
    const sxL = 1.8 + r() * 1.1;
    const syL = 0.55 + r() * 0.3;
    const hw = rad * sxL;
    const hh = rad * syL;
    const x = hw + r() * (W - 2 * hw);
    const y = Math.max(hh, Math.min(H - hh, H * 0.4 + r() * H * 0.25));
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, rad);
    const a = 0.65 + r() * 0.3;
    grad.addColorStop(0, dust(a));
    grad.addColorStop(0.55, dust(a * 0.6));
    grad.addColorStop(1, dust(0));
    g.save();
    g.translate(x, y);
    g.scale(sxL, syL);
    g.fillStyle = grad;
    g.fillRect(-rad, -rad, rad * 2, rad * 2);
    g.restore();
  }
  // Shade the underside: sunlit on top, a soft brown shadow toward the ground.
  g.globalCompositeOperation = "source-atop";
  const shade = g.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, rgbaOf([255, 236, 200], 0.25));
  shade.addColorStop(0.45, "rgba(" + DUST_SHADE + ",0)");
  shade.addColorStop(1, "rgba(" + DUST_SHADE + ",0.75)");
  g.fillStyle = shade;
  g.fillRect(0, 0, W, H);
  return c;
}

/** A streak of blown sand: a thin line, densest just behind its head, fading at both ends. */
function streakSprite(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 8;
  const g = c.getContext("2d");
  if (!g) return c;
  const h = g.createLinearGradient(0, 0, 128, 0);
  h.addColorStop(0, dust(0));
  h.addColorStop(0.55, dust(0.55));
  h.addColorStop(0.85, "rgba(" + DUST_SHADE + ",0.85)");
  h.addColorStop(1, dust(0));
  g.fillStyle = h;
  g.fillRect(0, 2, 128, 4);
  g.globalAlpha = 0.45;
  g.fillRect(0, 1, 128, 6);
  g.globalCompositeOperation = "destination-in";
  const v = g.createLinearGradient(0, 0, 0, 8);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(0.5, "rgba(0,0,0,1)");
  v.addColorStop(1, "rgba(0,0,0,0)");
  g.globalAlpha = 1;
  g.fillStyle = v;
  g.fillRect(0, 0, 128, 8);
  return c;
}

function veilSprite(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d");
  if (!g) return c;
  const v = g.createLinearGradient(0, 0, 0, 64);
  v.addColorStop(0, dust(0));
  v.addColorStop(0.55, dust(0.55));
  v.addColorStop(0.8, dust(0.8));
  v.addColorStop(1, dust(0));
  g.fillStyle = v;
  g.fillRect(0, 0, 256, 64);
  // Fade in from the left (the picture's dark edge on desktop).
  g.globalCompositeOperation = "destination-in";
  const h = g.createLinearGradient(0, 0, 256, 0);
  h.addColorStop(0, "rgba(0,0,0,0)");
  h.addColorStop(0.2, "rgba(0,0,0,1)");
  h.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = h;
  g.fillRect(0, 0, 256, 64);
  return c;
}

export function makeSprites(tint: string | null = null): Sprites {
  tintRgb = parseHex(tint);
  DUST_RGB = rgbTriplet(DUST);
  DUST_SHADE = rgbTriplet(SHADE);
  toneCache.clear();
  return {
    wisps: [wispSprite(11), wispSprite(23), wispSprite(37)],
    veil: veilSprite(),
    streak: streakSprite(),
    dust: radialSprite(64, [
      [0, rgbaOf([196, 150, 96], 0.95)],
      [0.45, rgbaOf([206, 162, 108], 0.55)],
      [1, rgbaOf([206, 162, 108], 0)],
    ]),
    shadow: radialSprite(64, [
      [0, rgbaOf([46, 30, 16], 0.7)],
      [0.55, rgbaOf([46, 30, 16], 0.32)],
      [1, rgbaOf([40, 24, 12], 0)],
    ]),
    core: radialSprite(64, [
      [0, rgbaOf([58, 38, 18], 0.5)],
      [0.55, rgbaOf([58, 38, 18], 0.22)],
      [1, rgbaOf([52, 36, 20], 0)],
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

function rgba(raw: Rgb, haze: number, a: number): string {
  const t = tinted(raw);
  const hz = tinted(HAZE);
  const r = Math.round(t[0] + (hz[0] - t[0]) * haze);
  const g = Math.round(t[1] + (hz[1] - t[1]) * haze);
  const b = Math.round(t[2] + (hz[2] - t[2]) * haze);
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
  alpha: number,
  /** Where to centre it (default: where the body is). */
  at?: { x: number; y: number }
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
  const { x: cx, y: cyS } = at ?? bodyCentre(b);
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

/** A tumbleweed drawn into its own small canvas, re-drawn every other frame and blitted every frame. */
export interface BallCache {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  half: number;
  dpr: number;
}

export function createBallCache(): BallCache {
  return { canvas: document.createElement("canvas"), ctx: null, half: 0, dpr: 0 };
}

/**
 * The stems are the costliest thing to draw; re-drawing them at 30 Hz (the
 * spin moves a few degrees a frame) while the ball's position, alpha and
 * shadow update at 60 keeps the motion smooth for about half the work.
 */
export function drawBodyCached(
  ctx: CanvasRenderingContext2D,
  sprites: Sprites,
  model: TumbleweedModel,
  b: Body,
  alpha: number,
  cache: BallCache,
  refresh: boolean,
  dpr: number
): void {
  // Stems reach 1.25 r, perspective adds 12%, a stretch 22%: 1.75 r covers it.
  const half = Math.ceil(b.r * 1.75);
  if (!cache.ctx || cache.half !== half || cache.dpr !== dpr) {
    cache.canvas.width = cache.canvas.height = Math.ceil(half * 2 * dpr);
    cache.ctx = cache.canvas.getContext("2d");
    cache.half = half;
    cache.dpr = dpr;
    refresh = true;
  }
  const g = cache.ctx;
  if (!g) {
    drawBody(ctx, sprites, model, b, alpha);
    return;
  }
  if (refresh) {
    g.setTransform(dpr, 0, 0, dpr, half * dpr, half * dpr);
    g.clearRect(-half, -half, half * 2, half * 2);
    g.lineCap = "round";
    drawBody(g, sprites, model, b, 1, { x: 0, y: 0 });
  }
  const c = bodyCentre(b);
  ctx.globalAlpha = alpha;
  ctx.drawImage(cache.canvas, c.x - half, c.y - half, half * 2, half * 2);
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
    if (s.vx >= 0) ctx.drawImage(sprites.streak, s.x - s.len / 2, s.y - s.thick / 2, s.len, s.thick);
    else {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(-1, 1);
      ctx.drawImage(sprites.streak, -s.len / 2, -s.thick / 2, s.len, s.thick);
      ctx.restore();
    }
  }
}

/** Alpha over a particle's life: a quick fade in, a long fade out. */
function lifeAlpha(life: number, max: number): number {
  const u = life / max;
  return Math.min(1, life / 0.2) * (1 - u * u);
}

export function drawHaze(ctx: CanvasRenderingContext2D, sprites: Sprites, haze: readonly Haze[], alpha: number, fadeAt: FadeAt): void {
  for (let i = 0; i < haze.length; i++) {
    const p = haze[i];
    const a = alpha * fadeAt(p.x, p.y) * p.alpha * lifeAlpha(p.life, p.max);
    if (a < 0.004) continue;
    ctx.globalAlpha = a;
    // Flat lenses hugging the ground, not columns.
    const w = p.r * 2.8;
    const h = p.r * 0.62;
    ctx.drawImage(sprites.wisps[p.variant % sprites.wisps.length], p.x - w / 2, p.y - h * 0.6, w, h);
  }
}

/** Grit: tiny dark grains, one path. */
export function drawGrit(ctx: CanvasRenderingContext2D, grit: readonly Grit[], alpha: number, fadeAt: FadeAt): void {
  if (!grit.length) return;
  ctx.beginPath();
  for (const g of grit) {
    if (fadeAt(g.x, g.y) < 0.4) continue;
    const s = g.size;
    ctx.rect(g.x - s / 2, g.y - s, s * 1.4, s);
  }
  ctx.globalAlpha = alpha * 0.85;
  ctx.fillStyle = "rgb(" + rgbTriplet([118, 86, 52]) + ")";
  ctx.fill();
}

/** The floor veil over [left, right], from above the horizon down to the near ground. */
export function drawVeil(
  ctx: CanvasRenderingContext2D,
  sprites: Sprites,
  veil: number,
  alpha: number,
  box: { left: number; right: number; top: number; bottom: number }
): void {
  if (veil <= 0.005) return;
  ctx.globalAlpha = alpha * Math.min(1, veil * 2) * 0.32;
  ctx.drawImage(sprites.veil, box.left, box.top, box.right - box.left, box.bottom - box.top);
}
