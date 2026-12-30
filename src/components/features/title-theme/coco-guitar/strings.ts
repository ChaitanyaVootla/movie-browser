/** Six strings between bridge and nut: where they are on screen, what crosses them, how they ring. Pure. */
import type { Point } from "../kit";
import { BRIDGE, NUT } from "./guitar.glsl";

export interface Str {
  /** Ends on screen, px in the guitar's own canvas. */
  a: Point;
  b: Point;
  /** 0..1 how wide it swings now. */
  amp: number;
  /** Seconds until a strum reaches it (0 = nothing due). */
  due: number;
  phase: number;
}
/** Visible beat, Hz: far under the real pitch, low strings slower, so the eye can follow the swing. */
export const beat = (i: number): number => 9 + i * 1.7;
/** Low strings ring longer. */
export const ring = (i: number): number => 1.5 - i * 0.13;

/** Projects an object point as the lit-object camera does: `rot` = the kit's rotation(), `cam` its distance, `scale` px per unit. */
export function project(p: readonly [number, number, number], rot: readonly number[], cam: number, scale: number, centre: Point): Point {
  // The shader holds world to object column by column, so object to world reads the same numbers as rows.
  const x = rot[0] * p[0] + rot[1] * p[1] + rot[2] * p[2];
  const y = rot[3] * p[0] + rot[4] * p[1] + rot[5] * p[2];
  const z = rot[6] * p[0] + rot[7] * p[1] + rot[8] * p[2];
  const k = (cam / (cam - z)) * scale;
  return { x: centre.x + x * k, y: centre.y - y * k };
}
export function layStrings(rot: readonly number[], cam: number, scale: number, centre: Point): Str[] {
  return Array.from({ length: 6 }, (_, i) => {
    const u = i / 5 - 0.5;
    return {
      a: project([u * BRIDGE.width, BRIDGE.y, BRIDGE.z], rot, cam, scale, centre),
      b: project([u * NUT.width, NUT.y, NUT.z], rot, cam, scale, centre),
      amp: 0,
      due: 0,
      phase: 0,
    };
  });
}
/** Which side of the string a point is on (sign), and how far along it (0 = bridge, 1 = nut). */
export function sideOf(s: Str, p: Point): { side: number; along: number } {
  const dx = s.b.x - s.a.x;
  const dy = s.b.y - s.a.y;
  const len = Math.hypot(dx, dy) || 1;
  return { side: ((p.x - s.a.x) * dy - (p.y - s.a.y) * dx) / len, along: ((p.x - s.a.x) * dx + (p.y - s.a.y) * dy) / (len * len) };
}
/** Plucks every string the pointer crossed between two samples. Returns how many. */
export function crossed(strings: Str[], from: Point, to: Point, force: number): number {
  let n = 0;
  strings.forEach((s) => {
    const [p, q] = [sideOf(s, from), sideOf(s, to)];
    const along = (p.along + q.along) / 2;
    if (p.side * q.side < 0 && along > 0.02 && along < 0.98) {
      s.amp = Math.max(s.amp, force);
      s.phase = p.side > 0 ? 0 : Math.PI;
      n++;
    }
  });
  return n;
}
/** A slow downward strum: low string first. */
export function strum(strings: Str[], gap = 0.052): void {
  strings.forEach((s, i) => {
    s.due = 0.02 + i * gap;
  });
}
export function stepStrings(strings: Str[], dt: number): boolean {
  let moving = false;
  strings.forEach((s, i) => {
    if (s.due > 0) {
      s.due -= dt;
      moving = true;
      if (s.due <= 0) {
        s.due = 0;
        s.amp = 1;
        s.phase = 0;
      }
    }
    if (s.amp <= 0) return;
    s.phase += dt * beat(i) * Math.PI * 2;
    s.amp *= Math.exp(-dt / (ring(i) * 0.55));
    if (s.amp < 0.03) s.amp = 0;
    moving = true;
  });
  return moving;
}
/** Wound strings are bronze, plain ones grey: dark enough to show on white lacquer. */
const TONE = ["150,104,52", "158,114,62", "164,124,76", "168,160,150", "176,170,160", "184,178,168"];
/** Draws them: at rest a hair of light; ringing, the blurred belly the eye sees, with the string swinging in it. */
export function paintStrings(ctx: CanvasRenderingContext2D, strings: Str[], px: number): void {
  ctx.lineCap = "round";
  strings.forEach((s, i) => {
    const w = (1.05 - i * 0.09) * px;
    const [dx, dy] = [s.b.x - s.a.x, s.b.y - s.a.y];
    const len = Math.hypot(dx, dy) || 1;
    const [nx, ny] = [-dy / len, dx / len];
    const mid = { x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2 };
    const swing = s.amp * (2.9 - i * 0.16) * px;
    const line = (off: number, width: number, colour: string) => {
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(s.a.x, s.a.y);
      ctx.quadraticCurveTo(mid.x + nx * off * 2, mid.y + ny * off * 2, s.b.x, s.b.y);
      ctx.stroke();
    };
    line(0.7 * px, w, "rgba(20,14,22,0.5)"); // its shadow on the top
    if (swing > 0.15) {
      ctx.fillStyle = `rgba(${TONE[i]},${(0.2 + 0.14 * s.amp).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(s.a.x, s.a.y);
      ctx.quadraticCurveTo(mid.x + nx * swing * 2, mid.y + ny * swing * 2, s.b.x, s.b.y);
      ctx.quadraticCurveTo(mid.x - nx * swing * 2, mid.y - ny * swing * 2, s.a.x, s.a.y);
      ctx.fill();
    }
    line(Math.sin(s.phase) * swing, w * 0.8, `rgba(${TONE[i]},${(0.78 - 0.3 * s.amp).toFixed(3)})`);
  });
}
