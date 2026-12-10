/**
 * Drawing the sling-ring: the cold place inside (painted once into two small
 * textures, then drawn clipped to the ring each frame), the ring of fire (a
 * thin wavering line in three passes plus the embers running round it), the
 * sparks (one stroke per heat bucket) and the point of light. Everything fiery
 * is drawn with additive light ("lighter"). Our own drawing; no studio art.
 */

import type { Rng } from "../kit/rng";
import { wobble, type Portal, type PortalLook } from "./portal";
import { heatBucket, type SparkPool } from "./sparks";

export interface Interior {
  /** Sky and snowy mountains, circular, soft-edged. */
  far: HTMLCanvasElement;
  /** Falling snow and mist, tileable. */
  snow: HTMLCanvasElement;
}

const TEX = 256;

function canvasOf(w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } | null {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  return g ? { c, g } : null;
}

/** A jagged ridge across the texture (seeded). */
function ridge(g: CanvasRenderingContext2D, rng: Rng, base: number, height: number, peaks: number): number[] {
  const ys: number[] = [];
  const n = 48;
  let h = 0;
  const peakAt = Array.from({ length: peaks }, () => rng() * TEX);
  for (let i = 0; i <= n; i++) {
    const x = (i / n) * TEX;
    let lift = 0;
    for (const p of peakAt) lift = Math.max(lift, 1 - Math.abs(x - p) / (TEX * (0.16 + rng() * 0.02)));
    h += (rng() - 0.5) * 3;
    h *= 0.8;
    ys.push(base - lift * height + h);
  }
  g.beginPath();
  g.moveTo(0, TEX);
  ys.forEach((y, i) => g.lineTo((i / n) * TEX, y));
  g.lineTo(TEX, TEX);
  g.closePath();
  return ys;
}

/** Paints the inside once: a pale, cold, snowy place seen through the ring. */
export function paintInterior(rng: Rng): Interior | null {
  const far = canvasOf(TEX, TEX);
  const snow = canvasOf(TEX, TEX);
  if (!far || !snow) return null;
  const g = far.g;
  const sky = g.createLinearGradient(0, 0, 0, TEX);
  sky.addColorStop(0, "rgb(150,182,226)");
  sky.addColorStop(0.45, "rgb(214,229,246)");
  sky.addColorStop(1, "rgb(236,243,252)");
  g.fillStyle = sky;
  g.fillRect(0, 0, TEX, TEX);
  // A low cold sun behind the peaks.
  const sun = g.createRadialGradient(TEX * 0.62, TEX * 0.42, 0, TEX * 0.62, TEX * 0.42, TEX * 0.4);
  sun.addColorStop(0, "rgba(255,255,255,0.95)");
  sun.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = sun;
  g.fillRect(0, 0, TEX, TEX);
  g.filter = "blur(2.6px)";
  // Far range: pale blue, its snow lit.
  ridge(g, rng, TEX * 0.6, TEX * 0.22, 3);
  g.fillStyle = "rgb(184,205,234)";
  g.fill();
  // Near range: deeper blue-grey with a bright snow crest.
  const ys = ridge(g, rng, TEX * 0.76, TEX * 0.26, 2);
  const near = g.createLinearGradient(0, TEX * 0.5, 0, TEX);
  near.addColorStop(0, "rgb(146,172,212)");
  near.addColorStop(1, "rgb(196,214,240)");
  g.fillStyle = near;
  g.fill();
  g.strokeStyle = "rgba(255,255,255,0.75)";
  g.lineWidth = 2.5;
  g.beginPath();
  ys.forEach((y, i) => (i ? g.lineTo((i / 48) * TEX, y + 1.5) : g.moveTo(0, y + 1.5)));
  g.stroke();
  g.filter = "none";
  // Depth: the place falls away into a cold blue rim inside the ring.
  const rim = g.createRadialGradient(TEX / 2, TEX / 2, TEX * 0.18, TEX / 2, TEX / 2, TEX / 2);
  rim.addColorStop(0, "rgba(40,70,130,0)");
  rim.addColorStop(0.7, "rgba(40,70,130,0.18)");
  rim.addColorStop(0.95, "rgba(30,55,110,0.6)");
  g.fillStyle = rim;
  g.fillRect(0, 0, TEX, TEX);
  // Soft circular edge: the ring's fire hides the rim.
  g.globalCompositeOperation = "destination-in";
  const mask = g.createRadialGradient(TEX / 2, TEX / 2, TEX * 0.3, TEX / 2, TEX / 2, TEX / 2);
  mask.addColorStop(0, "rgba(0,0,0,1)");
  mask.addColorStop(0.82, "rgba(0,0,0,0.92)");
  mask.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = mask;
  g.fillRect(0, 0, TEX, TEX);
  g.globalCompositeOperation = "source-over";

  // Snow and mist, tileable (flakes near an edge are drawn again across it).
  const s = snow.g;
  const mist = s.createLinearGradient(0, 0, 0, TEX);
  mist.addColorStop(0, "rgba(255,255,255,0)");
  mist.addColorStop(0.5, "rgba(255,255,255,0.22)");
  mist.addColorStop(1, "rgba(255,255,255,0)");
  s.fillStyle = mist;
  s.fillRect(0, TEX * 0.25, TEX, TEX * 0.5);
  for (let k = 0; k < 70; k++) {
    const x = rng() * TEX;
    const y = rng() * TEX;
    const r = 1.4 + rng() * 3.4;
    const a = 0.45 + rng() * 0.5;
    for (const dx of [-TEX, 0, TEX]) {
      for (const dy of [-TEX, 0, TEX]) {
        const fx = x + dx;
        const fy = y + dy;
        if (fx < -r || fy < -r || fx > TEX + r || fy > TEX + r) continue;
        const f = s.createRadialGradient(fx, fy, 0, fx, fy, r);
        f.addColorStop(0, `rgba(255,255,255,${a})`);
        f.addColorStop(1, "rgba(255,255,255,0)");
        s.fillStyle = f;
        s.fillRect(fx - r, fy - r, r * 2, r * 2);
      }
    }
  }
  return { far: far.c, snow: snow.c };
}

/** The inside, clipped to the ring: the far place drifting a little, snow falling through it. */
export function drawInside(ctx: CanvasRenderingContext2D, tex: Interior, p: Portal, look: PortalLook, t: number): void {
  const A = look.radius * look.aperture * 0.97;
  if (A < 1.5) return;
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, A, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = Math.min(1, look.aperture * 1.2) * 0.86;
  const S = A * 2.2;
  const dx = Math.sin(t * 0.21 + p.a0) * A * 0.05;
  const dy = Math.cos(t * 0.17 + p.a0) * A * 0.03;
  ctx.drawImage(tex.far, p.x - S / 2 + dx, p.y - S / 2 + dy, S, S);
  // Snow: the tile scrolled down and a little sideways, drawn 2x2 to wrap.
  const T = A * 1.6;
  const ox = (((t * 0.05 + p.a0) % 1) + 1) % 1;
  const oy = (t * 0.11) % 1;
  const x0 = p.x - A - ox * T;
  const y0 = p.y - A - T + oy * T;
  ctx.globalAlpha *= 0.85;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) ctx.drawImage(tex.snow, x0 + i * T, y0 + j * T, T, T);
  ctx.restore();
}

/** The ring's wavering line of fire (the swept part during the arc), in three passes. */
export function drawRing(ctx: CanvasRenderingContext2D, p: Portal, look: PortalLook, t: number, scale: number): void {
  if (look.radius < 0.5 || look.sweep <= 0) return;
  const full = look.sweep >= Math.PI * 2 - 1e-3;
  const steps = Math.max(12, Math.round(72 * (look.sweep / (Math.PI * 2))));
  const start = full ? p.angle : p.a0;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const th = start + p.spin * look.sweep * (i / steps);
    const r = look.radius * wobble(th, t, p.a0);
    const x = p.x + Math.cos(th) * r;
    const y = p.y + Math.sin(th) * r;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  if (full) ctx.closePath();
  const h = look.heat;
  ctx.lineCap = "round";
  ctx.strokeStyle = `rgba(255,112,28,${0.24 * h})`;
  ctx.lineWidth = 14 * scale;
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,158,48,${0.6 * h})`;
  ctx.lineWidth = 3.6 * scale;
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,236,186,${0.9 * h})`;
  ctx.lineWidth = 1.3 * scale;
  ctx.stroke();
  if (!full) {
    // The running tip of the arc: a hot bead.
    const th = p.a0 + p.spin * look.sweep;
    const x = p.x + Math.cos(th) * look.radius;
    const y = p.y + Math.sin(th) * look.radius;
    dot(ctx, x, y, 9 * scale, 0.9);
  }
}

const EMBER_STYLE = [
  { color: "rgba(255,104,26,0.7)", width: 2.4 },
  { color: "rgba(255,172,62,0.85)", width: 1.9 },
  { color: "rgba(255,246,206,0.95)", width: 1.3 },
] as const;

/** The embers that run round the ring and make its edge uneven (a closed ring only). */
export function drawEmbers(ctx: CanvasRenderingContext2D, p: Portal, look: PortalLook, t: number, scale: number): void {
  if (look.radius < 3 || look.sweep < Math.PI * 2 - 1e-3) return;
  const ccw = p.spin < 0;
  for (let b = 0; b < 3; b++) {
    ctx.beginPath();
    for (const e of p.embers) {
      if (e.heat !== b) continue;
      const head = e.phi + p.angle * e.speed;
      const r = look.radius * (1 + e.dr) * wobble(head, t, p.a0);
      const tail = head - p.spin * e.len;
      ctx.moveTo(p.x + Math.cos(tail) * r, p.y + Math.sin(tail) * r);
      ctx.arc(p.x, p.y, r, tail, head, ccw);
    }
    ctx.strokeStyle = EMBER_STYLE[b].color;
    ctx.lineWidth = EMBER_STYLE[b].width * scale * (0.6 + 0.4 * look.heat);
    ctx.stroke();
  }
}

const SPARK_STYLE = [
  { color: "rgba(255,250,222,0.95)", width: 1.9 },
  { color: "rgba(255,204,96,0.9)", width: 1.7 },
  { color: "rgba(255,138,40,0.75)", width: 1.45 },
  { color: "rgba(214,72,24,0.45)", width: 1.2 },
] as const;

/** Streak length, s of travel. */
export const STREAK_S = 0.045;

/** Every spark as a short streak, one stroke per heat bucket. */
export function drawSparks(ctx: CanvasRenderingContext2D, pool: SparkPool, scale: number): void {
  if (pool.n === 0) return;
  ctx.lineCap = "round";
  for (let b = 0; b < 4; b++) {
    ctx.beginPath();
    let any = false;
    for (let i = 0; i < pool.n; i++) {
      if (heatBucket(pool.age[i] / pool.life[i]) !== b) continue;
      const x = pool.x[i];
      const y = pool.y[i];
      let tx = pool.vx[i] * STREAK_S;
      let ty = pool.vy[i] * STREAK_S;
      const len = Math.hypot(tx, ty);
      if (len > 22) {
        tx *= 22 / len;
        ty *= 22 / len;
      } else if (len < 2) {
        tx = tx >= 0 ? 1.5 : -1.5;
      }
      ctx.moveTo(x - tx, y - ty);
      ctx.lineTo(x, y);
      any = true;
    }
    if (!any) continue;
    ctx.strokeStyle = SPARK_STYLE[b].color;
    ctx.lineWidth = SPARK_STYLE[b].width * scale;
    ctx.stroke();
  }
}

/** A soft hot point of light. */
export function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  if (a <= 0.01 || r < 0.5) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(255,252,236,${a})`);
  g.addColorStop(0.35, `rgba(255,190,90,${a * 0.6})`);
  g.addColorStop(1, "rgba(255,110,30,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
