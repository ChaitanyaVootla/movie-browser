/**
 * The amber, drawn once (our own drawing): a rough nodule with a weathered
 * rind, one face rubbed clear, and a mosquito inside. Two pictures of the same
 * stone: `dark` (as it lies unlit: brown, nearly opaque) and `lit` (with a light
 * behind it: honey and gold, the flow lines, bubbles and the insect sharp). The
 * runner shows the lit one only where the light is. Nothing here runs per frame.
 */

import { PAINTED_ONCE } from "../kit/link";
import { sizeCanvas } from "../kit/canvas";
import { createRng } from "../kit/rng";
import { STONE_ASPECT } from "./layout";

export interface StoneSprite {
  /** CSS size of the canvas. */
  w: number;
  h: number;
  /** The stone's centre inside it. */
  cx: number;
  cy: number;
}

/** The outline, in stone widths from the centre (hand-set: a knapped lump, flat on one shoulder). */
const OUTLINE: readonly (readonly [number, number])[] = [
  [-0.5, 0.04],
  [-0.47, -0.15],
  [-0.35, -0.29],
  [-0.14, -0.385],
  [0.07, -0.36],
  [0.25, -0.34],
  [0.37, -0.2],
  [0.485, -0.11],
  [0.5, 0.07],
  [0.41, 0.24],
  [0.23, 0.35],
  [0.03, 0.395],
  [-0.2, 0.35],
  [-0.41, 0.25],
];
/** The clear face in the middle (where it was rubbed), same units: the broken planes run from it to the outline. */
const TABLE: readonly (readonly [number, number])[] = [
  [-0.31, 0.02],
  [-0.2, -0.19],
  [0.06, -0.21],
  [0.26, -0.1],
  [0.3, 0.1],
  [0.1, 0.23],
  [-0.17, 0.2],
];

/** Light from the upper left. */
const LX = -0.6;
const LY = -0.8;

function stonePath(ctx: CanvasRenderingContext2D, cx: number, cy: number, W: number): void {
  const n = OUTLINE.length;
  const r = W * 0.035; // knapped, not tumbled: corners only just eased
  const pt = (i: number) => {
    const p = OUTLINE[((i % n) + n) % n];
    return { x: cx + p[0] * W, y: cy + p[1] * W };
  };
  const a = pt(0);
  const z = pt(-1);
  ctx.beginPath();
  ctx.moveTo((a.x + z.x) / 2, (a.y + z.y) / 2);
  for (let i = 0; i < n; i++) {
    const p = pt(i);
    const q = pt(i + 1);
    ctx.arcTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2, r);
  }
  ctx.closePath();
}

/** The broken planes between the clear face and the edge, each with how much it faces the light (-1..1). */
function facets(cx: number, cy: number, W: number): { path: [number, number][]; facing: number }[] {
  const n = OUTLINE.length;
  const m = TABLE.length;
  const out: { path: [number, number][]; facing: number }[] = [];
  for (let i = 0; i < n; i++) {
    const o0 = OUTLINE[i];
    const o1 = OUTLINE[(i + 1) % n];
    const t0 = TABLE[Math.floor((i * m) / n) % m];
    const t1 = TABLE[Math.floor(((i + 1) * m) / n) % m];
    const path: [number, number][] = [
      [cx + o0[0] * W, cy + o0[1] * W],
      [cx + o1[0] * W, cy + o1[1] * W],
      [cx + t1[0] * W, cy + t1[1] * W],
    ];
    if (t0 !== t1) path.push([cx + t0[0] * W, cy + t0[1] * W]);
    const mx = (o0[0] + o1[0]) / 2;
    const my = (o0[1] + o1[1]) / 2;
    const len = Math.hypot(mx, my) || 1;
    out.push({ path, facing: (mx / len) * LX + (my / len) * LY });
  }
  return out;
}

function poly(ctx: CanvasRenderingContext2D, path: readonly (readonly [number, number])[]): void {
  ctx.beginPath();
  ctx.moveTo(path[0][0], path[0][1]);
  for (let i = 1; i < path.length; i++) ctx.lineTo(path[i][0], path[i][1]);
  ctx.closePath();
}

interface Grain {
  x: number;
  y: number;
  r: number;
  shade: number;
}

/** The rind: gritty patches of weathered crust left round the edge (thickest lower right). Same grains for both pictures. */
function crust(W: number): Grain[] {
  const rng = createRng(329);
  const out: Grain[] = [];
  for (let i = 0; i < 20; i++) {
    // Most of it sits on the lower right and the top right shoulder.
    const a = rng() < 0.7 ? -0.5 + rng() * 2.6 : rng() * Math.PI * 2;
    const d = 0.74 + rng() * 0.28;
    const px = Math.cos(a) * 0.5 * W * d;
    const py = Math.sin(a) * 0.5 * W * STONE_ASPECT * d;
    const spread = W * (0.03 + rng() * 0.05);
    const count = 9 + Math.floor(rng() * 10);
    for (let k = 0; k < count; k++) {
      const b = rng() * Math.PI * 2;
      const e = Math.sqrt(rng()) * spread;
      out.push({ x: px + Math.cos(b) * e * 1.5, y: py + Math.sin(b) * e, r: W * (0.006 + rng() * 0.017), shade: rng() });
    }
  }
  return out;
}

function mosquito(ctx: CanvasRenderingContext2D, cx: number, cy: number, m: number, alpha: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.42);
  ctx.globalAlpha = alpha;
  const ink = "#1d0d03";
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const lw = Math.max(0.8, m * 0.02);
  // Wings: two long panes over the back, veined, see-through.
  for (const [rot, len] of [
    [-0.34, 0.6],
    [-0.12, 0.56],
  ] as const) {
    ctx.save();
    ctx.rotate(rot);
    ctx.globalAlpha = alpha * 0.34;
    ctx.beginPath();
    ctx.ellipse(len * m * 0.5, -m * 0.02, len * m * 0.5, m * 0.075, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = alpha * 0.7;
    ctx.lineWidth = lw * 0.55;
    ctx.stroke();
    for (const k of [-0.5, 0, 0.5]) {
      ctx.beginPath();
      ctx.moveTo(m * 0.02, 0);
      ctx.quadraticCurveTo(len * m * 0.5, k * m * 0.09 - m * 0.02, len * m * 0.96, k * m * 0.06 - m * 0.02);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = alpha;
  // Abdomen: long, tapering, ringed.
  ctx.beginPath();
  ctx.moveTo(m * 0.04, -m * 0.045);
  ctx.quadraticCurveTo(m * 0.36, -m * 0.07, m * 0.62, m * 0.03);
  ctx.quadraticCurveTo(m * 0.34, m * 0.085, m * 0.04, m * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.globalAlpha = alpha * 0.5;
  ctx.strokeStyle = "#7a4310";
  ctx.lineWidth = lw * 0.7;
  for (let i = 1; i < 7; i++) {
    const x = m * (0.06 + i * 0.075);
    ctx.beginPath();
    ctx.moveTo(x, -m * 0.06);
    ctx.lineTo(x + m * 0.01, m * 0.07);
    ctx.stroke();
  }
  ctx.restore();
  // Thorax (humped) and head.
  ctx.beginPath();
  ctx.ellipse(-m * 0.04, -m * 0.02, m * 0.115, m * 0.09, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-m * 0.185, m * 0.035, m * 0.048, 0, Math.PI * 2);
  ctx.fill();
  // Proboscis, palps, feathered antennae.
  ctx.lineWidth = lw * 1.1;
  ctx.beginPath();
  ctx.moveTo(-m * 0.21, m * 0.06);
  ctx.quadraticCurveTo(-m * 0.32, m * 0.14, -m * 0.46, m * 0.3);
  ctx.stroke();
  ctx.lineWidth = lw * 0.6;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-m * 0.215, m * 0.02);
    ctx.quadraticCurveTo(-m * 0.33, m * (0.02 + s * 0.05), -m * 0.42, m * (0.07 + s * 0.09));
    ctx.stroke();
  }
  // Six long jointed legs: fore pair reaching forward, hind pair lifted and curling back.
  const legs: readonly (readonly [number, number, number, number, number, number, number, number])[] = [
    [-0.1, 0.03, -0.26, 0.3, -0.36, 0.52, -0.5, 0.58],
    [-0.07, 0.04, -0.12, 0.34, -0.2, 0.6, -0.3, 0.7],
    [-0.02, 0.05, 0.08, 0.36, 0.04, 0.62, 0.0, 0.76],
    [0.0, 0.05, 0.2, 0.32, 0.3, 0.56, 0.3, 0.72],
    [0.02, 0.03, 0.3, 0.2, 0.56, 0.3, 0.74, 0.16],
    [0.03, 0.02, 0.36, 0.14, 0.66, 0.12, 0.84, -0.08],
  ];
  ctx.lineWidth = lw;
  for (const [x0, y0, x1, y1, x2, y2, x3, y3] of legs) {
    ctx.beginPath();
    ctx.moveTo(x0 * m, y0 * m);
    ctx.lineTo(x1 * m, y1 * m);
    ctx.lineTo(x2 * m, y2 * m);
    ctx.lineTo(x3 * m, y3 * m);
    ctx.stroke();
  }
  ctx.restore();
}

function canvasFor(canvas: HTMLCanvasElement, W: number, dpr: number): { ctx: CanvasRenderingContext2D; sprite: StoneSprite } | null {
  const w = Math.ceil(W * 1.5);
  const h = Math.ceil(W * STONE_ASPECT * 1.75);
  canvas.getContext("2d", PAINTED_ONCE);
  const sized = sizeCanvas(canvas, w, h, dpr);
  if (!sized) return null;
  return { ctx: sized.ctx, sprite: { w, h, cx: w / 2, cy: h * 0.46 } };
}

/** The stone as it lies in the dark, with its shadow on the ground. */
export function paintDark(canvas: HTMLCanvasElement, W: number, dpr: number): StoneSprite | null {
  const made = canvasFor(canvas, W, dpr);
  if (!made) return null;
  const { ctx, sprite } = made;
  const { cx, cy } = sprite;
  const H = W * STONE_ASPECT;
  // Contact shadow.
  const sh = ctx.createRadialGradient(cx, cy + H * 0.46, 0, cx, cy + H * 0.46, W * 0.62);
  sh.addColorStop(0, "rgba(0,0,0,0.6)");
  sh.addColorStop(0.5, "rgba(0,0,0,0.28)");
  sh.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.translate(cx, cy + H * 0.46);
  ctx.scale(1, 0.24);
  ctx.translate(-cx, -(cy + H * 0.46));
  ctx.fillStyle = sh;
  ctx.fillRect(cx - W, cy + H * 0.46 - W, W * 2, W * 2);
  ctx.restore();

  stonePath(ctx, cx, cy, W);
  const body = ctx.createLinearGradient(cx - W * 0.4, cy - H * 0.5, cx + W * 0.35, cy + H * 0.5);
  body.addColorStop(0, "#8a4310");
  body.addColorStop(0.35, "#5c2707");
  body.addColorStop(0.75, "#321204");
  body.addColorStop(1, "#170802");
  ctx.fillStyle = body;
  ctx.fill();
  ctx.save();
  stonePath(ctx, cx, cy, W);
  ctx.clip();
  // A little of the day's light gets into the clear face: a dull ember in the middle.
  const ember = ctx.createRadialGradient(cx - W * 0.06, cy - H * 0.02, 0, cx - W * 0.06, cy - H * 0.02, W * 0.36);
  ember.addColorStop(0, "rgba(226, 116, 18, 0.55)");
  ember.addColorStop(0.6, "rgba(176, 74, 10, 0.2)");
  ember.addColorStop(1, "rgba(150, 70, 14, 0)");
  ctx.fillStyle = ember;
  ctx.fillRect(cx - W, cy - W, W * 2, W * 2);
  mosquito(ctx, cx - W * 0.01, cy - H * 0.04, W * 0.42, 0.4);
  // Broken planes: the ones facing the light lift a little, the others fall away.
  for (const f of facets(cx, cy, W)) {
    poly(ctx, f.path);
    ctx.fillStyle = f.facing > 0 ? `rgba(255, 176, 90, ${(0.16 * f.facing).toFixed(3)})` : `rgba(0, 0, 0, ${(0.34 * -f.facing).toFixed(3)})`;
    ctx.fill();
  }
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(255, 196, 120, 0.2)";
  ctx.lineWidth = Math.max(0.7, W * 0.006);
  poly(ctx, TABLE.map(([x, y]) => [cx + x * W, cy + y * W] as const));
  ctx.stroke();
  for (const f of facets(cx, cy, W)) {
    if (f.facing < 0.1) continue;
    ctx.strokeStyle = `rgba(255, 206, 140, ${(0.2 * f.facing).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(f.path[0][0], f.path[0][1]);
    ctx.lineTo(f.path[f.path.length - 1][0], f.path[f.path.length - 1][1]);
    ctx.stroke();
  }
  // The rind: matte, dusty grit.
  for (const g of crust(W)) {
    const v = Math.round(46 + g.shade * 44);
    ctx.fillStyle = `rgba(${v + 20}, ${v}, ${v - 26}, ${0.4 + g.shade * 0.45})`;
    ctx.beginPath();
    ctx.arc(cx + g.x, cy + g.y, g.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Roundness: light from the upper left, the underside lost.
  const round = ctx.createRadialGradient(cx - W * 0.2, cy - H * 0.3, W * 0.05, cx, cy, W * 0.62);
  round.addColorStop(0, "rgba(255, 214, 150, 0.2)");
  round.addColorStop(0.45, "rgba(0,0,0,0)");
  round.addColorStop(1, "rgba(0,0,0,0.62)");
  ctx.fillStyle = round;
  ctx.fillRect(cx - W, cy - W, W * 2, W * 2);
  // The rubbed face takes a soft sheen, and two edges catch a point of light.
  const sheen = ctx.createRadialGradient(cx - W * 0.12, cy - H * 0.16, 0, cx - W * 0.12, cy - H * 0.16, W * 0.2);
  sheen.addColorStop(0, "rgba(255, 226, 176, 0.3)");
  sheen.addColorStop(1, "rgba(255, 226, 176, 0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(cx - W, cy - W, W * 2, W * 2);
  // Glass, not rock: where the room's light leaves the stone (lower right) it glows a deep orange.
  const exit = ctx.createRadialGradient(cx + W * 0.2, cy + H * 0.2, 0, cx + W * 0.2, cy + H * 0.2, W * 0.3);
  exit.addColorStop(0, "rgba(240, 122, 20, 0.42)");
  exit.addColorStop(1, "rgba(240, 122, 20, 0)");
  ctx.fillStyle = exit;
  ctx.fillRect(cx - W, cy - W, W * 2, W * 2);
  ctx.fillStyle = "rgba(255, 246, 224, 0.85)";
  for (const [dx, dy, r] of [
    [-0.2, -0.19, 0.016],
    [-0.31, 0.02, 0.011],
    [0.06, -0.21, 0.009],
  ] as const) {
    ctx.beginPath();
    ctx.arc(cx + dx * W, cy + dy * W, Math.max(0.8, r * W), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // The edge: a thin warm rim on top, where the stone is thin enough to glow.
  ctx.save();
  stonePath(ctx, cx, cy, W);
  ctx.clip();
  ctx.lineWidth = Math.max(1.5, W * 0.03);
  ctx.strokeStyle = "rgba(214, 120, 34, 0.22)";
  stonePath(ctx, cx, cy + W * 0.012, W);
  ctx.stroke();
  ctx.restore();
  canvas.style.visibility = "visible";
  return sprite;
}

/** The same stone with a light behind it. */
export function paintLit(canvas: HTMLCanvasElement, W: number, dpr: number): StoneSprite | null {
  const made = canvasFor(canvas, W, dpr);
  if (!made) return null;
  const { ctx, sprite } = made;
  const { cx, cy } = sprite;
  const H = W * STONE_ASPECT;
  const rng = createRng(65);
  stonePath(ctx, cx, cy, W);
  const body = ctx.createRadialGradient(cx - W * 0.05, cy - H * 0.04, W * 0.02, cx, cy, W * 0.56);
  body.addColorStop(0, "#fff3bd");
  body.addColorStop(0.2, "#ffd766");
  body.addColorStop(0.48, "#f7a325");
  body.addColorStop(0.74, "#d9690f");
  body.addColorStop(0.92, "#9a3d08");
  body.addColorStop(1, "#5e2204");
  ctx.fillStyle = body;
  ctx.fill();
  ctx.save();
  stonePath(ctx, cx, cy, W);
  ctx.clip();
  // Flow lines: the resin ran in layers.
  ctx.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const y = cy + (i / 8 - 0.5) * H * 0.9;
    ctx.strokeStyle = i % 2 ? `rgba(255, 240, 180, ${0.1 + rng() * 0.1})` : `rgba(150, 62, 6, ${0.1 + rng() * 0.12})`;
    ctx.lineWidth = W * (0.012 + rng() * 0.03);
    ctx.beginPath();
    ctx.moveTo(cx - W * 0.55, y + (rng() - 0.5) * H * 0.2);
    ctx.bezierCurveTo(cx - W * 0.2, y - H * (0.1 + rng() * 0.1), cx + W * 0.15, y + H * (0.08 + rng() * 0.12), cx + W * 0.55, y + (rng() - 0.5) * H * 0.2);
    ctx.stroke();
  }
  // Stress discs: thin bright fractures inside, seen at an angle.
  for (const [dx, dy, r, rot] of [
    [0.24, 0.12, 0.085, 0.6],
    [-0.27, 0.13, 0.06, -0.8],
    [0.16, -0.2, 0.05, 0.2],
  ] as const) {
    ctx.save();
    ctx.translate(cx + dx * W, cy + dy * W);
    ctx.rotate(rot);
    const d = ctx.createRadialGradient(0, 0, 0, 0, 0, r * W);
    d.addColorStop(0, "rgba(255, 250, 214, 0.5)");
    d.addColorStop(0.8, "rgba(255, 232, 150, 0.22)");
    d.addColorStop(1, "rgba(255, 232, 150, 0)");
    ctx.fillStyle = d;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * W, r * W * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 248, 210, 0.5)";
    ctx.lineWidth = Math.max(0.5, W * 0.004);
    ctx.stroke();
    ctx.restore();
  }
  // Air bubbles.
  for (let i = 0; i < 18; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * 0.42;
    const x = cx + Math.cos(a) * d * W;
    const y = cy + Math.sin(a) * d * H;
    const r = W * (0.006 + rng() * 0.016);
    ctx.strokeStyle = "rgba(120, 48, 4, 0.6)";
    ctx.lineWidth = Math.max(0.5, r * 0.3);
    ctx.fillStyle = "rgba(255, 244, 196, 0.35)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  mosquito(ctx, cx - W * 0.01, cy - H * 0.04, W * 0.42, 0.95);
  // The broken planes are thicker amber: deeper orange, their inner edges bright.
  for (const f of facets(cx, cy, W)) {
    poly(ctx, f.path);
    ctx.fillStyle = `rgba(176, 72, 8, ${(0.2 + 0.1 * (1 - f.facing)).toFixed(3)})`;
    ctx.fill();
  }
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(255, 246, 206, 0.5)";
  ctx.lineWidth = Math.max(0.7, W * 0.007);
  poly(ctx, TABLE.map(([x, y]) => [cx + x * W, cy + y * W] as const));
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 232, 170, 0.3)";
  for (const f of facets(cx, cy, W)) {
    ctx.beginPath();
    ctx.moveTo(f.path[0][0], f.path[0][1]);
    ctx.lineTo(f.path[f.path.length - 1][0], f.path[f.path.length - 1][1]);
    ctx.stroke();
  }
  // The rind stays opaque: dark grit against the glow.
  for (const g of crust(W)) {
    ctx.fillStyle = `rgba(${48 + Math.round(g.shade * 30)}, ${20 + Math.round(g.shade * 14)}, 5, ${0.5 + g.shade * 0.4})`;
    ctx.beginPath();
    ctx.arc(cx + g.x, cy + g.y, g.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Thick at the edge: it darkens to red-brown there.
  ctx.lineWidth = W * 0.07;
  ctx.strokeStyle = "rgba(92, 30, 4, 0.38)";
  stonePath(ctx, cx, cy, W);
  ctx.stroke();
  ctx.restore();
  canvas.style.visibility = "visible";
  return sprite;
}

/** The glow the lit stone throws round itself, and the light's own soft disc. */
export function paintGlow(canvas: HTMLCanvasElement, size: number, dpr: number, kind: "halo" | "torch"): boolean {
  // Soft gradients: half resolution is plenty.
  canvas.getContext("2d", PAINTED_ONCE);
  const sized = sizeCanvas(canvas, size, size, Math.max(0.5, dpr * 0.5));
  if (!sized) return false;
  const { ctx } = sized;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  if (kind === "halo") {
    g.addColorStop(0, "rgba(255, 176, 56, 0.62)");
    g.addColorStop(0.3, "rgba(250, 140, 30, 0.3)");
    g.addColorStop(0.65, "rgba(230, 110, 20, 0.09)");
    g.addColorStop(1, "rgba(230, 110, 20, 0)");
  } else {
    g.addColorStop(0, "rgba(255, 244, 214, 0.5)");
    g.addColorStop(0.35, "rgba(255, 232, 180, 0.2)");
    g.addColorStop(1, "rgba(255, 226, 170, 0)");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  canvas.style.visibility = "visible";
  return true;
}
