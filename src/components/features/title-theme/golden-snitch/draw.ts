/**
 * Draws one frame of the Snitch: trail, motion streak, aura, wings (beating
 * so fast they read as a blurred fan), the gold sphere with its engraving and
 * a highlight that slides as it moves under the light, and the catch reward
 * (flash, wings folding, the sphere opening).
 *
 * Only the area drawn last frame is cleared, so a frame costs about what the
 * Snitch itself covers, not the whole hero.
 */

import {
  normalize,
  projectEngraving,
  rotation,
  wingFrame,
  type Engraving,
  type ProjectedEngraving,
  type Vec3,
} from "./body3d";
import type { Flight } from "./flight";
import { BODY_PX, WING_AXIS, WING_H, WING_W, type SnitchSprites } from "./sprites";

const TAU = Math.PI * 2;
const RIBBON = 28;
const MAX_MOTES = 140;

export interface Occluder {
  img: HTMLImageElement;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Visual {
  yaw: number;
  pitch: number;
  roll: number;
  spin: number;
  wingAmp: number;
  wingMid: number;
  wingSweep: number;
  /** Ribbon of recent positions: x, y, time(s). */
  ribbon: Float32Array;
  ribbonHead: number;
  ribbonCount: number;
  motes: Float32Array;
  moteCount: number;
  /** Last frame's drawn area (CSS px): minX, minY, maxX, maxY. */
  dirty: [number, number, number, number] | null;
  /** Spark directions of the current catch flash. */
  sparks: Float32Array;
}

export interface DrawOptions {
  dpr: number;
  width: number;
  height: number;
  /** Body radius at depth 1, CSS px. */
  radius: number;
  /** Key light, canvas space (x, y) plus height toward the viewer. */
  light: Vec3;
  /** Wing blur samples per wing (fewer = cheaper). */
  wingSamples: number;
  /** Trail motes and ribbon on/off (governor level 2 drops them). */
  trail: boolean;
  trailRate: number;
  glow: number;
  words: boolean;
  occluder: Occluder | null;
}

export function createVisual(): Visual {
  return {
    yaw: 0,
    pitch: 0,
    roll: 0,
    spin: 0,
    wingAmp: 0.9,
    wingMid: 0.25,
    wingSweep: 0.15,
    ribbon: new Float32Array(RIBBON * 3),
    ribbonHead: 0,
    ribbonCount: 0,
    motes: new Float32Array(MAX_MOTES * 7),
    moteCount: 0,
    dirty: null,
    sparks: new Float32Array(20),
  };
}

const ease = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt));
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
function backOut(t: number): number {
  const c = 1.7;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

/** Reward beats, from the moment of the catch (ms). */
export function catchBeats(since: number) {
  return {
    flash: since < 750 ? 1 - since / 750 : 0,
    fold: since < 380 ? backOut(clamp01(since / 380)) : since < 3700 ? 1 : 1 - smooth(3700, 3950, since),
    lid: since < 1150 ? 0 : since < 3150 ? smooth(1150, 1550, since) : 1 - smooth(3150, 3480, since),
    score: since > 250 && since < 1800 ? Math.sin(((since - 250) / 1550) * Math.PI) : 0,
    scoreRise: clamp01((since - 250) / 1550),
    words: since > 1450 && since < 3150 ? smooth(1450, 1800, since) * (1 - smooth(2850, 3150, since)) : 0,
  };
}

/** Orientation, wing motion, ribbon and motes: everything that follows the flight. */
export function updateVisual(v: Visual, f: Flight, dt: number, nowS: number, o: DrawOptions, rng: () => number): void {
  const speed = Math.hypot(f.vx, f.vy);
  const fast = clamp01((speed - 200) / 1400);
  const caught = f.mode === "caught";
  // Faces where it flies; banks into turns; noses down when it dives.
  const heading = Math.max(-1, Math.min(1, f.vx / 900)) * 0.85;
  const look = caught ? 0 : 0.3 * Math.sin(nowS * 0.8 + 1);
  v.yaw = ease(v.yaw, heading + look * (1 - fast), 7, dt);
  v.roll = ease(v.roll, caught ? 0 : Math.max(-0.75, Math.min(0.75, f.vx * 0.00022 + f.ax * 0.000035)), 9, dt);
  v.pitch = ease(v.pitch, Math.max(-0.5, Math.min(0.5, f.vy * 0.0003)), 6, dt);
  v.spin += dt * (caught ? 0 : 0.55 + fast * 2.2);
  v.wingAmp = ease(v.wingAmp, 0.95 - 0.55 * fast, 12, dt);
  v.wingMid = ease(v.wingMid, 0.28 - 0.2 * fast, 12, dt);
  v.wingSweep = ease(v.wingSweep, 0.12 + 0.75 * fast, 12, dt);

  // Ribbon.
  if (f.mode !== "away") {
    const i = v.ribbonHead * 3;
    v.ribbon[i] = f.x;
    v.ribbon[i + 1] = f.y;
    v.ribbon[i + 2] = nowS;
    v.ribbonHead = (v.ribbonHead + 1) % RIBBON;
    v.ribbonCount = Math.min(RIBBON, v.ribbonCount + 1);
  }

  // Motes: x, y, vx, vy, age, life, size.
  const m = v.motes;
  let n = v.moteCount;
  for (let i = 0; i < n; ) {
    const j = i * 7;
    m[j + 4] += dt;
    if (m[j + 4] >= m[j + 5]) {
      n--;
      m.copyWithin(j, n * 7, n * 7 + 7);
      continue;
    }
    m[j + 2] *= 1 - dt * 1.6;
    m[j + 3] = m[j + 3] * (1 - dt * 1.6) + 14 * dt;
    m[j] += m[j + 2] * dt;
    m[j + 1] += m[j + 3] * dt;
    i++;
  }
  if (o.trail && f.mode !== "away" && !caught) {
    const want = (speed * dt) / 7 + dt * 5;
    let emit = Math.floor(want * o.trailRate + rng());
    const r = o.radius * f.depth;
    while (emit-- > 0 && n < MAX_MOTES) {
      const j = n * 7;
      m[j] = f.x + (rng() - 0.5) * r;
      m[j + 1] = f.y + (rng() - 0.5) * r;
      m[j + 2] = -f.vx * 0.05 + (rng() - 0.5) * 40;
      m[j + 3] = -f.vy * 0.05 + (rng() - 0.5) * 40;
      m[j + 4] = 0;
      m[j + 5] = 0.45 + rng() * 0.8;
      m[j + 6] = 0.6 + rng() * 1.1;
      n++;
    }
  }
  v.moteCount = n;
}

export function seedSparks(v: Visual, rng: () => number): void {
  for (let i = 0; i < v.sparks.length; i++) v.sparks[i] = rng();
}

class Bounds {
  minX = Infinity;
  minY = Infinity;
  maxX = -Infinity;
  maxY = -Infinity;
  add(x: number, y: number, pad: number) {
    if (x - pad < this.minX) this.minX = x - pad;
    if (y - pad < this.minY) this.minY = y - pad;
    if (x + pad > this.maxX) this.maxX = x + pad;
    if (y + pad > this.maxY) this.maxY = y + pad;
  }
}

/** Clears last frame's area. Returns false when there was nothing to clear. */
export function clearDirty(ctx: CanvasRenderingContext2D, v: Visual, dpr: number): void {
  const d = v.dirty;
  if (!d) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const x = Math.floor(d[0] * dpr) - 2;
  const y = Math.floor(d[1] * dpr) - 2;
  ctx.clearRect(x, y, Math.ceil((d[2] - d[0]) * dpr) + 4, Math.ceil((d[3] - d[1]) * dpr) + 4);
  v.dirty = null;
}

function drawTrail(ctx: CanvasRenderingContext2D, v: Visual, nowS: number, gold: string, b: Bounds): void {
  // Ribbon: the path of the last ~0.4 s, fading by age.
  const count = v.ribbonCount;
  if (count > 2) {
    ctx.lineCap = "round";
    ctx.lineWidth = 1.4;
    for (let bucket = 0; bucket < 3; bucket++) {
      ctx.beginPath();
      let drawn = false;
      for (let k = 1; k < count; k++) {
        const a = ((v.ribbonHead - k + RIBBON) % RIBBON) * 3;
        const p = ((v.ribbonHead - k - 1 + RIBBON * 2) % RIBBON) * 3;
        const age = nowS - v.ribbon[a + 2];
        if (age > 0.3) break;
        if (Math.min(2, Math.floor((age / 0.3) * 3)) !== bucket) continue;
        if (Math.hypot(v.ribbon[a] - v.ribbon[p], v.ribbon[a + 1] - v.ribbon[p + 1]) > 400) continue;
        ctx.moveTo(v.ribbon[a], v.ribbon[a + 1]);
        ctx.lineTo(v.ribbon[p], v.ribbon[p + 1]);
        b.add(v.ribbon[p], v.ribbon[p + 1], 3);
        drawn = true;
      }
      if (!drawn) continue;
      ctx.strokeStyle = `rgb(${gold} / ${[0.22, 0.1, 0.035][bucket]})`;
      ctx.stroke();
    }
  }
  // Motes.
  const m = v.motes;
  ctx.fillStyle = `rgb(${gold})`;
  for (let i = 0; i < v.moteCount; i++) {
    const j = i * 7;
    const life = 1 - m[j + 4] / m[j + 5];
    ctx.globalAlpha = life * life * 0.85;
    const s = m[j + 6];
    ctx.fillRect(m[j] - s / 2, m[j + 1] - s / 2, s, s);
    b.add(m[j], m[j + 1], s + 1);
  }
  ctx.globalAlpha = 1;
}

/** Puts the dpr-scaled transform that maps sprite space onto one wing. */
function wingTransform(
  ctx: CanvasRenderingContext2D,
  dpr: number,
  cx: number,
  cy: number,
  r: number,
  w: ReturnType<typeof wingFrame>,
  fold: number
): void {
  // Folded, the wing also draws in (the film's wings tuck into the sphere).
  const L = r * 3.2 * (1 - 0.5 * fold);
  const C = r * 1.05 * (1 - 0.45 * fold);
  const sx = w.span[0];
  const sy = -w.span[1];
  const kx = w.chord[0];
  const ky = -w.chord[1];
  const rootX = cx + w.root[0] * r;
  const rootY = cy - w.root[1] * r;
  const ch = C / (WING_H - WING_AXIS);
  ctx.setTransform(
    dpr * (sx * L) / WING_W,
    dpr * (sy * L) / WING_W,
    dpr * kx * ch,
    dpr * ky * ch,
    dpr * (rootX - kx * ch * WING_AXIS),
    dpr * (rootY - ky * ch * WING_AXIS)
  );
}

function drawWings(
  ctx: CanvasRenderingContext2D,
  v: Visual,
  f: Flight,
  s: SnitchSprites,
  o: DrawOptions,
  m: ReturnType<typeof rotation>,
  r: number,
  fold: number,
  front: boolean,
  b: Bounds
): void {
  const still = fold > 0.6;
  const K = still ? 0 : o.wingSamples;
  const base = ctx.globalAlpha;
  const amp = v.wingAmp * (1 - fold);
  for (const side of [1, -1] as const) {
    const rest = wingFrame(m, side, v.wingMid, v.wingSweep, fold);
    if (rest.root[2] >= 0.02 !== front) continue;
    const shade = base * (rest.root[2] < 0 ? 0.6 : 1);
    // The beat blur: blurred samples spread over one stroke. A sinusoid dwells
    // at its ends, so the blur is densest at the top and bottom of the stroke,
    // as in a photo of a hummingbird. A fresh phase each frame makes it shimmer.
    const jitter = Math.random();
    const per = Math.min(0.34, 1.5 / Math.max(1, K));
    for (let k = 0; k < K; k++) {
      const beat = v.wingMid + amp * Math.sin(((k + jitter) / K) * TAU);
      ctx.globalAlpha = per * shade;
      wingTransform(ctx, o.dpr, f.x, f.y, r, wingFrame(m, side, beat, v.wingSweep, fold), fold);
      ctx.drawImage(s.wingSoft, -8, -8);
    }
    // One crisp wing where the stroke turns (or the folded wing, held still).
    const turn = still ? v.wingMid : v.wingMid + amp * (Math.random() < 0.5 ? 1 : -1);
    ctx.globalAlpha = (still ? 0.95 : 0.4) * shade;
    wingTransform(ctx, o.dpr, f.x, f.y, r, wingFrame(m, side, turn, v.wingSweep, fold), fold);
    ctx.drawImage(s.wing, 0, 0);
    b.add(f.x, f.y, r * 4.5);
  }
  ctx.globalAlpha = base;
}

function drawEngraving(
  ctx: CanvasRenderingContext2D,
  eng: Engraving,
  proj: ProjectedEngraving,
  cx: number,
  cy: number,
  r: number
): void {
  const width = Math.max(0.55, r * 0.055);
  ctx.lineCap = "round";
  const pass = (pick: (i: number) => boolean, style: string, w: number) => {
    ctx.beginPath();
    for (const [start, end] of eng.lines) {
      for (let i = start; i < end - 1; i++) {
        if (!pick(i) || !pick(i + 1)) continue;
        ctx.moveTo(cx + proj.xy[i * 2] * r, cy + proj.xy[i * 2 + 1] * r);
        ctx.lineTo(cx + proj.xy[i * 2 + 2] * r, cy + proj.xy[i * 2 + 3] * r);
      }
    }
    ctx.strokeStyle = style;
    ctx.lineWidth = w;
    ctx.stroke();
  };
  // Grooves: darker where the face points at the viewer, fading at the limb.
  pass((i) => proj.z[i] > 0.32, "rgb(62 34 4 / 0.62)", width);
  pass((i) => proj.z[i] > 0.06 && proj.z[i] <= 0.4, "rgb(62 34 4 / 0.3)", width);
  // Lit groove edges: the lines flash as they turn into the light.
  ctx.globalCompositeOperation = "lighter";
  pass((i) => proj.z[i] > 0.1 && proj.glint[i] > 0.45, "rgb(255 246 200 / 0.95)", width * 0.8);
  pass((i) => proj.z[i] > 0.1 && proj.glint[i] > 0.12 && proj.glint[i] <= 0.5, "rgb(255 232 160 / 0.45)", width * 0.8);
  ctx.globalCompositeOperation = "source-over";
}

/** The gold sphere (closed, or opened by `lid` 0..1). */
function drawBody(
  ctx: CanvasRenderingContext2D,
  s: SnitchSprites,
  o: DrawOptions,
  cx: number,
  cy: number,
  r: number,
  lightAngle: number,
  roll: number,
  lid: number
): void {
  const size = (2 * r * (BODY_PX + 4)) / BODY_PX;
  const sprite = (img: HTMLCanvasElement, angle: number) => {
    ctx.rotate(angle);
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.rotate(-angle);
  };
  ctx.setTransform(o.dpr, 0, 0, o.dpr, o.dpr * cx, o.dpr * cy);
  if (lid <= 0.001) {
    sprite(s.body, lightAngle);
    return;
  }
  ctx.rotate(roll);
  const half = (top: boolean) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-r - 2, top ? -r - 2 : 0, 2 * r + 4, r + 2);
    ctx.clip();
    sprite(s.body, lightAngle - roll);
    ctx.restore();
  };
  // A clamshell seen from a little above: the cup stays, the lid lifts and
  // tips back on a hinge behind the seam, and the opening shows as an ellipse.
  const open = r * 0.34 * lid;
  half(false);
  ctx.save();
  ctx.scale(1, Math.max(0.02, open / r));
  ctx.drawImage(s.interior, -size / 2 * 0.97, -size / 2 * 0.97, size * 0.97, size * 0.97);
  ctx.restore();
  // The Resurrection Stone in the cup: a small dark stone with a cut face.
  if (lid > 0.35) {
    const a = clamp01((lid - 0.35) / 0.4);
    ctx.globalAlpha = a;
    ctx.fillStyle = "rgb(30 28 32)";
    ctx.beginPath();
    ctx.ellipse(0, -open * 0.15, r * 0.3, r * 0.2, -0.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgb(255 236 180 / 0.7)";
    ctx.lineWidth = Math.max(0.6, r * 0.05);
    ctx.beginPath();
    // The sign of the Hallows, cut into it: triangle, circle, line.
    const t = r * 0.13;
    ctx.moveTo(0, -open * 0.15 - t);
    ctx.lineTo(t * 0.95, -open * 0.15 + t * 0.6);
    ctx.lineTo(-t * 0.95, -open * 0.15 + t * 0.6);
    ctx.closePath();
    ctx.moveTo(t * 0.48, -open * 0.15 + t * 0.12);
    ctx.arc(0, -open * 0.15 + t * 0.12, t * 0.48, 0, TAU);
    ctx.moveTo(0, -open * 0.15 - t);
    ctx.lineTo(0, -open * 0.15 + t * 0.6);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // The lid: up and back; its rim's dark underside shows below its dome.
  ctx.save();
  ctx.translate(0, -r * 0.5 * lid);
  ctx.scale(1, 1 - 0.3 * lid);
  ctx.fillStyle = "rgb(70 40 6)";
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.97, Math.max(0.5, open * 0.8), 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(0, -r * 0.5 * lid);
  ctx.scale(1, 1 - 0.3 * lid);
  half(true);
  ctx.restore();
  // Light pouring out between them.
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.7 * lid;
  const g = r * 4.2 * lid;
  ctx.drawImage(s.glow, -g / 2, -g * 0.62, g, g);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

function text(
  ctx: CanvasRenderingContext2D,
  o: DrawOptions,
  str: string,
  x: number,
  y: number,
  alpha: number,
  font: string,
  color: string,
  b: Bounds
): void {
  if (alpha <= 0.01) return;
  ctx.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const half = ctx.measureText(str).width / 2 + 6;
  const tx = Math.min(o.width - half, Math.max(half, x));
  ctx.globalAlpha = alpha;
  ctx.shadowColor = "rgb(0 0 0 / 0.85)";
  ctx.shadowBlur = 6;
  ctx.fillStyle = color;
  ctx.fillText(str, tx, y);
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  b.add(tx - half, y, 12);
  b.add(tx + half, y, 12);
}

/** Draws the frame into a cleared area and records what it covered. */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  v: Visual,
  f: Flight,
  s: SnitchSprites,
  eng: Engraving,
  proj: ProjectedEngraving,
  o: DrawOptions,
  now: number
): void {
  if (f.mode === "away" && v.moteCount === 0) return;
  const b = new Bounds();
  const nowS = now / 1000;
  const dpr = o.dpr;
  const caught = f.mode === "caught";
  const beats = caught ? catchBeats(now - f.caughtAt) : null;
  const r = o.radius * f.depth;
  const speed = Math.hypot(f.vx, f.vy);
  const behind = f.behind || f.depth < 0.9;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = "lighter";
  if (o.trail) drawTrail(ctx, v, nowS, s.gold, b);
  if (f.mode === "away") {
    ctx.globalCompositeOperation = "source-over";
    v.dirty = [b.minX, b.minY, b.maxX, b.maxY];
    return;
  }

  // Motion streak: a tapered smear back along the velocity.
  if (speed > 500 && !caught) {
    const len = Math.min(150, speed * 0.045);
    const ux = f.vx / speed;
    const uy = f.vy / speed;
    const ex = f.x - ux * len;
    const ey = f.y - uy * len;
    const a = clamp01((speed - 500) / 1500);
    // The aura stretched back along the path: a soft smear with no edges.
    ctx.setTransform(dpr * ux, dpr * uy, -dpr * uy, dpr * ux, dpr * (f.x + ex) / 2, dpr * (f.y + ey) / 2);
    ctx.globalAlpha = 0.55 * a;
    ctx.drawImage(s.glow, -(len + r * 2) / 2, -r * 0.9, len + r * 2, r * 1.8);
    ctx.globalAlpha = 0.5 * a;
    ctx.drawImage(s.glow, -(len + r) / 2, -r * 0.3, len + r, r * 0.6);
    ctx.globalAlpha = 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    b.add(ex, ey, r);
  }

  // Aura.
  const aura = r * 5.2;
  ctx.globalAlpha = o.glow * (behind ? 0.6 : 1) * (beats ? 1 + beats.flash * 2 : 1);
  ctx.drawImage(s.glow, f.x - aura / 2, f.y - aura / 2, aura, aura);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  b.add(f.x, f.y, aura / 2);

  const m = rotation({ yaw: v.yaw, pitch: v.pitch, roll: v.roll });
  const fold = beats?.fold ?? 0;
  if (behind) ctx.globalAlpha = 0.88;
  drawWings(ctx, v, f, s, o, m, r, fold, false, b);

  // Light: from the key light toward the Snitch (world y is up).
  const L = normalize([o.light[0] - f.x, -(o.light[1] - f.y), o.light[2]]);
  const lightAngle = Math.atan2(-L[1], L[0]) + Math.PI / 2;

  // Ghost bodies when it streaks.
  if (speed > 700 && !caught) {
    for (let k = 3; k >= 1; k--) {
      ctx.globalAlpha = 0.09 * (4 - k);
      const gx = f.x - f.vx * 0.006 * k;
      const gy = f.y - f.vy * 0.006 * k;
      drawBody(ctx, s, o, gx, gy, r, lightAngle, 0, 0);
      b.add(gx, gy, r);
    }
    ctx.globalAlpha = 1;
  }

  const lid = beats?.lid ?? 0;
  if (behind) ctx.globalAlpha = 0.88;
  drawBody(ctx, s, o, f.x, f.y, r, lightAngle, v.roll, lid);
  b.add(f.x, f.y, r + 2);

  if (lid < 0.05) {
    const half = normalize([L[0], L[1], L[2] + 1]);
    const em = rotation({ yaw: v.yaw + v.spin, pitch: v.pitch, roll: v.roll });
    projectEngraving(eng, em, half, proj);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawEngraving(ctx, eng, proj, f.x, f.y, r);
    // Specular hot spot where the sphere's normal bisects light and eye.
    const hx = f.x + half[0] * r * 0.92;
    const hy = f.y - half[1] * r * 0.92;
    const hs = r * 0.95;
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(s.spec, hx - hs / 2, hy - hs / 2, hs, hs);
    ctx.globalAlpha = 0.5;
    const ts = hs * 0.4;
    ctx.drawImage(s.spec, hx - ts / 2, hy - ts / 2, ts, ts);
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.globalAlpha = behind ? 0.88 : 1;
  drawWings(ctx, v, f, s, o, m, r, fold, true, b);
  ctx.globalAlpha = 1;

  // Behind the title: the letters are drawn again over the Snitch.
  if (behind && o.occluder) {
    const oc = o.occluder;
    const pad = r * 4.2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(f.x - pad, f.y - pad, pad * 2, pad * 2);
    ctx.clip();
    ctx.drawImage(oc.img, oc.x, oc.y, oc.w, oc.h);
    ctx.restore();
  }

  if (beats) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (beats.flash > 0) {
      const t = 1 - beats.flash;
      ctx.globalCompositeOperation = "lighter";
      const g = r * (3 + 16 * Math.sqrt(t));
      ctx.globalAlpha = beats.flash;
      ctx.drawImage(s.glow, f.x - g / 2, f.y - g / 2, g, g);
      ctx.strokeStyle = `rgb(${s.goldHot} / ${0.7 * beats.flash})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(f.x, f.y, r * (1.4 + 13 * t), 0, TAU);
      ctx.stroke();
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < v.sparks.length; i++) {
        const a = (i / v.sparks.length) * TAU + v.sparks[i] * 0.4;
        const r0 = r * (1.6 + 10 * t * (0.6 + v.sparks[i] * 0.6));
        const r1 = r0 + r * 2.2 * beats.flash;
        ctx.moveTo(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0);
        ctx.lineTo(f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      b.add(f.x, f.y, Math.max(g / 2, r * 17));
    }
    if (o.words) {
      text(ctx, o, "+150", f.x + r * 1.6, f.y - r * 1.6 - 26 * beats.scoreRise, beats.score,
        "600 12px Georgia, 'Times New Roman', serif", `rgb(${s.goldHot})`, b);
      text(ctx, o, "I open at the close", f.x, f.y - r * 3.4, beats.words,
        "italic 12px Georgia, 'Times New Roman', serif", `rgb(${s.goldHot})`, b);
    }
  }
  v.dirty = [b.minX, b.minY, b.maxX, b.maxY];
}

