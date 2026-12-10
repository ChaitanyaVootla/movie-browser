/**
 * The book itself, drawn once (and again only on resize): a thin, shabby
 * black diary lying open. Cracked and rubbed leather boards round a page
 * block, two yellowed blank pages that bow down into the gutter, foxing, a
 * faint tide line (it has been in water), and a soft shadow under it.
 * Everything is book-local (origin at the spine's centre, CSS px); the caller
 * sets the transform. Our own drawing: no texture files.
 */

import type { BookGeometry } from "./layout";
import { createRng, type Rng } from "./script";

export type Side = "left" | "right";

/** How far the pages' top edge dips into the gutter (pages curve down to the spine). */
function dip(g: BookGeometry, x: number): number {
  const k = 1 - Math.min(1, Math.abs(x) / g.pw);
  return g.ph * 0.03 * k * k * k;
}

/** The outline of one page, as points (book-local), clockwise from the outer top corner. */
export function pageOutline(g: BookGeometry, side: Side, steps = 16): Array<[number, number]> {
  const s = side === "left" ? -1 : 1;
  const pts: Array<[number, number]> = [];
  const top = -g.ph / 2;
  const bot = g.ph / 2;
  // Top edge, outer corner to spine.
  for (let i = 0; i <= steps; i++) {
    const x = s * g.pw * (1 - i / steps);
    pts.push([x, top + dip(g, x)]);
  }
  // Bottom edge, spine to outer corner.
  for (let i = 0; i <= steps; i++) {
    const x = s * g.pw * (i / steps);
    pts.push([x, bot - dip(g, x) * 0.6]);
  }
  // The outer edge bows out a hair in the middle.
  pts.push([s * (g.pw + g.ph * 0.006), 0]);
  return pts;
}

export function pagePath(g: BookGeometry, side: Side): Path2D {
  const p = new Path2D();
  pageOutline(g, side).forEach(([x, y], i) => (i === 0 ? p.moveTo(x, y) : p.lineTo(x, y)));
  p.closePath();
  return p;
}

export function pagesPath(g: BookGeometry): Path2D {
  const p = new Path2D();
  p.addPath(pagePath(g, "left"));
  p.addPath(pagePath(g, "right"));
  return p;
}

/** Which page (book-local point), with a small margin; null off the pages. */
export function pageAt(g: BookGeometry, x: number, y: number, margin = 2): Side | null {
  if (Math.abs(y) > g.ph / 2 + margin || Math.abs(x) > g.pw + margin) return null;
  return x < 0 ? "left" : "right";
}

/** On the book at all (boards included). */
export function onBook(g: BookGeometry, x: number, y: number, margin = 4): boolean {
  return Math.abs(x) <= g.W / 2 + margin && Math.abs(y) <= g.H / 2 + margin;
}

/** The cover's outline: worn rounded corners, the spine's head and tail dipping in at the centre. */
function coverPath(g: BookGeometry, rng: Rng): Path2D {
  const hw = g.W / 2;
  const hh = g.H / 2;
  const r = g.W * 0.022;
  const p = new Path2D();
  const n = 26;
  const jit = () => (rng() - 0.5) * g.W * 0.004;
  // Top edge, left to right, with the spine's head notch.
  p.moveTo(-hw + r, -hh + jit());
  for (let i = 1; i < n; i++) {
    const x = -hw + r + ((2 * hw - 2 * r) * i) / n;
    const notch = g.H * 0.018 * Math.exp(-((x / (g.W * 0.035)) ** 2));
    p.lineTo(x, -hh + notch + jit());
  }
  p.quadraticCurveTo(hw, -hh, hw + jit(), -hh + r);
  for (let i = 1; i < 8; i++) p.lineTo(hw + jit(), -hh + r + ((2 * hh - 2 * r) * i) / 8);
  p.quadraticCurveTo(hw, hh, hw - r, hh + jit());
  for (let i = n - 1; i > 0; i--) {
    const x = -hw + r + ((2 * hw - 2 * r) * i) / n;
    const notch = g.H * 0.018 * Math.exp(-((x / (g.W * 0.035)) ** 2));
    p.lineTo(x, hh - notch + jit());
  }
  p.quadraticCurveTo(-hw, hh, -hw + jit(), hh - r);
  for (let i = 7; i > 0; i--) p.lineTo(-hw + jit(), -hh + r + ((2 * hh - 2 * r) * i) / 8);
  p.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  p.closePath();
  return p;
}

/** Random point on the cover's rim band (outside the page block). */
function rimPoint(g: BookGeometry, rng: Rng): [number, number] {
  const hw = g.W / 2;
  const hh = g.H / 2;
  const band = g.ov * 0.9;
  const side = Math.floor(rng() * 4);
  if (side === 0) return [-hw + rng() * 2 * hw, -hh + rng() * band];
  if (side === 1) return [-hw + rng() * 2 * hw, hh - rng() * band];
  if (side === 2) return [-hw + rng() * band, -hh + rng() * 2 * hh];
  return [hw - rng() * band, -hh + rng() * 2 * hh];
}

/**
 * Draws the book (no ink, no ribbon) with `ctx` already in book-local space.
 * `dpr` scales the shadow blur (shadow sizes are in device pixels).
 */
export function drawBook(ctx: CanvasRenderingContext2D, g: BookGeometry, dpr: number, seed: number): void {
  const rng = createRng(seed);
  const cover = coverPath(g, rng);
  const { W } = g;
  const m = ctx.getTransform();
  const scale = Math.hypot(m.a, m.b) || dpr;

  // ---- shadow: a broad soft one and a tight contact one, falling straight down
  ctx.save();
  ctx.fillStyle = "rgb(8 12 11)";
  ctx.shadowColor = "rgb(0 4 3 / 0.72)";
  ctx.shadowBlur = W * 0.075 * scale;
  ctx.shadowOffsetX = W * 0.012 * scale;
  ctx.shadowOffsetY = W * 0.055 * scale;
  ctx.fill(cover);
  ctx.shadowColor = "rgb(0 3 2 / 0.75)";
  ctx.shadowBlur = W * 0.016 * scale;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = W * 0.014 * scale;
  ctx.fill(cover);
  ctx.restore();

  // ---- the leather boards
  ctx.save();
  ctx.clip(cover);
  const lg = ctx.createLinearGradient(-W / 2, -g.H / 2, W / 2, g.H / 2);
  lg.addColorStop(0, "rgb(38 35 32)");
  lg.addColorStop(0.5, "rgb(24 22 21)");
  lg.addColorStop(1, "rgb(17 18 17)");
  ctx.fillStyle = lg;
  ctx.fill(cover);
  // Mottled, dry grain.
  for (let i = 0; i < 260; i++) {
    const [x, y] = rimPoint(g, rng);
    const light = rng() < 0.55;
    ctx.fillStyle = light ? `rgb(110 98 86 / ${0.05 + rng() * 0.08})` : `rgb(0 0 0 / ${0.12 + rng() * 0.15})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 0.3 + rng() * 0.9, 0.2 + rng() * 0.5, rng() * 3.14, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rubbed corners: the leather worn through to a dull brown-grey.
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    const cx = (sx * W) / 2;
    const cy = (sy * g.H) / 2;
    const rr = W * (0.045 + rng() * 0.03);
    const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
    rg.addColorStop(0, "rgb(118 104 88 / 0.62)");
    rg.addColorStop(0.5, "rgb(84 74 64 / 0.3)");
    rg.addColorStop(1, "rgb(60 54 48 / 0)");
    ctx.fillStyle = rg;
    ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
  }
  // Scuffed edges and cracks in the leather.
  ctx.lineCap = "round";
  for (let i = 0; i < 46; i++) {
    const [x, y] = rimPoint(g, rng);
    const a = rng() * Math.PI * 2;
    const len = 1 + rng() * W * 0.03;
    ctx.strokeStyle = `rgb(${120 + rng() * 30} ${106 + rng() * 24} ${92 + rng() * 20} / ${0.25 + rng() * 0.35})`;
    ctx.lineWidth = 0.35 + rng() * 0.45;
    ctx.beginPath();
    ctx.moveTo(x, y);
    let px = x;
    let py = y;
    let ang = a;
    for (let k = 0; k < 3; k++) {
      ang += (rng() - 0.5) * 1.2;
      px += (Math.cos(ang) * len) / 3;
      py += (Math.sin(ang) * len) / 3;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  // The cover's very edge, worn pale in places.
  ctx.lineWidth = 0.9;
  for (let i = 0; i < 18; i++) {
    ctx.setLineDash([1 + rng() * 6, 2 + rng() * 9]);
    ctx.lineDashOffset = rng() * 20;
    ctx.strokeStyle = `rgb(130 116 100 / ${0.15 + rng() * 0.25})`;
    ctx.stroke(cover);
  }
  ctx.setLineDash([]);
  // The Chamber's green light on the right-hand board.
  const rim = ctx.createLinearGradient(W * 0.2, 0, W / 2, 0);
  rim.addColorStop(0, "rgb(90 170 150 / 0)");
  rim.addColorStop(1, "rgb(90 170 150 / 0.16)");
  ctx.fillStyle = rim;
  ctx.fill(cover);
  ctx.restore();

  // ---- the page block's edge (the stack of leaves round each page)
  for (const side of ["left", "right"] as const) {
    const s = side === "left" ? -1 : 1;
    ctx.save();
    ctx.translate(s * g.stack * 0.9, g.stack * 0.55);
    ctx.fillStyle = "rgb(128 112 82)";
    ctx.fill(pagePath(g, side));
    ctx.restore();
    ctx.save();
    ctx.translate(s * g.stack * 0.45, g.stack * 0.3);
    ctx.fillStyle = "rgb(162 146 110)";
    ctx.fill(pagePath(g, side));
    ctx.restore();
  }

  // ---- the two pages
  for (const side of ["left", "right"] as const) {
    const s = side === "left" ? -1 : 1;
    const page = pagePath(g, side);
    ctx.save();
    ctx.clip(page);
    const pg = ctx.createLinearGradient(s * g.pw, 0, 0, 0);
    pg.addColorStop(0, "rgb(170 152 112)");
    pg.addColorStop(0.08, "rgb(196 179 138)");
    pg.addColorStop(0.45, "rgb(210 195 156)");
    pg.addColorStop(0.72, "rgb(204 188 148)");
    pg.addColorStop(0.9, "rgb(178 160 120)");
    pg.addColorStop(1, "rgb(104 90 64)");
    ctx.fillStyle = pg;
    ctx.fill(page);
    // Light from above left, the lower right in the Chamber's gloom.
    const lt = ctx.createLinearGradient(-g.pw, -g.ph / 2, g.pw, g.ph / 2);
    lt.addColorStop(0, "rgb(255 246 220 / 0.1)");
    lt.addColorStop(0.55, "rgb(0 0 0 / 0)");
    lt.addColorStop(1, "rgb(10 40 34 / 0.22)");
    ctx.fillStyle = lt;
    ctx.fill(page);
    // Paper fibres and specks.
    ctx.lineCap = "round";
    for (let i = 0; i < 170; i++) {
      const x = s * rng() * g.pw;
      const y = (rng() - 0.5) * g.ph;
      const a = rng() * Math.PI;
      const len = 0.8 + rng() * 2.6;
      ctx.strokeStyle = rng() < 0.5 ? `rgb(120 100 64 / ${0.05 + rng() * 0.07})` : `rgb(255 250 230 / ${0.05 + rng() * 0.08})`;
      ctx.lineWidth = 0.3 + rng() * 0.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }
    // Foxing: soft brown age spots, more of them near the edges.
    const spots = 5 + Math.floor(rng() * 4);
    for (let i = 0; i < spots; i++) {
      const edge = rng() < 0.6;
      const x = s * (edge ? g.pw * (0.7 + rng() * 0.3) : rng() * g.pw);
      const y = (rng() - 0.5) * g.ph * (edge ? 1 : 0.9);
      const r = 0.8 + rng() * 2.6;
      const sg = ctx.createRadialGradient(x, y, 0, x, y, r);
      sg.addColorStop(0, `rgb(128 84 40 / ${0.18 + rng() * 0.16})`);
      sg.addColorStop(1, "rgb(128 84 40 / 0)");
      ctx.fillStyle = sg;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Age toning round the page's edges.
    for (const [w, a] of [
      [g.pw * 0.2, 0.05],
      [g.pw * 0.11, 0.06],
      [g.pw * 0.05, 0.08],
    ] as const) {
      ctx.lineWidth = w;
      ctx.strokeStyle = `rgb(122 88 44 / ${a})`;
      ctx.stroke(page);
    }
    // The tide line of an old soaking, low on the page.
    const ty = g.ph * (0.22 + rng() * 0.08);
    ctx.beginPath();
    ctx.moveTo(s * g.pw * 1.05, ty);
    for (let i = 1; i <= 14; i++) {
      const x = s * g.pw * (1.05 - (1.1 * i) / 14);
      ctx.lineTo(x, ty + Math.sin(i * 1.3 + rng()) * g.ph * 0.015 + (rng() - 0.5) * 0.8);
    }
    ctx.lineTo(0, g.ph);
    ctx.lineTo(s * g.pw * 1.05, g.ph);
    ctx.closePath();
    ctx.fillStyle = "rgb(110 86 48 / 0.06)";
    ctx.fill();
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = "rgb(118 88 46 / 0.16)";
    ctx.stroke();
    // The gutter's shadow, deep at the spine.
    const gs = ctx.createLinearGradient(0, 0, s * g.pw * 0.24, 0);
    gs.addColorStop(0, "rgb(32 24 12 / 0.62)");
    gs.addColorStop(0.35, "rgb(40 30 16 / 0.22)");
    gs.addColorStop(1, "rgb(40 30 16 / 0)");
    ctx.fillStyle = gs;
    ctx.fillRect(Math.min(0, s * g.pw * 0.24), -g.ph, g.pw * 0.24, g.ph * 2);
    ctx.restore();
    // The page's own edge line, crisp against the stack.
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = "rgb(92 78 52 / 0.5)";
    ctx.stroke(page);
  }
  // The crease down the middle.
  ctx.beginPath();
  ctx.moveTo(0, -g.ph / 2 + dip(g, 0));
  ctx.lineTo(0, g.ph / 2 - dip(g, 0) * 0.6);
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = "rgb(30 22 12 / 0.55)";
  ctx.stroke();
}

/**
 * The ribbon marker: lies down the gutter and hangs out of the bottom, its
 * forked tail curling to the right. `sway` (0..1) lifts the tail in a draught.
 */
export function drawRibbon(ctx: CanvasRenderingContext2D, g: BookGeometry, sway: number): void {
  const w = g.W * 0.024;
  const top = -g.ph * 0.18;
  const exitY = g.H / 2 + g.W * 0.01;
  const tailX = g.W * (0.07 + 0.02 * sway);
  const tailY = exitY + g.W * (0.05 - 0.025 * sway);
  ctx.save();
  ctx.lineCap = "butt";
  ctx.lineJoin = "round";
  const path = new Path2D();
  path.moveTo(w * 0.15, top);
  path.bezierCurveTo(w * 0.4, g.ph * 0.15, -w * 0.2, g.ph * 0.4, w * 0.3, exitY - g.W * 0.01);
  path.quadraticCurveTo(w * 0.8, exitY + g.W * 0.03, tailX, tailY);
  // Shadow of the ribbon on the page.
  ctx.lineWidth = w;
  ctx.strokeStyle = "rgb(20 14 6 / 0.3)";
  ctx.translate(w * 0.25, w * 0.35);
  ctx.stroke(path);
  ctx.translate(-w * 0.25, -w * 0.35);
  ctx.strokeStyle = "rgb(36 58 46)";
  ctx.stroke(path);
  ctx.lineWidth = w * 0.3;
  ctx.strokeStyle = "rgb(80 112 92 / 0.55)";
  ctx.translate(-w * 0.22, 0);
  ctx.stroke(path);
  ctx.restore();
  // The forked (swallow-tail) end.
  const ang = Math.atan2(tailY - exitY, tailX - w * 0.3) + 0.3;
  const cx = Math.cos(ang);
  const sy = Math.sin(ang);
  const nx = -sy;
  const ny = cx;
  ctx.beginPath();
  ctx.moveTo(tailX + (nx * w) / 2, tailY + (ny * w) / 2);
  ctx.lineTo(tailX + cx * w * 1.1 + (nx * w) / 2, tailY + sy * w * 1.1 + (ny * w) / 2);
  ctx.lineTo(tailX + cx * w * 0.55, tailY + sy * w * 0.55);
  ctx.lineTo(tailX + cx * w * 1.1 - (nx * w) / 2, tailY + sy * w * 1.1 - (ny * w) / 2);
  ctx.lineTo(tailX - (nx * w) / 2, tailY - (ny * w) / 2);
  ctx.closePath();
  ctx.fillStyle = "rgb(36 58 46)";
  ctx.fill();
}

/** The four outer page corners (book-local), with the unit vectors along their two edges, inward. */
export function pageCorners(g: BookGeometry): Array<{ x: number; y: number; ex: [number, number]; ey: [number, number]; side: Side }> {
  const top = -g.ph / 2;
  const bot = g.ph / 2;
  return [
    { x: -g.pw, y: top, ex: [1, 0], ey: [0, 1], side: "left" },
    { x: -g.pw, y: bot, ex: [1, 0], ey: [0, -1], side: "left" },
    { x: g.pw, y: top, ex: [-1, 0], ey: [0, 1], side: "right" },
    { x: g.pw, y: bot, ex: [-1, 0], ey: [0, -1], side: "right" },
  ];
}
