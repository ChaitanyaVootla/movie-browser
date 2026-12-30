/**
 * Small painting helpers for the compass: a canvas that draws through a face
 * matrix, worn lacquer, wood grain, chips, brass with verdigris, and soft
 * shadows that work in every browser (the shadow-offset trick, not
 * `ctx.filter`). Everything here runs once per size, never per frame.
 */

import { PAINTED_ONCE } from "../kit/link";
import type { Affine } from "./geometry";
import { createRng, type Rng } from "./needle";

export interface Sheet {
  ctx: CanvasRenderingContext2D;
  dpr: number;
  /** Canvas px of the screen origin (CSS px). */
  ox: number;
  oy: number;
}

/** Sizes the canvas to the CSS box (left, top, width, height relative to the origin) and returns a sheet. */
export function sheet(canvas: HTMLCanvasElement, dpr: number, left: number, top: number, width: number, height: number): Sheet | null {
  const w = Math.max(1, Math.ceil(width));
  const h = Math.max(1, Math.ceil(height));
  canvas.width = Math.ceil(w * dpr);
  canvas.height = Math.ceil(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext("2d", PAINTED_ONCE);
  if (!ctx) return null;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  return { ctx, dpr, ox: -left, oy: -top };
}

export function onFace(s: Sheet, m: Affine): void {
  s.ctx.setTransform(s.dpr * m.a, s.dpr * m.b, s.dpr * m.c, s.dpr * m.d, s.dpr * (m.e + s.ox), s.dpr * (m.f + s.oy));
}

export function onScreen(s: Sheet): void {
  s.ctx.setTransform(s.dpr, 0, 0, s.dpr, s.dpr * s.ox, s.dpr * s.oy);
}

/** A soft shadow of a closed polygon (screen CSS px), blurred by `blur` CSS px. */
export function softPoly(s: Sheet, pts: { x: number; y: number }[], blur: number, color: string, stroke = 0): void {
  const { ctx, dpr } = s;
  const far = 20000;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * dpr;
  ctx.shadowOffsetX = far;
  ctx.shadowOffsetY = 0;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const x = (p.x + s.ox) * dpr - far;
    const y = (p.y + s.oy) * dpr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  if (stroke > 0) {
    ctx.lineWidth = stroke * dpr;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#000";
    ctx.stroke();
  } else {
    ctx.closePath();
    ctx.fillStyle = "#000";
    ctx.fill();
  }
  ctx.restore();
}

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export const rgb = (r: number, g: number, b: number): Rgb => ({ r, g, b });

export function mix(a: Rgb, b: Rgb, t: number): Rgb {
  const k = Math.min(1, Math.max(0, t));
  return { r: a.r + (b.r - a.r) * k, g: a.g + (b.g - a.g) * k, b: a.b + (b.b - a.b) * k };
}

export function css(c: Rgb, alpha = 1): string {
  return `rgb(${Math.round(c.r)} ${Math.round(c.g)} ${Math.round(c.b)} / ${alpha.toFixed(3)})`;
}

/** Palette, sampled by eye from sea-worn props under warm light. */
export const COL = {
  lacquer: rgb(20, 15, 12),
  lacquerLit: rgb(74, 54, 38),
  wood: rgb(104, 62, 34),
  woodLit: rgb(150, 98, 56),
  brassDark: rgb(92, 66, 30),
  brass: rgb(170, 132, 66),
  brassLit: rgb(226, 186, 112),
  verdigris: rgb(78, 122, 100),
  verdigrisPale: rgb(122, 160, 132),
  well: rgb(12, 9, 7),
  ivory: rgb(222, 204, 164),
  ivoryEdge: rgb(150, 122, 82),
  ink: rgb(52, 36, 24),
  inkRed: rgb(128, 52, 34),
  iron: rgb(24, 26, 31),
  ironLit: rgb(84, 88, 96),
  leather: rgb(66, 40, 24),
  leatherLit: rgb(124, 84, 54),
};

/** Lambert from a box-frame normal, with the moon behind and right of the box (as in the still). */
export function lambert(n: { x: number; y: number; z: number }, yaw: number): number {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const nx = n.x * cy - n.y * sy;
  const ny = n.x * sy + n.y * cy;
  const L = { x: 0.56, y: -0.52, z: 0.64 };
  const len = Math.hypot(L.x, L.y, L.z);
  return Math.max(0, (nx * L.x + ny * L.y + n.z * L.z) / len);
}

/** Fine wood grain along u over a w x h rect (face coords). */
export function grain(s: Sheet, w: number, h: number, rng: Rng, base: Rgb, alpha: number): void {
  const { ctx } = s;
  const lines = Math.max(4, Math.round(h * 0.9));
  ctx.lineWidth = Math.max(0.35, h / lines) * 0.6;
  for (let i = 0; i < lines; i++) {
    const y = (i + rng()) * (h / lines);
    const k = rng();
    ctx.strokeStyle = css(k < 0.5 ? mix(base, rgb(0, 0, 0), 0.5) : mix(base, rgb(255, 220, 170), 0.25), alpha * (0.4 + rng() * 0.6));
    ctx.beginPath();
    ctx.moveTo(0, y);
    const segs = 6;
    for (let j = 1; j <= segs; j++) ctx.lineTo((w * j) / segs, y + (rng() - 0.5) * (h / lines) * 1.2);
    ctx.stroke();
  }
}

/** Chips in the lacquer near the edges of a w x h rect, showing the wood (and a light lip). */
export function chips(s: Sheet, w: number, h: number, rng: Rng, count: number, wood: Rgb): void {
  const { ctx } = s;
  for (let i = 0; i < count; i++) {
    const edge = Math.floor(rng() * 4);
    const along = rng();
    const size = (0.035 + rng() * 0.07) * Math.min(w, h * 3);
    const depth = size * (0.35 + rng() * 0.5);
    let cx = along * w;
    let cy = along * h;
    if (edge === 0) cy = depth * 0.4;
    else if (edge === 1) cy = h - depth * 0.4;
    else if (edge === 2) cx = depth * 0.4;
    else cx = w - depth * 0.4;
    ctx.beginPath();
    const n = 6;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const r = (0.55 + rng() * 0.45) * 0.5;
      const x = cx + Math.cos(a) * size * r;
      const y = cy + Math.sin(a) * depth * r;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = css(mix(wood, rgb(0, 0, 0), rng() * 0.35), 0.85);
    ctx.fill();
    ctx.strokeStyle = css(rgb(190, 150, 110), 0.25);
    ctx.lineWidth = 0.4;
    ctx.stroke();
  }
}

/** A brass plate (w x h) with dark edges, worn highlights and green in the corners and pits. */
export function brassPlate(s: Sheet, w: number, h: number, lit: number, rng: Rng, wear: number): void {
  const { ctx } = s;
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, css(mix(COL.brassDark, COL.brassLit, lit * 0.9)));
  g.addColorStop(0.55, css(mix(COL.brassDark, COL.brass, 0.4 + lit * 0.6)));
  g.addColorStop(1, css(COL.brassDark));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Verdigris in blotches.
  const blots = Math.round(3 + wear * 7);
  for (let i = 0; i < blots; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = (0.15 + rng() * 0.35) * Math.min(w, h);
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, css(rng() < 0.5 ? COL.verdigris : COL.verdigrisPale, 0.35 + wear * 0.45));
    rg.addColorStop(1, css(COL.verdigris, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
  }
  // Pits.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = css(COL.brassDark, 0.5);
    ctx.fillRect(rng() * w, rng() * h, 0.6, 0.6);
  }
  ctx.strokeStyle = css(rgb(30, 22, 12), 0.6);
  ctx.lineWidth = 0.6;
  ctx.strokeRect(0.3, 0.3, w - 0.6, h - 0.6);
}

/** Irregular low-alpha stains (foxing, water marks) inside a circle of radius r at the origin. */
export function stains(s: Sheet, r: number, rng: Rng, count: number): void {
  const { ctx } = s;
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * r * 0.95;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const rr = r * (0.04 + rng() * 0.22);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
    const brown = rng() < 0.7;
    g.addColorStop(0, css(brown ? rgb(120, 82, 44) : rgb(90, 70, 50), 0.1 + rng() * 0.16));
    g.addColorStop(0.7, css(rgb(120, 82, 44), 0.05));
    g.addColorStop(1, css(rgb(120, 82, 44), 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();
  }
}

export { createRng };
