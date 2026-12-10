/**
 * Painting Mjolnir, once per size and pixel ratio (never per frame): the
 * forged head (dull grey metal, bevelled edges, a band of our own two-strand
 * interlace along its face, an incised border on its end, worn bright at the
 * corners and edges, darker in every groove, pitted and scratched), the
 * leather-wrapped handle with its metal collar and pommel, and the strap loop
 * (its own sprite: it swings).
 *
 * The stage behind it is near black, so the forms carry a cool rim on the
 * left (the film's lightning blue-white) and a faint warm one on the right
 * (the cape's red): without them the leather disappears into the dark.
 */

import { sizeCanvas } from "../kit/canvas";
import { createRng, type Rng } from "../kit/rng";
import { handleX, pommelTop, spriteBounds, strapAnchor, type HammerDims } from "./shape";

export interface Sprite {
  /** Where the hammer's origin (head centre) / the strap's anchor is in the canvas, CSS px. */
  pivotX: number;
  pivotY: number;
  width: number;
  height: number;
}

type Ctx = CanvasRenderingContext2D;

const RIM_COOL = "rgba(196, 226, 255, ";
const RIM_WARM = "rgba(214, 92, 70, ";

function poly(ctx: Ctx, pts: readonly (readonly [number, number])[]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function line(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, width: number, color: string): void {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

/** Speckle, pits and scratches inside the current clip (a forged, used surface). */
function wear(ctx: Ctx, rng: Rng, x: number, y: number, w: number, h: number, scale: number, amount = 1): void {
  const n = Math.round(((w * h) / 9) * amount);
  for (let i = 0; i < n; i++) {
    const px = x + rng() * w;
    const py = y + rng() * h;
    const r = (0.35 + rng() * 0.75) * scale;
    ctx.fillStyle = rng() < 0.45 ? `rgba(235, 240, 246, ${(0.04 + rng() * 0.07).toFixed(3)})` : `rgba(8, 9, 11, ${(0.07 + rng() * 0.13).toFixed(3)})`;
    ctx.fillRect(px, py, r, r);
  }
  for (let i = 0; i < Math.round(7 * amount); i++) {
    const px = x + rng() * w;
    const py = y + rng() * h;
    const r = (0.8 + rng() * 1.6) * scale;
    ctx.fillStyle = "rgba(10, 11, 13, 0.34)";
    ctx.beginPath();
    ctx.ellipse(px, py, r, r * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(210, 216, 224, 0.16)";
    ctx.beginPath();
    ctx.ellipse(px + 0.3 * scale, py + r * 0.55, r * 0.8, r * 0.3, 0, 0, Math.PI);
    ctx.fill();
  }
  for (let i = 0; i < Math.round(16 * amount); i++) {
    const px = x + rng() * w;
    const py = y + rng() * h;
    const len = (3 + rng() * 12) * scale;
    const a = (rng() - 0.5) * 1.2 + (rng() < 0.3 ? Math.PI / 2 : 0);
    const ex = px + Math.cos(a) * len;
    const ey = py + Math.sin(a) * len;
    line(ctx, px, py + 0.5 * scale, ex, ey + 0.5 * scale, 0.5 * scale, "rgba(10, 11, 13, 0.22)");
    line(ctx, px, py, ex, ey, 0.55 * scale, `rgba(226, 232, 240, ${(0.1 + rng() * 0.14).toFixed(3)})`);
  }
}

/** The two-strand interlace in the band (x0..x1, centred on cy, height bh): grooves dark, strands raised. */
function interlace(ctx: Ctx, x0: number, x1: number, cy: number, bh: number, scale: number): void {
  const L = x1 - x0;
  const periods = 4;
  const lambda = L / periods;
  const amp = bh * 0.27;
  const sw = Math.max(1.6, bh * 0.17);
  const yAt = (x: number, phase: number) => cy + amp * Math.sin((2 * Math.PI * (x - x0)) / lambda + phase);
  const strand = (phase: number, from: number, to: number) => {
    const path = () => {
      ctx.beginPath();
      const steps = Math.max(4, Math.ceil((to - from) / 1.5));
      for (let i = 0; i <= steps; i++) {
        const x = from + ((to - from) * i) / steps;
        if (i === 0) ctx.moveTo(x, yAt(x, phase));
        else ctx.lineTo(x, yAt(x, phase));
      }
    };
    ctx.lineCap = "butt";
    path();
    ctx.lineWidth = sw + 2.4 * scale;
    ctx.strokeStyle = "rgba(12, 13, 16, 0.92)";
    ctx.stroke();
    path();
    ctx.lineWidth = sw;
    ctx.strokeStyle = "#868b92";
    ctx.stroke();
    ctx.save();
    ctx.translate(0, -sw * 0.24);
    path();
    ctx.lineWidth = sw * 0.34;
    ctx.strokeStyle = "rgba(226, 232, 240, 0.42)";
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(0, sw * 0.3);
    path();
    ctx.lineWidth = sw * 0.25;
    ctx.strokeStyle = "rgba(20, 22, 26, 0.45)";
    ctx.stroke();
    ctx.restore();
  };
  strand(Math.PI, x0, x1);
  strand(0, x0, x1);
  // Over and under: at every other crossing the first strand comes back on top.
  for (let k = 1; k < periods * 2; k += 2) {
    const xc = x0 + (k * lambda) / 2;
    strand(Math.PI, xc - lambda * 0.14, xc + lambda * 0.14);
  }
}

/** The hammer, upright (head down, handle up), seen a little from above and from the right. */
export function paintHammer(canvas: HTMLCanvasElement, d: HammerDims, dpr: number, seed = 7): Sprite | null {
  const b = spriteBounds(d);
  const sized = sizeCanvas(canvas, b.width, b.height, dpr, 1_200_000);
  if (!sized) return null;
  const ctx = sized.ctx;
  const rng = createRng(seed);
  const W = d.headW;
  const H = d.headH;
  const s = W / 108; // stroke scale
  const L = -W / 2;
  const R = W / 2;
  const T = -H / 2;
  const B = H / 2;
  const e = d.endD;
  const t = d.topD;
  ctx.save();
  ctx.translate(-b.left, -b.top);
  ctx.lineJoin = "round";

  // ---- the handle (behind the head's top face only where it rises from it) ----
  const hx = handleX(d);
  const hw = d.handleW;
  const pt = pommelTop(d);
  const hTop = pt.y + d.pommelH * 0.7;
  const hBase = T - t * 0.5;
  // The top face first (the handle stands on it).
  {
    poly(ctx, [[L, T], [R, T], [R + e, T - t], [L + e, T - t]]);
    const g = ctx.createLinearGradient(0, T - t, 0, T);
    g.addColorStop(0, "#9da2a9");
    g.addColorStop(1, "#7c8188");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    wear(ctx, rng, L, T - t, W + e, t, s, 0.6);
    ctx.restore();
    line(ctx, L + e, T - t, R + e, T - t, 1 * s, "rgba(20, 22, 26, 0.7)");
  }
  {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(hx - hw / 2, hTop, hw, hBase - hTop, hw * 0.18);
    ctx.fillStyle = "#4b3527";
    ctx.fill();
    ctx.clip();
    // The wrap: a spiral of leather strips, each edge a dark seam with a worn lip under it.
    const step = hw * 0.52;
    for (let y = hTop - hw; y < hBase + hw; y += step) {
      const tone = 0.92 + rng() * 0.16;
      ctx.fillStyle = `rgba(${Math.round(84 * tone)}, ${Math.round(60 * tone)}, ${Math.round(44 * tone)}, 0.55)`;
      poly(ctx, [[hx - hw / 2, y], [hx + hw / 2, y + hw * 0.42], [hx + hw / 2, y + hw * 0.42 + step], [hx - hw / 2, y + step]]);
      ctx.fill();
      line(ctx, hx - hw / 2, y, hx + hw / 2, y + hw * 0.42, 1.2 * s, "rgba(14, 9, 6, 0.85)");
      line(ctx, hx - hw / 2, y + 1.3 * s, hx + hw / 2, y + hw * 0.42 + 1.3 * s, 0.8 * s, "rgba(190, 150, 112, 0.22)");
    }
    const g = ctx.createLinearGradient(hx - hw / 2, 0, hx + hw / 2, 0);
    g.addColorStop(0, "rgba(0, 0, 0, 0.55)");
    g.addColorStop(0.22, "rgba(255, 226, 196, 0.16)");
    g.addColorStop(0.5, "rgba(0, 0, 0, 0.05)");
    g.addColorStop(1, "rgba(0, 0, 0, 0.62)");
    ctx.fillStyle = g;
    ctx.fillRect(hx - hw / 2, hTop, hw, hBase - hTop);
    wear(ctx, rng, hx - hw / 2, hTop, hw, hBase - hTop, s, 0.5);
    ctx.restore();
    line(ctx, hx - hw / 2 + 0.6 * s, hTop + 2 * s, hx - hw / 2 + 0.6 * s, hBase - 2 * s, 1.1 * s, `${RIM_COOL}0.55)`);
    line(ctx, hx + hw / 2 - 0.6 * s, hTop + 2 * s, hx + hw / 2 - 0.6 * s, hBase - 2 * s, 0.9 * s, `${RIM_WARM}0.35)`);
  }
  // The collar where it enters the head.
  {
    const cw = d.collarW;
    const ch = d.collarH;
    const cy = hBase - ch;
    const g = ctx.createLinearGradient(hx - cw / 2, 0, hx + cw / 2, 0);
    g.addColorStop(0, "#3a3d42");
    g.addColorStop(0.3, "#a7acb3");
    g.addColorStop(0.62, "#6d7178");
    g.addColorStop(1, "#2e3034");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(hx - cw / 2, cy, cw, ch + t * 0.25, ch * 0.3);
    ctx.fill();
    line(ctx, hx - cw / 2, cy + ch * 0.45, hx + cw / 2, cy + ch * 0.45, 0.8 * s, "rgba(14, 15, 18, 0.6)");
    ctx.fillStyle = "rgba(10, 11, 13, 0.35)";
    ctx.beginPath();
    ctx.ellipse(hx, hBase + t * 0.2, cw * 0.62, t * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The pommel cap, with the eyelet the strap runs through.
  {
    const pw = d.pommelW;
    const ph = d.pommelH;
    const g = ctx.createLinearGradient(hx - pw / 2, 0, hx + pw / 2, 0);
    g.addColorStop(0, "#3b3e43");
    g.addColorStop(0.28, "#b3b8bf");
    g.addColorStop(0.6, "#73777e");
    g.addColorStop(1, "#2c2e32");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(hx - pw / 2, pt.y, pw, ph, [ph * 0.45, ph * 0.45, ph * 0.2, ph * 0.2]);
    ctx.fill();
    line(ctx, hx - pw / 2 + 1 * s, pt.y + ph * 0.3, hx + pw / 2 - 1 * s, pt.y + ph * 0.3, 0.7 * s, "rgba(240, 244, 250, 0.35)");
    line(ctx, hx - pw / 2 + 0.6 * s, pt.y + ph * 0.25, hx - pw / 2 + 0.6 * s, pt.y + ph * 0.9, 1 * s, `${RIM_COOL}0.6)`);
    const a = strapAnchor(d);
    ctx.fillStyle = "rgba(8, 8, 10, 0.9)";
    ctx.beginPath();
    ctx.arc(a.x, a.y, Math.max(1.2, d.strapW * 0.55), 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- the head --------------------------------------------------------------------
  // Its right end, in shade.
  {
    poly(ctx, [[R, T], [R + e, T - t], [R + e, B - t], [R, B]]);
    const g = ctx.createLinearGradient(R, 0, R + e, 0);
    g.addColorStop(0, "#575b61");
    g.addColorStop(1, "#3c3f44");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    wear(ctx, rng, R, T - t, e, H + t, s, 0.8);
    // An incised border on the striking face.
    poly(ctx, [[R + e * 0.22, T - t * 0.1 + 3 * s], [R + e * 0.78, T - t * 0.75 + 3 * s], [R + e * 0.78, B - t * 0.75 - 3 * s], [R + e * 0.22, B - t * 0.1 - 3 * s]]);
    ctx.lineWidth = 1 * s;
    ctx.strokeStyle = "rgba(14, 15, 18, 0.7)";
    ctx.stroke();
    ctx.restore();
    line(ctx, R + e - 0.5 * s, T - t + 2 * s, R + e - 0.5 * s, B - t - 2 * s, 1 * s, `${RIM_WARM}0.4)`);
  }
  // The front, with bevels all round.
  const bev = W * 0.075;
  const iL = L + bev;
  const iR = R - bev;
  const iT = T + bev;
  const iB = B - bev;
  {
    const g = ctx.createLinearGradient(0, iT, 0, iB);
    g.addColorStop(0, "#8b9096");
    g.addColorStop(0.55, "#6f747a");
    g.addColorStop(1, "#4f5358");
    ctx.fillStyle = g;
    ctx.fillRect(iL, iT, iR - iL, iB - iT);
    // Bevels: lit from above-left.
    poly(ctx, [[L, T], [R, T], [iR, iT], [iL, iT]]);
    ctx.fillStyle = "#a9aeb5";
    ctx.fill();
    poly(ctx, [[L, T], [iL, iT], [iL, iB], [L, B]]);
    ctx.fillStyle = "#80858b";
    ctx.fill();
    poly(ctx, [[R, T], [R, B], [iR, iB], [iR, iT]]);
    ctx.fillStyle = "#4a4e53";
    ctx.fill();
    // The bottom bevel catches the white letter's bounce light (else it melts into the dark and the head floats).
    poly(ctx, [[L, B], [iL, iB], [iR, iB], [R, B]]);
    const gb = ctx.createLinearGradient(0, iB, 0, B);
    gb.addColorStop(0, "#43474c");
    gb.addColorStop(1, "#7d8288");
    ctx.fillStyle = gb;
    ctx.fill();
    // The bevels' inner edges: a crease.
    ctx.strokeStyle = "rgba(16, 17, 20, 0.5)";
    ctx.lineWidth = 0.8 * s;
    ctx.strokeRect(iL, iT, iR - iL, iB - iT);
  }
  // The knotwork band along the face.
  {
    const bx0 = iL + W * 0.05;
    const bx1 = iR - W * 0.05;
    const bh = (iB - iT) * 0.56;
    const by = (iT + iB) / 2 - bh / 2;
    ctx.fillStyle = "rgba(24, 26, 30, 0.6)";
    ctx.fillRect(bx0, by, bx1 - bx0, bh);
    ctx.save();
    ctx.beginPath();
    ctx.rect(bx0, by, bx1 - bx0, bh);
    ctx.clip();
    interlace(ctx, bx0, bx1, by + bh / 2, bh, s);
    ctx.restore();
    // Incised edges: the upper lip in shadow, the lower catching light.
    line(ctx, bx0, by, bx1, by, 1.2 * s, "rgba(10, 11, 13, 0.85)");
    line(ctx, bx0, by + bh, bx1, by + bh, 1.2 * s, "rgba(10, 11, 13, 0.6)");
    line(ctx, bx0, by + bh + 1.1 * s, bx1, by + bh + 1.1 * s, 0.8 * s, "rgba(214, 220, 228, 0.35)");
    line(ctx, bx0, by, bx0, by + bh, 1 * s, "rgba(10, 11, 13, 0.7)");
    line(ctx, bx1, by, bx1, by + bh, 1 * s, "rgba(214, 220, 228, 0.25)");
  }
  // Use: speckle, pits, scratches over the whole front; grime low down.
  {
    ctx.save();
    ctx.beginPath();
    ctx.rect(L, T, W, H);
    ctx.clip();
    wear(ctx, rng, L, T, W, H, s, 1);
    const g = ctx.createLinearGradient(0, iB - H * 0.3, 0, iB);
    g.addColorStop(0, "rgba(10, 11, 13, 0)");
    g.addColorStop(1, "rgba(10, 11, 13, 0.32)");
    ctx.fillStyle = g;
    ctx.fillRect(iL, iB - H * 0.3, iR - iL, H * 0.3);
    // Corners knocked bright where it has been dropped, edges polished by handling.
    for (const [cx, cy, sx, sy] of [[L, T, 1, 1], [R, T, -1, 1], [L, B, 1, -1], [R, B, -1, -1]] as const) {
      const r = W * (0.035 + rng() * 0.03);
      const pts: [number, number][] = [[cx, cy]];
      for (let k = 0; k <= 5; k++) {
        const a = (k / 5) * (Math.PI / 2);
        const rr = r * (0.6 + rng() * 0.6);
        pts.push([cx + sx * Math.cos(a) * rr, cy + sy * Math.sin(a) * rr]);
      }
      poly(ctx, pts);
      ctx.fillStyle = "rgba(196, 202, 210, 0.55)";
      ctx.fill();
      ctx.strokeStyle = "rgba(14, 15, 18, 0.45)";
      ctx.lineWidth = 0.6 * s;
      ctx.stroke();
    }
    for (let k = 0; k < 9; k++) {
      const x0 = L + rng() * W;
      const len = W * (0.04 + rng() * 0.12);
      line(ctx, x0, T + 0.7 * s, Math.min(R, x0 + len), T + 0.7 * s, 1 * s, `rgba(232, 238, 246, ${(0.3 + rng() * 0.3).toFixed(2)})`);
    }
    ctx.restore();
  }
  // The rims that hold it against the dark.
  line(ctx, L + 0.6 * s, T + 2 * s, L + 0.6 * s, B - 2 * s, 1.3 * s, `${RIM_COOL}0.55)`);
  line(ctx, L + 2 * s, T + 0.5 * s, R - 2 * s, T + 0.5 * s, 0.9 * s, `${RIM_COOL}0.4)`);
  line(ctx, L + e + 2 * s, T - t + 0.5 * s, R + e - 2 * s, T - t + 0.5 * s, 0.9 * s, `${RIM_COOL}0.45)`);
  line(ctx, L + 1 * s, B - 0.5 * s, R - 1 * s, B - 0.5 * s, 1 * s, "rgba(214, 222, 232, 0.55)");
  ctx.restore();
  return { pivotX: -b.left, pivotY: -b.top, width: b.width, height: b.height };
}

/** The strap loop, hanging straight down from its anchor (the sprite's pivot). */
export function paintStrap(canvas: HTMLCanvasElement, d: HammerDims, dpr: number): Sprite | null {
  const r = d.headW * 0.075;
  const L = d.strapLen;
  const sw = d.strapW;
  const pad = sw + 3;
  const width = Math.ceil(2 * r + 2 * pad);
  const height = Math.ceil(L + 2 * pad);
  const sized = sizeCanvas(canvas, width, height, dpr);
  if (!sized) return null;
  const ctx = sized.ctx;
  const px = width / 2;
  const py = pad;
  const s = d.headW / 108;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(px - sw * 0.3, py);
    ctx.bezierCurveTo(px - r * 1.35, py + L * 0.45, px - r * 1.1, py + L, px, py + L);
    ctx.bezierCurveTo(px + r * 1.1, py + L, px + r * 1.35, py + L * 0.45, px + sw * 0.3, py);
  };
  ctx.lineCap = "round";
  path();
  ctx.lineWidth = sw + 1.4 * s;
  ctx.strokeStyle = "rgba(10, 7, 5, 0.9)";
  ctx.stroke();
  path();
  ctx.lineWidth = sw;
  ctx.strokeStyle = "#563d2c";
  ctx.stroke();
  ctx.save();
  ctx.translate(-sw * 0.22, 0);
  path();
  ctx.lineWidth = sw * 0.3;
  ctx.strokeStyle = `${RIM_COOL}0.4)`;
  ctx.stroke();
  ctx.restore();
  // Stitching dots down one side.
  ctx.fillStyle = "rgba(200, 170, 130, 0.35)";
  for (let k = 1; k < 6; k++) ctx.fillRect(px - r * 0.95 + k * 0.15, py + (L * k) / 6.5, 0.8 * s, 0.8 * s);
  return { pivotX: px, pivotY: py, width, height };
}
