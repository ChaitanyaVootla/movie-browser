/** Paints black ants from the side: dark gloss, a warm edge towards the picture, real joints. Body once; one sprite per step of the legs. */
import { clamp, createRng, lerp, smoothstep } from "../kit";
import { fbm, lit, mix, noise, paintPixels, type Rgb } from "./shade";

export const STEPS = 14;
/** Sprite box in body lengths: the feet stand at y = 0. */
const BOX = { left: 0.98, right: 0.72, up: 0.66, down: 0.12 };
export interface AntSprites {
  body: number;
  dpr: number;
  /** One sheet, a column per step. Rows: walking right, left; the same without antennae; in the air right, left (the winged one). */
  sheet: HTMLCanvasElement;
  w: number;
  h: number;
}
interface Part {
  x: number;
  y: number;
  a: number;
  b: number;
  tilt: number;
  color: (u: number, v: number) => Rgb;
  gloss: number;
  /** Relief lines across it. */
  bands?: number;
}
const BLACK: Rgb = [0.017, 0.013, 0.011];
const BROWN: Rgb = [0.045, 0.024, 0.014];
const RUST: Rgb = [0.105, 0.038, 0.016];

function parts(winged: boolean): Part[] {
  const red = winged ? mix(RUST, BLACK, 0.7) : RUST;
  const mottled = (u: number, v: number) => mix(red, BROWN, smoothstep(0.42, 0.7, fbm(u * 3 + 4, v * 3)) * 0.8 + smoothstep(0.1, -0.7, v) * 0.35);
  return [
    { x: -0.3, y: -0.275, a: winged ? 0.25 : 0.215, b: winged ? 0.155 : 0.148, tilt: 0.16, gloss: 0.5, bands: 5, color: (u, v) => mix(BLACK, BROWN, fbm(u * 3, v * 3)) },
    { x: -0.062, y: -0.235, a: 0.03, b: 0.034, tilt: 0, gloss: 0.4, color: () => red },
    { x: -0.052, y: -0.272, a: 0.024, b: 0.066, tilt: -0.22, gloss: 0.5, color: mottled },
    { x: 0.035, y: -0.262, a: 0.078, b: 0.06, tilt: -0.34, gloss: 0.45, color: mottled },
    { x: 0.125, y: winged ? -0.33 : -0.312, a: winged ? 0.12 : 0.09, b: winged ? 0.092 : 0.068, tilt: -0.12, gloss: 0.5, color: mottled },
    { x: 0.215, y: -0.3, a: 0.034, b: 0.035, tilt: 0.3, gloss: 0.4, color: mottled },
  ];
}
const HEAD: Part = { x: 0.318, y: -0.292, a: 0.112, b: 0.087, tilt: 0.42, gloss: 0.75, color: (u, v) => mix(mix(RUST, BROWN, 0.35), BLACK, smoothstep(0.35, -0.5, v + 0.25 * fbm(u * 3, v * 3))) };

function body(L: number, dpr: number, face: 1 | -1, winged: boolean): HTMLCanvasElement {
  const list = [...parts(winged), HEAD];
  return paintPixels((BOX.left + BOX.right) * L, (BOX.up + BOX.down) * L, dpr, L, face > 0 ? BOX.left : BOX.right, BOX.up, (sx, y, px) => {
    const x = sx * face;
    let out: [number, number, number, number] | null = null;
    for (const p of list) {
      const [c, s] = [Math.cos(p.tilt), Math.sin(p.tilt)];
      const [dx, dy] = [x - p.x, y - p.y];
      let u = (dx * c + dy * s) / p.a;
      const v = (-dx * s + dy * c) / p.b;
      if (p.bands) u *= u < 0 ? 1 - 0.1 * v * v : 1; // the tail end comes to a blunt point
      const d = Math.hypot(u, v);
      const soft = px / Math.min(p.a, p.b);
      const cover = clamp((1 + soft * 0.6 - d) / (soft * 1.2), 0, 1);
      if (cover <= 0) continue;
      const z = Math.sqrt(Math.max(0, 1 - Math.min(1, d * d)));
      let nx = (u * c) / p.a - (v * s) / p.b;
      let ny = (u * s) / p.a + (v * c) / p.b;
      const k = Math.min(p.a, p.b);
      nx *= k;
      ny *= k;
      let shade = 0.55 + 0.45 * smoothstep(0, 0.5, z);
      let color = p.color(u, v);
      if (p.bands) {
        const seg = (u + 1.02 + 0.09 * v * v) * p.bands * 0.5;
        const at = seg - Math.floor(seg);
        nx += (at - 0.5) * 0.4 * c;
        shade *= 0.6 + 0.4 * smoothstep(0, 0.16, at);
        color = mix(color, [0.16, 0.085, 0.035], smoothstep(0.84, 0.97, at) * 0.3);
      }
      nx += 0.35 * (noise(u * 9 + 3, v * 7) - 0.5);
      const rgb = lit({ color, n: [nx * face, ny, z + 0.08], gloss: p.gloss * (0.6 + 0.6 * noise(u * 8, v * 8 + 3)), shade, bounce: 1, backlight: 6.5 });
      const prev: [number, number, number, number] = out ?? [rgb[0], rgb[1], rgb[2], 0];
      out = [lerp(prev[0], rgb[0], cover), lerp(prev[1], rgb[1], cover), lerp(prev[2], rgb[2], cover), Math.max(prev[3], cover)];
    }
    return out;
  });
}

type Pt = readonly [number, number];
/** Hip, knee, foot at mid step (body lengths); [front, middle, hind]. */
const LEGS: readonly { hip: Pt; knee: Pt; foot: Pt }[] = [
  { hip: [0.17, -0.25], knee: [0.285, -0.375], foot: [0.36, 0] },
  { hip: [0.095, -0.235], knee: [0.045, -0.43], foot: [0.055, 0] },
  { hip: [0.035, -0.225], knee: [-0.135, -0.435], foot: [-0.33, 0] },
];
const SWING = 0.105;
/** One leg at `phase` (turns): half the time the foot stands and slides back under the body, half it swings forward. */
export function footAt(phase: number): { dx: number; lift: number } {
  const p = phase - Math.floor(phase);
  if (p < 0.5) return { dx: SWING * (1 - 4 * p), lift: 0 };
  const q = (p - 0.5) * 2;
  return { dx: SWING * (-1 + 2 * smoothstep(0, 1, q)), lift: Math.sin(q * Math.PI) * 0.075 };
}
function stroke(ctx: CanvasRenderingContext2D, pts: readonly Pt[], width: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}
/** Three legs of one side. ctx in body lengths, facing right; `face` tells where the light is; `line` = one device pixel, the least a lit edge may be. */
function legs(ctx: CanvasRenderingContext2D, phase: number, near: boolean, face: 1 | -1, line: number, dangle = 0): void {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  LEGS.forEach((leg, i) => {
    // Tripod gait: front and hind of one side move with the middle one of the other.
    const f = footAt(phase + (i === 1 ? 0.5 : 0) + (near ? 0 : 0.5));
    const side = near ? 0.036 : -0.03;
    const back = near ? 0 : 0.045;
    const knee: Pt = [leg.knee[0] + f.dx * 0.42 + back - dangle * 0.06, leg.knee[1] + (near ? 0.012 : -0.02) - f.lift * 0.5 + dangle * 0.2];
    const foot: Pt = [leg.foot[0] + f.dx + back - dangle * (0.12 + leg.foot[0] * 0.5), leg.foot[1] + side - f.lift - dangle * 0.02];
    const hip: Pt = [leg.hip[0] + back * 0.4, leg.hip[1]];
    const ankle: Pt = [lerp(knee[0], foot[0], 0.72) - 0.012, lerp(knee[1], foot[1], 0.8)];
    const dark = near ? "rgb(40,19,12)" : "rgb(22,13,9)";
    stroke(ctx, [hip, knee], 0.044, dark);
    stroke(ctx, [knee, ankle], 0.034, dark);
    stroke(ctx, [ankle, foot, [foot[0] + 0.045, foot[1] + 0.004]], 0.021, dark);
    if (!near) return;
    const o = 0.011 * face;
    stroke(ctx, [[lerp(hip[0], knee[0], 0.25) + o, lerp(hip[1], knee[1], 0.25) - 0.01], [knee[0] + o, knee[1] - 0.01]], Math.max(0.017, line), "rgba(255,206,136,0.95)");
    stroke(ctx, [[knee[0] + o, knee[1]], [ankle[0] + o, ankle[1]]], Math.max(0.015, line * 0.9), "rgba(250,192,122,0.85)");
    stroke(ctx, [[ankle[0] + o * 0.6, ankle[1]], [foot[0] + o * 0.6, foot[1]]], 0.009, "rgba(236,178,116,0.6)");
  });
}
function jaws(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = "rgb(58,24,13)";
  ctx.beginPath();
  ctx.moveTo(0.372, -0.262);
  ctx.quadraticCurveTo(0.448, -0.262, 0.45, -0.196);
  ctx.lineTo(0.428, -0.214);
  ctx.lineTo(0.415, -0.196);
  ctx.lineTo(0.398, -0.214);
  ctx.quadraticCurveTo(0.375, -0.215, 0.35, -0.222);
  ctx.fill();
  ctx.fillStyle = "rgb(8,6,5)";
  ctx.beginPath();
  ctx.ellipse(0.322, -0.318, 0.024, 0.029, 0.4, 0, 7);
  ctx.fill();
  ctx.fillStyle = "rgba(255,246,214,0.9)";
  ctx.beginPath();
  ctx.arc(0.33, -0.33, 0.0085, 0, 7);
  ctx.fill();
}
/** Wings folded over the back: long, smoky, veined. */
function foldedWings(ctx: CanvasRenderingContext2D): void {
  for (const [tip, fat, alpha] of [[-0.93, 0.105, 0.34], [-0.86, 0.13, 0.4]] as const) {
    ctx.beginPath();
    ctx.moveTo(0.12, -0.41);
    ctx.bezierCurveTo(-0.2, -0.47 - fat * 0.3, tip + 0.2, -0.43 - fat * 0.4, tip, -0.31);
    ctx.bezierCurveTo(tip + 0.12, -0.24, -0.25, -0.3 + fat * 0.3, 0.12, -0.41);
    ctx.fillStyle = `rgba(214,196,150,${alpha})`;
    ctx.fill();
    ctx.strokeStyle = "rgba(92,66,40,0.75)";
    ctx.lineWidth = 0.012;
    ctx.stroke();
  }
  for (const [y0, x1, y1] of [[-0.42, -0.8, -0.36], [-0.41, -0.62, -0.3], [-0.4, -0.4, -0.29]]) {
    ctx.beginPath();
    ctx.moveTo(0.1, y0);
    ctx.quadraticCurveTo(-0.25, y0 - 0.025, x1, y1);
    ctx.strokeStyle = "rgba(84,58,34,0.7)";
    ctx.lineWidth = 0.01;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0.04, -0.428);
  ctx.quadraticCurveTo(-0.3, -0.468, -0.74, -0.385);
  ctx.strokeStyle = "rgba(255,246,214,0.55)";
  ctx.lineWidth = 0.014;
  ctx.stroke();
}
function beatingWings(ctx: CanvasRenderingContext2D, beat: number): void {
  const g = ctx.createRadialGradient(0.1, -0.4, 0.03, 0.1, -0.4, 0.62);
  g.addColorStop(0, "rgba(230,214,170,0.5)");
  g.addColorStop(0.7, "rgba(220,206,166,0.2)");
  g.addColorStop(1, "rgba(220,206,166,0)");
  ctx.fillStyle = g;
  for (const [a0, a1] of beat ? [[-2.55, -1.75], [-1.5, -0.95]] : [[-2.9, -2.1], [-1.85, -1.2]]) {
    ctx.beginPath();
    ctx.moveTo(0.1, -0.4);
    ctx.arc(0.1, -0.4, 0.6, a0, a1);
    ctx.fill();
  }
}
function down(ctx: CanvasRenderingContext2D): void {
  const rng = createRng(12);
  ctx.lineCap = "round";
  for (let i = 0; i < 34; i++) {
    const a = -Math.PI * (0.08 + rng() * 0.95);
    const [x, y] = i % 3 ? [-0.3 + Math.cos(a) * 0.2, -0.275 + Math.sin(a) * 0.14] : [0.1 + Math.cos(a) * 0.14, -0.3 + Math.sin(a) * 0.07];
    stroke(ctx, [[x, y], [x + Math.cos(a) * 0.02 - 0.024, y + Math.sin(a) * 0.028]], 0.0075, "rgba(226,196,136,0.3)");
  }
}

export function createAnts(L: number, dpr: number, winged: boolean): AntSprites {
  const bodies = [body(L, dpr, 1, winged), body(L, dpr, -1, winged)];
  const [w, h] = [bodies[0].width, bodies[0].height];
  const sheet = document.createElement("canvas");
  sheet.width = w * STEPS;
  sheet.height = h * (winged ? 6 : 4);
  const ctx = sheet.getContext("2d");
  const k = L * dpr;
  for (let row = 0; ctx && row < sheet.height / h; row++)
    for (let i = 0; i < (row > 3 ? 2 : STEPS); i++) {
      const face = row % 2 ? -1 : 1;
      const units = () => ctx.setTransform(face * k, 0, 0, k, i * w + (face > 0 ? BOX.left : BOX.right) * k, row * h + BOX.up * k);
      ctx.save();
      ctx.beginPath();
      ctx.rect(i * w, row * h, w, h);
      ctx.clip();
      units();
      if (row > 3) beatingWings(ctx, i);
      const phase = row > 3 ? 0.1 : i / STEPS;
      legs(ctx, phase, false, face, 1 / k, row > 3 ? 1 : 0);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bodies[row % 2], i * w, row * h);
      units();
      jaws(ctx);
      down(ctx);
      legs(ctx, phase, true, face, 1 / k, row > 3 ? 1 : 0);
      if (winged && row < 4) foldedWings(ctx);
      // On the move the antennae sweep with the steps.
      if (row < 2) antennae(ctx, Math.sin((i / STEPS) * Math.PI * 2) * 0.35, Math.cos((i / STEPS) * Math.PI * 2) * 0.35, 0.3);
      ctx.restore();
    }
  return { body: L, dpr, sheet, w, h };
}
/** Elbowed; `far` and `near` = how far each has swung. ctx in body lengths. */
function antennae(ctx: CanvasRenderingContext2D, far: number, near: number, reach: number): void {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [o, w, color] of [[0, far, "rgb(74,44,26)"], [1, near, "rgb(214,158,100)"]] as const) {
    const elbow: Pt = [0.455 + o * 0.025, -0.455 + o * 0.03 + w * 0.03];
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.026;
    ctx.beginPath();
    ctx.moveTo(0.372, -0.335);
    ctx.lineTo(elbow[0], elbow[1]);
    ctx.quadraticCurveTo(elbow[0] + 0.07, elbow[1] - 0.012, 0.63 + o * 0.03 + w * 0.02, -0.37 + o * 0.05 + w * 0.12 + reach * 0.05);
    ctx.stroke();
  }
}

export interface AntLook {
  x: number;
  y: number;
  angle: number;
  /** -1..1. */
  face: number;
  phase: number;
  feel: number;
  scale: number;
  alpha: number;
  /** Seconds, for the antennae. */
  time: number;
  /** 0 or 1 while in the air. */
  beat?: number;
}
/** ctx in css px times dpr. Draws one ant with its feet at (x, y). */
export function drawAnt(ctx: CanvasRenderingContext2D, art: AntSprites, a: AntLook): void {
  if (a.alpha <= 0.01) return;
  const { dpr, body: L, w, h } = art;
  const side = a.face >= 0 ? 0 : 1;
  const squash = Math.max(0.24, Math.abs(a.face));
  const [c, s] = [Math.cos(a.angle) * a.scale, Math.sin(a.angle) * a.scale];
  // Only one that stops to search gets live antennae.
  const live = a.beat !== undefined || a.feel > 0.5;
  const row = (a.beat !== undefined ? 4 : live ? 2 : 0) + side;
  const col = a.beat ?? Math.floor((a.phase - Math.floor(a.phase)) * STEPS) % STEPS;
  ctx.globalAlpha = a.alpha;
  ctx.setTransform(c * squash, s * squash, -s, c, a.x * dpr, a.y * dpr);
  ctx.drawImage(art.sheet, col * w, row * h, w, h, -(side ? BOX.right : BOX.left) * L * dpr, -BOX.up * L * dpr, w, h);
  if (live) {
    const k = L * dpr;
    const f = side ? -1 : 1;
    ctx.setTransform(c * squash * f * k, s * squash * f * k, -s * k, c * k, a.x * dpr, a.y * dpr);
    antennae(ctx, Math.sin(a.time * 9) * a.feel, Math.sin(a.time * 11.3 + 2.4) * a.feel, a.feel);
  }
  ctx.globalAlpha = 1;
}
