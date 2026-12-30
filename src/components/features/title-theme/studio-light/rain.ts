/** A shower one person wide: it falls only on the pointer, and hurries after it when it moves. */
import { stepSpring, type LogoLedge, type Point, type Rect, type Spring } from "../kit";

/** Something the rain lands on (or must not cross): px, `y` = its top. */
export interface Shelter {
  from: number;
  to: number;
  y: number;
}
interface Drop {
  x: number;
  y: number;
  /** Where it ends; decided when it leaves the cloud. */
  end: number;
  v: number;
  on: boolean;
}
export interface Rain {
  column: Spring;
  drops: Drop[];
  splashes: { x: number; y: number; t: number }[];
  /** Seconds since the pointer last moved; past DRY the tap is closed. */
  dry: number;
}
/** How long it keeps raining on someone who stands still. */
export const DRY = 5;
const LONG = 19;

export const createRain = (n: number): Rain => ({ column: { x: NaN, v: 0 }, drops: Array.from({ length: n }, () => ({ x: 0, y: 0, end: 0, v: 0, on: false })), splashes: [], dry: DRY });

/** Letter tops as shelters, a dozen px at a time, and every other text or face from its top. */
export function sheltersOf(ledge: LogoLedge, others: Rect[]): Shelter[] {
  const out = others.map((r) => ({ from: r.left - 5, to: r.left + r.width + 5, y: r.top - 2 }));
  const { ink, tops } = ledge;
  if (!ink) return out;
  if (!tops) return [...out, { from: ink.left, to: ink.left + ink.width, y: ink.top }];
  for (let i = 0; i < tops.length; i += 12) {
    const top = Math.min(...tops.subarray(i, i + 12));
    if (Number.isFinite(top) && top < ink.height) out.push({ from: ink.left + i - 2, to: ink.left + Math.min(i + 12, tops.length) + 2, y: ink.top + top });
  }
  return out;
}
/** Where a drop at `x` lands: the highest thing under it. */
export const groundAt = (shelters: readonly Shelter[], x: number, height: number): number => shelters.reduce((y, s) => (x > s.from && x < s.to ? Math.min(y, s.y) : y), height);

/** One step; true while a drop is in the air. `half` = half the shower's width. */
export function stepRain(r: Rain, dt: number, at: Point | null, half: number, height: number, shelters: readonly Shelter[], rng: () => number): boolean {
  r.dry += dt;
  const open = at !== null && r.dry < DRY;
  if (at) {
    if (Number.isNaN(r.column.x)) r.column.x = at.x;
    // Someone up there turns a wheel: late, too far, and back.
    stepSpring(r.column, at.x, dt, 0.8, 0.62);
  }
  let any = false;
  for (const d of r.drops) {
    if (!d.on) {
      if (!open || rng() > dt * 7) continue;
      const off = (rng() + rng() - 1) * half;
      d.x = r.column.x + off;
      const ground = groundAt(shelters, d.x, height);
      // What falls on the pointer stops there.
      d.end = Math.abs(d.x - at.x) < 7 && at.y > 10 ? Math.min(ground, at.y) : ground;
      d.y = -LONG * rng() * 3;
      d.v = 640 + 260 * rng();
      d.on = true;
    }
    d.y += d.v * dt;
    any = true;
    if (d.y < d.end) continue;
    d.on = false;
    if (d.end < height - 2) r.splashes.push({ x: d.x, y: d.end, t: 0 });
  }
  for (let i = r.splashes.length - 1; i >= 0; i--) if ((r.splashes[i].t += dt) > 0.22) r.splashes.splice(i, 1);
  return any || open || r.splashes.length > 0;
}
/** Two strokes for all of it: the streaks, then the splashes. `left` = the canvas's own place. */
export function paintRain(c: CanvasRenderingContext2D, r: Rain, left: number, w: number, h: number): void {
  c.clearRect(0, 0, w, h);
  c.lineCap = "round";
  // Before the bright sky a drop is a dark line with a light edge.
  c.strokeStyle = "rgba(38,58,104,0.34)";
  c.lineWidth = 1;
  c.beginPath();
  for (const d of r.drops) {
    if (!d.on || d.y < 0) continue;
    c.moveTo(d.x - left + 1, Math.max(0, d.y - LONG));
    c.lineTo(d.x - left + 1, Math.min(d.y, d.end));
  }
  c.stroke();
  c.strokeStyle = "rgba(230,240,250,0.7)";
  c.lineWidth = 1.1;
  c.beginPath();
  for (const d of r.drops) {
    if (!d.on || d.y < 0) continue;
    c.moveTo(d.x - left, Math.max(0, d.y - LONG));
    c.lineTo(d.x - left, Math.min(d.y, d.end));
  }
  c.stroke();
  c.strokeStyle = "rgba(232,242,252,0.72)";
  c.lineWidth = 1;
  c.beginPath();
  for (const s of r.splashes) {
    const k = s.t / 0.22;
    const [x, y, o] = [s.x - left, s.y - 7 * k * (1.5 - k), 1.5 + 5 * k];
    c.moveTo(x - o, y);
    c.lineTo(x - o - 1.2, y - 1.4 + 3 * k);
    c.moveTo(x + o, y);
    c.lineTo(x + o + 1.2, y - 1.4 + 3 * k);
  }
  c.stroke();
}
