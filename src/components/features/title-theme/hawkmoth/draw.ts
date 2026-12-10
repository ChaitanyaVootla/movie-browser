/**
 * Drawing the moth from above (our own drawing, from the animal: a
 * death's-head hawkmoth has long narrow bark-brown forewings powdered with
 * ochre and grey, ochre hindwings with two dark bands, a furred thorax with a
 * pale mark that happens to look like a skull, and a banded abdomen with a
 * slate stripe down it).
 *
 * Units: the body's length is 1, the origin is the middle of the body, the
 * head points up (-y). Wings, body and their shadows are painted once into
 * sprites (`paintMoth`); a frame only places them (`drawMoth`).
 */

import { createRng } from "../kit/rng";
import { clamp, lerp } from "../kit/geometry";

/** The canvas round the moth, in body lengths, and where the body's middle is in it. */
export const MOTH_BOX = { w: 3.4, h: 3.0, ox: 1.7, oy: 1.42 } as const;
/** The body's middle sits this far above the point its feet hold. */
export const STAND = 0.62;

const FORE = { x: -0.06, y: -0.32, w: 1.4, h: 0.76 } as const;
const HIND = { x: -0.06, y: -0.28, w: 0.92, h: 0.72 } as const;
const BODY = { x: -0.5, y: -0.82, w: 1, h: 1.66 } as const;
const SHOULDER = { x: 0.085, y: -0.2 } as const;
const HIP = { x: 0.07, y: -0.06 } as const;

export interface MothSprites {
  fore: HTMLCanvasElement;
  hind: HTMLCanvasElement;
  body: HTMLCanvasElement;
  foreShadow: HTMLCanvasElement;
  hindShadow: HTMLCanvasElement;
  bodyShadow: HTMLCanvasElement;
}

export interface MothPose {
  /** 0 = wings folded back over the body, 1 = spread. */
  open: number;
  /** -1..1: where the wings are in a beat. */
  beat: number;
  /** 0..1: how blurred the beat is (0 = wings still). */
  blur: number;
  /** 0..1: how far off the wall (the shadow parts from the body). */
  lift: number;
  /** Radians, 0 = head up. */
  heading: number;
}

function forePath(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.moveTo(0, 0.03);
  ctx.bezierCurveTo(0.02, -0.07, 0.5, -0.2, 0.96, -0.15);
  ctx.bezierCurveTo(1.1, -0.13, 1.21, -0.08, 1.25, -0.02);
  ctx.bezierCurveTo(1.14, 0.07, 1.02, 0.2, 0.86, 0.31);
  ctx.bezierCurveTo(0.6, 0.3, 0.22, 0.24, 0.0, 0.11);
  ctx.closePath();
}

function hindPath(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(0.14, -0.16, 0.5, -0.2, 0.76, -0.06);
  ctx.bezierCurveTo(0.82, 0.06, 0.74, 0.24, 0.6, 0.33);
  ctx.bezierCurveTo(0.4, 0.4, 0.14, 0.34, 0.02, 0.16);
  ctx.closePath();
}

function sprite(box: { w: number; h: number }, px: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(box.w * px));
  canvas.height = Math.max(1, Math.ceil(box.h * px));
  return { canvas, ctx: canvas.getContext("2d") };
}

function shadowOf(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.drawImage(src, 0, 0);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, c.width, c.height);
  }
  return c;
}

function paintFore(ctx: CanvasRenderingContext2D, seed: number): void {
  const rng = createRng(seed);
  const r = (a: number, b: number) => a + (b - a) * rng();
  forePath(ctx);
  const g = ctx.createLinearGradient(0, 0, 1.25, 0);
  g.addColorStop(0, "#3a2a1c");
  g.addColorStop(0.45, "#241a13");
  g.addColorStop(1, "#16110d");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Rust near the root and along the hind edge; a slate bloom in the middle.
  for (const [x, y, rad, col] of [
    [0.16, 0.06, 0.2, "rgba(132,84,38,0.55)"],
    [0.74, 0.22, 0.2, "rgba(120,66,30,0.5)"],
    [0.5, -0.03, 0.26, "rgba(104,104,112,0.3)"],
    [1.02, -0.04, 0.16, "rgba(96,92,90,0.3)"],
  ] as const) {
    const b = ctx.createRadialGradient(x, y, 0, x, y, rad);
    b.addColorStop(0, col);
    b.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = b;
    ctx.fillRect(-0.1, -0.4, 1.5, 0.8);
  }
  // The powder: scales in ochre, grey and soot.
  for (let i = 0; i < 620; i++) {
    const x = r(0, 1.25);
    const y = r(-0.2, 0.32);
    const k = rng();
    ctx.fillStyle = k < 0.4 ? `rgba(196,152,84,${r(0.12, 0.5).toFixed(2)})` : k < 0.68 ? `rgba(160,156,146,${r(0.1, 0.4).toFixed(2)})` : `rgba(8,6,4,${r(0.2, 0.6).toFixed(2)})`;
    ctx.fillRect(x, y, r(0.006, 0.02), r(0.004, 0.012));
  }
  // Wavy cross lines: a dark one with a pale one behind it, three times.
  for (const [x0, lean, a] of [
    [0.3, 0.1, 0.5],
    [0.62, 0.16, 0.7],
    [0.92, 0.22, 0.6],
  ] as const) {
    for (const pass of [0, 1]) {
      ctx.beginPath();
      for (let k = 0; k <= 16; k++) {
        const t = k / 16;
        const x = x0 + lean * (t - 0.5) + (k % 2 ? 0.022 : -0.022) + pass * 0.026;
        const y = -0.22 + t * 0.56;
        if (k) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.strokeStyle = pass ? `rgba(206,170,104,${(a * 0.6).toFixed(2)})` : `rgba(6,4,3,${a.toFixed(2)})`;
      ctx.lineWidth = pass ? 0.012 : 0.018;
      ctx.lineJoin = "round";
      ctx.stroke();
    }
  }
  // Veins fanning to the outer edge.
  ctx.strokeStyle = "rgba(8,5,3,0.4)";
  ctx.lineWidth = 0.006;
  for (let k = 0; k < 8; k++) {
    const t = k / 7;
    ctx.beginPath();
    ctx.moveTo(0.04, 0.05);
    ctx.quadraticCurveTo(0.6, lerp(-0.14, 0.24, t), lerp(1.22, 0.86, t), lerp(-0.04, 0.3, t));
    ctx.stroke();
  }
  // The small pale spot every one of them carries.
  const dot = ctx.createRadialGradient(0.55, -0.04, 0, 0.55, -0.04, 0.03);
  dot.addColorStop(0, "rgba(236,222,180,0.95)");
  dot.addColorStop(1, "rgba(236,222,180,0)");
  ctx.fillStyle = dot;
  ctx.fillRect(0.5, -0.09, 0.1, 0.1);
  // The fringe: dark and pale by turns along the outer edge.
  for (let k = 0; k < 12; k++) {
    const t = k / 11;
    ctx.fillStyle = k % 2 ? "rgba(214,186,128,0.6)" : "rgba(6,4,3,0.7)";
    ctx.beginPath();
    ctx.ellipse(lerp(1.22, 0.88, t), lerp(-0.01, 0.29, t), 0.02, 0.012, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  forePath(ctx);
  ctx.strokeStyle = "rgba(4,3,2,0.8)";
  ctx.lineWidth = 0.008;
  ctx.stroke();
}

function paintHind(ctx: CanvasRenderingContext2D): void {
  hindPath(ctx);
  const g = ctx.createRadialGradient(0.05, 0.05, 0.05, 0.2, 0.08, 0.75);
  g.addColorStop(0, "#66431a");
  g.addColorStop(0.4, "#a87a2a");
  g.addColorStop(1, "#946a22");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Two dark bands following the outer edge.
  for (const [rad, w, a] of [
    [0.4, 0.06, 0.85],
    [0.62, 0.11, 0.92],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(-0.02, 0.04, rad * 1.18, rad * 0.86, 0.25, -1.1, 1.9);
    ctx.strokeStyle = `rgba(30,18,10,${a})`;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(40,22,8,0.5)";
  ctx.lineWidth = 0.007;
  for (let k = 0; k < 7; k++) {
    const t = k / 6;
    ctx.beginPath();
    ctx.moveTo(0.02, 0.04);
    ctx.lineTo(lerp(0.74, 0.2, t), lerp(-0.1, 0.36, t));
    ctx.stroke();
  }
  ctx.restore();
  hindPath(ctx);
  ctx.strokeStyle = "rgba(20,10,4,0.85)";
  ctx.lineWidth = 0.012;
  ctx.stroke();
}

function paintBody(ctx: CanvasRenderingContext2D, seed: number): void {
  const rng = createRng(seed);
  const r = (a: number, b: number) => a + (b - a) * rng();
  // Antennae: thick, short, hooked at the tip.
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 0.04, -0.47);
    ctx.quadraticCurveTo(s * 0.11, -0.62, s * 0.2, -0.72);
    ctx.quadraticCurveTo(s * 0.225, -0.745, s * 0.245, -0.725);
    ctx.strokeStyle = "#1a130d";
    ctx.lineWidth = 0.03;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.strokeStyle = "rgba(190,170,130,0.5)";
    ctx.lineWidth = 0.009;
    ctx.stroke();
  }
  // Abdomen: six rings, ochre flanks, dark bands, a slate stripe down the middle.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-0.115, 0.0);
  ctx.bezierCurveTo(-0.15, 0.2, -0.1, 0.5, 0, 0.7);
  ctx.bezierCurveTo(0.1, 0.5, 0.15, 0.2, 0.115, 0.0);
  ctx.closePath();
  ctx.fillStyle = "#98722a";
  ctx.fill();
  ctx.clip();
  for (let k = 0; k < 7; k++) {
    const y = 0.03 + k * 0.095;
    ctx.fillStyle = "#1d130c";
    ctx.beginPath();
    ctx.ellipse(0, y, 0.2, 0.026, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const stripe = ctx.createLinearGradient(-0.05, 0, 0.05, 0);
  stripe.addColorStop(0, "rgba(72,80,96,0)");
  stripe.addColorStop(0.5, "rgba(72,80,96,0.95)");
  stripe.addColorStop(1, "rgba(72,80,96,0)");
  ctx.fillStyle = stripe;
  ctx.fillRect(-0.06, 0, 0.12, 0.72);
  const round = ctx.createLinearGradient(-0.15, 0, 0.15, 0);
  round.addColorStop(0, "rgba(0,0,0,0.6)");
  round.addColorStop(0.35, "rgba(0,0,0,0)");
  round.addColorStop(0.65, "rgba(0,0,0,0.08)");
  round.addColorStop(1, "rgba(0,0,0,0.7)");
  ctx.fillStyle = round;
  ctx.fillRect(-0.2, 0, 0.4, 0.72);
  ctx.restore();

  // Head and eyes.
  ctx.fillStyle = "#18110c";
  ctx.beginPath();
  ctx.ellipse(0, -0.44, 0.085, 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const s of [-1, 1]) {
    ctx.fillStyle = "#07090a";
    ctx.beginPath();
    ctx.ellipse(s * 0.07, -0.44, 0.034, 0.042, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(170,190,200,0.55)";
    ctx.beginPath();
    ctx.ellipse(s * 0.076 - 0.008, -0.455, 0.009, 0.012, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Thorax: a furred shield.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, -0.2, 0.15, 0.225, 0, 0, Math.PI * 2);
  const th = ctx.createRadialGradient(-0.03, -0.26, 0.02, 0, -0.2, 0.24);
  th.addColorStop(0, "#3b2c20");
  th.addColorStop(1, "#120d09");
  ctx.fillStyle = th;
  ctx.fill();
  ctx.clip();
  // The mark: a pale patch of fur, two dark spots in it, a darker hollow under them. A pattern, not a picture.
  const mark = ctx.createRadialGradient(0, -0.235, 0.01, 0, -0.225, 0.1);
  mark.addColorStop(0, "rgba(196,172,124,0.7)");
  mark.addColorStop(0.7, "rgba(170,144,98,0.5)");
  mark.addColorStop(1, "rgba(150,120,70,0)");
  ctx.fillStyle = mark;
  ctx.beginPath();
  ctx.ellipse(0, -0.24, 0.085, 0.078, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(176,150,102,0.42)";
  ctx.beginPath();
  ctx.ellipse(0, -0.165, 0.05, 0.045, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const s of [-1, 1]) {
    ctx.fillStyle = "rgba(20,13,8,0.62)";
    ctx.beginPath();
    ctx.ellipse(s * 0.036, -0.238, 0.017, 0.02, s * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(24,15,9,0.4)";
  ctx.beginPath();
  ctx.ellipse(0, -0.195, 0.011, 0.018, 0, 0, Math.PI * 2);
  ctx.fill();
  // Fur over all of it: short hairs lying back, breaking the mark's edges.
  for (let i = 0; i < 380; i++) {
    const a = r(0, Math.PI * 2);
    const d = Math.sqrt(rng());
    const x = Math.cos(a) * 0.15 * d;
    const y = -0.2 + Math.sin(a) * 0.225 * d;
    const pale = Math.hypot(x, (y + 0.22) * 1.1) < 0.085;
    ctx.strokeStyle = pale ? (rng() < 0.3 ? `rgba(40,28,18,${r(0.2, 0.45).toFixed(2)})` : `rgba(210,188,138,${r(0.1, 0.35).toFixed(2)})`) : rng() < 0.5 ? `rgba(92,70,48,${r(0.15, 0.5).toFixed(2)})` : `rgba(6,4,3,${r(0.2, 0.5).toFixed(2)})`;
    ctx.lineWidth = 0.006;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + r(-0.012, 0.012), y + r(0.015, 0.04));
    ctx.stroke();
  }
  ctx.restore();
}

/** Paints every sprite at `px` device pixels per body length. */
export function paintMoth(px: number, seed = 274): MothSprites | null {
  const f = sprite(FORE, px);
  const h = sprite(HIND, px);
  const b = sprite(BODY, px);
  if (!f.ctx || !h.ctx || !b.ctx) return null;
  f.ctx.scale(px, px);
  f.ctx.translate(-FORE.x, -FORE.y);
  paintFore(f.ctx, seed);
  h.ctx.scale(px, px);
  h.ctx.translate(-HIND.x, -HIND.y);
  paintHind(h.ctx);
  b.ctx.scale(px, px);
  b.ctx.translate(-BODY.x, -BODY.y);
  paintBody(b.ctx, seed + 1);
  for (const c of [f, h, b]) {
    if (!c.ctx) continue;
    c.ctx.setTransform(1, 0, 0, 1, 0, 0);
    c.ctx.globalCompositeOperation = "source-atop";
    c.ctx.fillStyle = "rgba(6,6,12,0.22)";
    c.ctx.fillRect(0, 0, c.canvas.width, c.canvas.height);
  }
  return { fore: f.canvas, hind: h.canvas, body: b.canvas, foreShadow: shadowOf(f.canvas), hindShadow: shadowOf(h.canvas), bodyShadow: shadowOf(b.canvas) };
}

/** The forewing's angle off straight out (radians, positive = swept back) for a spread 0..1. */
export function foreAngle(open: number): number {
  return lerp(1.08, -0.06, clamp(open, 0, 1));
}

function wings(ctx: CanvasRenderingContext2D, fore: HTMLCanvasElement, hind: HTMLCanvasElement, open: number, span: number): void {
  const fa = foreAngle(open);
  const ha = lerp(1.2, 0.34, clamp(open, 0, 1));
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s, 1);
    ctx.translate(HIP.x, HIP.y);
    ctx.rotate(ha);
    ctx.scale(span, 1);
    ctx.drawImage(hind, HIND.x, HIND.y, HIND.w, HIND.h);
    ctx.restore();
  }
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s, 1);
    ctx.translate(SHOULDER.x, SHOULDER.y);
    ctx.rotate(fa);
    ctx.scale(span, 1);
    ctx.drawImage(fore, FORE.x, FORE.y, FORE.w, FORE.h);
    ctx.restore();
  }
}

/** How long the wings look from above at a point of the beat (they swing toward and away from us). */
export function spanAt(beat: number): number {
  return Math.cos(clamp(beat, -1, 1) * 1.05);
}

/** Draws the moth. The context is in body lengths with the origin at the body's middle. */
export function drawMoth(ctx: CanvasRenderingContext2D, s: MothSprites, pose: MothPose): void {
  const open = clamp(pose.open, 0, 1);
  const lift = clamp(pose.lift, 0, 1);
  ctx.save();
  ctx.rotate(pose.heading);

  // Its shadow on the wall: under it at rest, sliding away and thinning as it lifts.
  ctx.save();
  ctx.translate(0.05 + lift * 0.3, 0.07 + lift * 0.42);
  ctx.globalAlpha = lerp(0.5, 0.16, lift);
  wings(ctx, s.foreShadow, s.hindShadow, open, spanAt(pose.beat * 0.5));
  ctx.drawImage(s.bodyShadow, BODY.x, BODY.y, BODY.w, BODY.h);
  ctx.restore();

  // Legs, while it holds on: six thin lines out from under the thorax.
  if (lift < 0.5) {
    ctx.globalAlpha = 1 - lift * 2;
    ctx.strokeStyle = "#17100b";
    ctx.lineWidth = 0.018;
    ctx.lineCap = "round";
    for (const sgn of [-1, 1]) {
      for (const [kx, ky, fx, fy] of [
        [0.2, -0.42, 0.24, -0.6],
        [0.27, -0.12, 0.4, -0.05],
        [0.22, 0.16, 0.3, 0.38],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(sgn * 0.08, -0.2);
        ctx.lineTo(sgn * kx, ky);
        ctx.lineTo(sgn * fx, fy);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  if (pose.blur > 0.02) {
    // Beating: the wings are a smear between the ends of the stroke.
    const ghosts = [-0.9, -0.3, 0.3, 0.9];
    for (const g of ghosts) {
      ctx.globalAlpha = lerp(1, 0.34, pose.blur);
      wings(ctx, s.fore, s.hind, open, spanAt(lerp(pose.beat, clamp(pose.beat + g, -1, 1), pose.blur)));
    }
    ctx.globalAlpha = 1;
  } else {
    wings(ctx, s.fore, s.hind, open, 1);
  }
  ctx.drawImage(s.body, BODY.x, BODY.y, BODY.w, BODY.h);
  ctx.restore();
}
