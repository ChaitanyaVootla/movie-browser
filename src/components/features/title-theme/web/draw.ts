/**
 * Drawing a web strand on a 2D canvas: not a vector line but spun silk. A soft
 * grey underside (the shadow side), a pale main line whose brightness drifts
 * along it (warmer where the logo lights it), two finer twisted fibres
 * crossing each other, ragged clumps of fuzz (a seeded dash), a few dew beads
 * hanging under it, and a glue splat where an end is stuck.
 *
 * Everything is our own drawing. About 12 draw calls a strand.
 */

import { SAMPLES, type Splat, type Strand } from "./strand";

export interface DrawStyle {
  /** Line width, px. */
  width: number;
  /** 0..1 overall opacity (scroll tension and falling fade it). */
  alpha: number;
}

function tracePath(ctx: CanvasRenderingContext2D, pts: Float32Array, dx = 0, dy = 0, upTo = SAMPLES): void {
  ctx.beginPath();
  ctx.moveTo(pts[0] + dx, pts[1] + dy);
  for (let k = 1; k < upTo; k++) {
    // Midpoint quadratic smoothing: no visible corners at 29 samples.
    const x = pts[k * 2] + dx;
    const y = pts[k * 2 + 1] + dy;
    if (k < upTo - 1) {
      const nx = (x + pts[k * 2 + 2] + dx) / 2;
      const ny = (y + pts[k * 2 + 3] + dy) / 2;
      ctx.quadraticCurveTo(x, y, nx, ny);
    } else ctx.lineTo(x, y);
  }
}

/** One twisted fibre: the line offset sideways by a sine running along it. */
function traceFibre(ctx: CanvasRenderingContext2D, pts: Float32Array, amp: number, freq: number, phase: number): void {
  ctx.beginPath();
  let along = 0;
  for (let k = 0; k < SAMPLES; k++) {
    const x = pts[k * 2];
    const y = pts[k * 2 + 1];
    const k0 = Math.max(0, k - 1);
    const k1 = Math.min(SAMPLES - 1, k + 1);
    const tx = pts[k1 * 2] - pts[k0 * 2];
    const ty = pts[k1 * 2 + 1] - pts[k0 * 2 + 1];
    const tl = Math.hypot(tx, ty) || 1;
    if (k > 0) along += Math.hypot(x - pts[k * 2 - 2], y - pts[k * 2 - 1]);
    const o = Math.sin(along * freq + phase) * amp;
    const px = x - (ty / tl) * o;
    const py = y + (tx / tl) * o;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
}

function drawSplat(ctx: CanvasRenderingContext2D, x: number, y: number, sp: Splat, alpha: number): void {
  ctx.globalAlpha = alpha * 0.28;
  ctx.fillStyle = "rgb(214 222 232)";
  ctx.beginPath();
  ctx.arc(x, y, sp.r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha * 0.8;
  ctx.strokeStyle = "rgb(226 232 240)";
  ctx.lineWidth = Math.max(0.8, sp.r * 0.45);
  ctx.beginPath();
  for (const ray of sp.rays) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ray.a) * ray.l, y + Math.sin(ray.a) * ray.l);
  }
  ctx.stroke();
  ctx.globalAlpha = alpha * 0.92;
  ctx.fillStyle = "rgb(236 240 246)";
  ctx.beginPath();
  ctx.arc(x, y, sp.r, 0, Math.PI * 2);
  ctx.fill();
}

export function drawStrand(
  ctx: CanvasRenderingContext2D,
  s: Strand,
  style: DrawStyle,
  ends: { a: boolean; b: boolean },
  upTo = SAMPLES
): void {
  const pts = s.pts;
  const thin = 1 / (1 + s.stretch * 1.6);
  const w = style.width * thin;
  const al = style.alpha;
  if (al <= 0.01) return;
  const n = Math.max(2, Math.min(SAMPLES, upTo));
  const ax = pts[0];
  const ay = pts[1];
  const bx = pts[(n - 1) * 2];
  const by = pts[(n - 1) * 2 + 1];
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Shadow side: soft grey, a little under and right.
  ctx.globalAlpha = al * 0.5;
  ctx.strokeStyle = "rgb(58 64 76)";
  ctx.lineWidth = w * 1.5;
  tracePath(ctx, pts, 0.7, 1.1, n);
  ctx.stroke();

  // Fuzz: ragged clumps of loose silk along it.
  ctx.globalAlpha = al * 0.16;
  ctx.strokeStyle = "rgb(220 226 236)";
  ctx.lineWidth = w * 2.3;
  ctx.setLineDash(s.dash);
  tracePath(ctx, pts, 0, 0, n);
  ctx.stroke();
  ctx.setLineDash([]);

  // The main line: pale, its tone drifting along it; warmer near the letter end (the logo's light).
  const grad = ctx.createLinearGradient(ax, ay, bx, by);
  grad.addColorStop(0, "rgb(176 184 196)");
  grad.addColorStop(0.3, "rgb(226 230 238)");
  grad.addColorStop(0.55, "rgb(196 202 212)");
  grad.addColorStop(0.8, "rgb(236 236 238)");
  grad.addColorStop(1, ends.b && s.b.kind === "letter" ? "rgb(255 226 200)" : "rgb(220 224 232)");
  ctx.globalAlpha = al * 0.74;
  ctx.strokeStyle = grad;
  ctx.lineWidth = w;
  tracePath(ctx, pts, 0, 0, n);
  ctx.stroke();

  // Two fibres twisting round each other: a bright one and a grey one.
  if (n === SAMPLES) {
    ctx.lineWidth = Math.max(0.55, w * 0.34);
    ctx.globalAlpha = al * 0.9;
    ctx.strokeStyle = "rgb(250 251 253)";
    traceFibre(ctx, pts, w * 0.42, s.twist, 0);
    ctx.stroke();
    ctx.globalAlpha = al * 0.55;
    ctx.strokeStyle = "rgb(120 128 142)";
    traceFibre(ctx, pts, w * 0.42, s.twist, Math.PI);
    ctx.stroke();

    // Dew beads hanging under the line.
    for (const bead of s.beads) {
      const f = bead.s * (SAMPLES - 1);
      const k = Math.floor(f);
      const t = f - k;
      const x = pts[k * 2] + (pts[k * 2 + 2] - pts[k * 2]) * t;
      const y = pts[k * 2 + 1] + (pts[k * 2 + 3] - pts[k * 2 + 1]) * t + bead.r * 0.45;
      const r = bead.r * Math.sqrt(thin);
      ctx.globalAlpha = al * 0.45;
      ctx.fillStyle = "rgb(40 46 58)";
      ctx.beginPath();
      ctx.arc(x + 0.5, y + 0.8, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = al * 0.7;
      ctx.fillStyle = "rgb(200 210 224)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = al * 0.95;
      ctx.fillStyle = "rgb(255 255 255)";
      ctx.beginPath();
      ctx.arc(x - r * 0.35, y - r * 0.38, Math.max(0.45, r * 0.32), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (ends.a) drawSplat(ctx, ax, ay, s.splatA, al);
  if (ends.b) drawSplat(ctx, bx, by, s.splatB, al);
  // A small glob of web at a flying head.
  if (!ends.b && n === SAMPLES && s.phase === "shoot") {
    ctx.globalAlpha = al * 0.9;
    ctx.fillStyle = "rgb(236 240 246)";
    ctx.beginPath();
    ctx.arc(bx, by, w * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
