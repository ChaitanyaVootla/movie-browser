/**
 * Drawing the sling-ring: the place inside (`interior.ts`), the ring of fire (a
 * thin wavering line in three passes plus the embers running round it), the
 * sparks (one stroke per heat bucket) and the point of light. Everything fiery
 * is drawn with additive light ("lighter"). Our own drawing; no studio art.
 */

import { wobble, type Portal, type PortalLook } from "./portal";
import { heatBucket, type SparkPool } from "./sparks";

export { drawInside, paintInterior, type Interior } from "./interior";

/** Traces the ring (or a part of it) from angle `from`, `sweep` rad in the spin direction. */
function traceRing(ctx: CanvasRenderingContext2D, p: Portal, radius: number, from: number, sweep: number, t: number, close: boolean): void {
  const steps = Math.max(6, Math.round(72 * (sweep / (Math.PI * 2))));
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const th = from + p.spin * sweep * (i / steps);
    const r = radius * wobble(th, t, p.a0);
    const x = p.x + Math.cos(th) * r;
    const y = p.y + Math.sin(th) * r;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  if (close) ctx.closePath();
}

function strokeFire(ctx: CanvasRenderingContext2D, h: number, scale: number): void {
  ctx.strokeStyle = `rgba(255,112,28,${0.24 * h})`;
  ctx.lineWidth = 14 * scale;
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,158,48,${0.6 * h})`;
  ctx.lineWidth = 3.6 * scale;
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,236,186,${0.9 * h})`;
  ctx.lineWidth = 1.3 * scale;
  ctx.stroke();
}

/** The ring's line of fire in three passes; during the spin-up a comet arc fading toward its tail. */
export function drawRing(ctx: CanvasRenderingContext2D, p: Portal, look: PortalLook, t: number, scale: number): void {
  if (look.radius < 0.5 || look.sweep <= 0) return;
  ctx.lineCap = "round";
  if (look.sweep >= Math.PI * 2 - 1e-3) {
    traceRing(ctx, p, look.radius, p.angle, Math.PI * 2, t, true);
    strokeFire(ctx, look.heat, scale);
    return;
  }
  // Four pieces from tail to head, each brighter.
  const piece = look.sweep / 4;
  const tail = look.head - p.spin * look.sweep;
  for (let k = 0; k < 4; k++) {
    traceRing(ctx, p, look.radius, tail + p.spin * piece * k, piece * 1.02, t, false);
    strokeFire(ctx, look.heat * (0.25 + 0.25 * k), scale);
  }
  // The running head: a hot bead.
  dot(ctx, p.x + Math.cos(look.head) * look.radius, p.y + Math.sin(look.head) * look.radius, 9 * scale, 0.9);
}

const EMBER_STYLE = [
  { color: "rgba(255,104,26,0.7)", width: 2.4 },
  { color: "rgba(255,172,62,0.85)", width: 1.9 },
  { color: "rgba(255,246,206,0.95)", width: 1.3 },
] as const;

/** The embers that run round the ring: an even, sparky rim (a closed ring only). */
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
