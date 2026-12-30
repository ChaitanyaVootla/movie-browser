/** The ink on the paper: signs that stay and strokes that the paper drinks. Painted grey (how wet) into red, the seal into green. */
import { smoothstep } from "../kit/geometry";
import type { Stroke } from "./signs";

export interface Mark {
  /** css px: x, y, half width. */
  points: [number, number, number][];
  /** Seconds after `born` until the brush starts and how long it writes. */
  after: number;
  writes: number;
  born: number;
  /** Seconds until it is drunk; Infinity = it stays. */
  life: number;
  red?: boolean;
  /** 1 = a dry, quick brush: its hairs leave lines. */
  dry?: number;
  /** Which place in the columns it belongs to. */
  home?: number;
  /** The one of a click. */
  great?: boolean;
}

/** How long the paper takes to drink a stroke. */
const DRINK = 1.5;

export const levelOf = (m: Mark, now: number): number => (m.life === Infinity ? 1 : 1 - smoothstep(m.life - DRINK, m.life, now - m.born));

export function marksOf(strokes: readonly Stroke[], x: number, y: number, size: number, turn: number, how: Omit<Mark, "points" | "after" | "writes">, after = 0, pace = 1): Mark[] {
  const [c, s] = [Math.cos(turn) * size, Math.sin(turn) * size];
  let at = after;
  return strokes.map((stroke) => {
    const writes = stroke.length * 0.0085 * pace;
    const mark: Mark = { ...how, points: stroke.map(([px, py, w]) => [x + px * c - py * s, y + px * s + py * c, w * size]), after: at, writes };
    at += writes + 0.035 * pace;
    return mark;
  });
}

const HAIRS = [-0.82, -0.5, -0.2, 0.1, 0.42, 0.78];

export function line(c: CanvasRenderingContext2D, m: Pick<Mark, "points" | "dry">, share: number): void {
  const { points } = m;
  const last = (points.length - 1) * share;
  const dry = m.dry ?? 0;
  if (points.length === 1) {
    c.beginPath();
    c.arc(points[0][0], points[0][1], points[0][2] * Math.min(1, share * 1.4), 0, 7);
    c.fill();
    return;
  }
  for (let i = 0; i < last; i++) {
    const t = Math.min(1, last - i);
    const [a, b] = [points[i], points[i + 1]];
    const [x, y, w] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const far = i / points.length;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    const split = dry * smoothstep(0.25, 0.75, far);
    if (split < 0.12) {
      c.lineWidth = a[2] + w;
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.lineTo(x, y);
      c.stroke();
      continue;
    }
    HAIRS.forEach((h, k) => {
      // Some hairs run dry before the others.
      if (((k * 0.37 + 0.13) % 1) * 1.25 + 0.3 < split * far) return;
      c.lineWidth = Math.max(0.8, w * (0.66 - 0.26 * split));
      c.beginPath();
      c.moveTo(a[0] + nx * a[2] * h, a[1] + ny * a[2] * h);
      c.lineTo(x + nx * w * h, y + ny * w * h);
      c.stroke();
    });
  }
}

export function paintInk(c: CanvasRenderingContext2D, marks: readonly Mark[], now: number, scale: number, top: number): void {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = "source-over";
  c.fillStyle = "#000";
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  c.setTransform(scale, 0, 0, scale, 0, -top * scale);
  // The wetter one wins: strokes that cross do not add up.
  c.globalCompositeOperation = "lighten";
  c.lineCap = "round";
  for (const m of marks) {
    const share = Math.min(1, (now - m.born - m.after) / Math.max(0.01, m.writes));
    if (share <= 0) continue;
    const v = Math.round(levelOf(m, now) * 255);
    c.strokeStyle = c.fillStyle = m.red ? `rgb(0,${v},0)` : `rgb(${v},0,0)`;
    line(c, m, share);
  }
}

/** Ink on the letters: it lies on them for a moment and runs off, the oldest first. */
export interface Wet {
  points: [x: number, y: number, w: number, at: number][];
  dry: number;
}

const RUNS = [0.55, 1.15] as const;

export const isOff = (w: Wet, now: number): boolean => w.points.every((p) => now - p[3] >= RUNS[1]);

export function paintWet(c: CanvasRenderingContext2D, wet: readonly Wet[], now: number): void {
  c.lineCap = "round";
  for (const s of wet) {
    const points = s.points.map(([x, y, w, at]) => {
      const gone = smoothstep(RUNS[0], RUNS[1], now - at);
      return [x, y + gone * 9, w * (1 - gone)] as [number, number, number];
    }).filter((p) => p[2] > 0.5);
    if (!points.length) continue;
    c.strokeStyle = c.fillStyle = "#131019";
    line(c, { points, dry: s.dry }, 1);
    // The light on wet ink.
    c.strokeStyle = "rgba(150,165,205,.5)";
    c.beginPath();
    points.forEach((p, i) => (i ? c.lineTo(p[0] - p[2] * 0.3, p[1] - p[2] * 0.45) : c.moveTo(p[0] - p[2] * 0.3, p[1] - p[2] * 0.45)));
    c.lineWidth = 1.6;
    if (points.length > 1 && s.dry < 0.5) c.stroke();
  }
}
