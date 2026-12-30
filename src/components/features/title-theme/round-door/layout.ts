/** Where the hill, the door and the path are on the hero. Pure. */
import { clamp, lerp, type Rect } from "../kit";
import { HEM_U } from "./outline";

export type Line = readonly (readonly [number, number])[];

export interface DoorScene {
  /** The canvas, in layer px. */
  width: number;
  height: number;
  /** The whole picture on it (it may stick out). */
  pic: Rect;
  /** The door's middle and radius (the stones start there). */
  x: number;
  y: number;
  r: number;
  /** The camera in door units, before the door (z towards us). */
  cam: readonly [number, number, number];
  /** The hill against the sky, left to right, layer px. */
  crest: Line;
  /** The hill's right side, top to bottom: [y, x]. Beyond it the still's own ground goes on. */
  side: Line;
  /** Flat stones from the door to the still's path: x, y, half width, half height. */
  slabs: readonly (readonly [number, number, number, number])[];
  /** The chimney: middle, where it stands, half its width. */
  stack: readonly [number, number, number];
  phone: boolean;
  ink: Rect | null;
  /** Lines of text on the hill: the grass steps back behind them. */
  rows: readonly Rect[];
  /** The hill comes out of the page's dark from the first x to the second. */
  dawn: readonly [number, number];
  /** It sinks into the page from the first y to the second. */
  foot: readonly [number, number];
}

/** The ring of stones ends here, in door radii. */
export const RING = 1.24;
const CAMERA = { x: 0.32, z: 5 };
export const MAX_ROWS = 8;

export function placeDoor(o: { width: number; height: number; pic: Rect; phone: boolean; size: number; ink: Rect | null; rows: readonly Rect[] }): DoorScene {
  const { width, height, pic, phone, ink } = o;
  const words = ink ? ink.left + ink.width : 0;
  const top = ink?.top ?? height * 0.5;
  const under = ink ? ink.top + ink.height : height * 0.6;
  const hem = pic.left + HEM_U * pic.width;
  const room = hem - words;
  const beside = !phone && room > 0.36 * height;
  let r: number;
  let x: number;
  let y: number;
  /** What stays free over the crest, in hero heights. */
  let sky = 0.07;
  if (phone) {
    // The picture's own block above the title: the door left of him, as big as it gets.
    const foot = Math.min(height, top);
    r = Math.min(0.15 * pic.width, foot * 0.335);
    x = Math.min(0.31 * width, hem - 1.75 * r);
    y = foot - 1.42 * r;
  } else if (beside) {
    r = clamp(room / lerp(2.35, 3.9, clamp((room - 200) / 380, 0, 1)), 0.13 * height, o.size * height);
    // Not in the middle: nearer to him, he is about to knock.
    x = words + 12 + RING * r + Math.max(0, room - 12 - 2 * RING * r) * 0.62;
    y = 0.585 * height;
    // A line of text that runs on to the door: it goes up the hill, above the line.
    const line = Math.min(...o.rows.filter((b) => b.left + b.width > x - RING * r - 12 && b.top + b.height > y - RING * r).map((b) => b.top));
    if (Number.isFinite(line)) {
      r = Math.min(r, (line - 12 - 0.03 * height) / (RING + 1.36));
      x = Math.max(words + 12 + RING * r, x - 0.15 * r);
      y = line - 12 - RING * r;
      sky = 0.03;
    }
  } else {
    // The title lies across him: the door goes into the hill above it.
    r = clamp((top - 14) / 3.05, 40, 0.2 * width);
    x = Math.min(0.31 * width, hem - 1.9 * r);
    y = top - 1.3 * r;
  }
  const right = beside ? Math.max(x + 1.42 * r, Math.min(hem - 0.1 * r, x + 1.8 * r)) : Math.min(hem - 0.05 * r, x + 1.9 * r);
  const lift = Math.min(1.74 * r, y - sky * height);
  // Under the title the hill is flat enough to stand on; it swells over the door and falls to his path.
  const over: [number, number][] = [
    [x + 0.05 * r, y - lift],
    [x + 0.85 * r, y - 0.93 * lift],
    [x + 1.4 * r, y - 0.55 * lift],
    [right, y + 0.1 * r],
    [right + 0.35 * r, y + 0.75 * r],
  ];
  const crest: [number, number][] = beside
    ? [
        [-30, under - 0.02 * height],
        [ink ? ink.left + ink.width * 0.55 : 0.2 * width, under - 0.012 * height],
        [Math.max(words - 0.1 * r, x - 2.5 * r), Math.min(under - 0.03 * height, y - 0.66 * r)],
        [x - 1.25 * r, y - 0.76 * lift],
        ...over,
      ]
    : [[-30, y - 0.6 * lift], [x - 1.2 * r, y - 0.82 * lift], ...over];
  const bottom = phone ? Math.min(height, top + 6) : height;
  const side: [number, number][] = [
    [y - 2 * r, right + 0.5 * r],
    [y + 0.1 * r, right + 0.12 * r],
    [y + 0.8 * r, right - 0.02 * r],
    [y + 1.3 * r, right - 0.2 * r],
    [Math.max(bottom + 30, y + 1.9 * r), right - 0.42 * r],
  ];
  // The step before the door, then stones towards the wizard's own path.
  const step = y + 1.13 * r;
  const goal: [number, number] = [right + 0.02 * r, Math.min(bottom - 0.1 * r, y + 1.52 * r)];
  const slabs = (
    [
      [x + 0.03 * r, step, 0.86 * r, 0.15 * r],
      [lerp(x, goal[0], 0.3), lerp(step, goal[1], 0.72), 0.36 * r, 0.085 * r],
      [lerp(x, goal[0], 0.62), lerp(step, goal[1], 0.78), 0.33 * r, 0.08 * r],
      [lerp(x, goal[0], 0.93), lerp(step, goal[1], 1.02), 0.34 * r, 0.085 * r],
    ] as const
  ).map((s) => [...s] as [number, number, number, number]);
  // The whole chimney shows: where the hill is too high for it, it stands further down the shoulder.
  const stackX = x + (lineAt(crest, x + 0.82 * r) - 0.42 * r < 6 ? 1.16 : 0.82) * r;
  return {
    width,
    height,
    pic,
    x,
    y,
    r,
    cam: [CAMERA.x, clamp((y - (pic.top + 0.26 * pic.height)) / r, 0.3, 0.72), CAMERA.z],
    crest,
    side,
    slabs,
    stack: [stackX, lineAt(crest, stackX) + 0.2 * r, 0.145 * r],
    phone,
    ink,
    // On tablets the title itself lies on the grass.
    rows: (beside || phone || !ink ? o.rows : [ink, ...o.rows]).slice(0, MAX_ROWS),
    dawn: beside ? [Math.min(0, words - 620), Math.max(words + 0.7 * r, x - 1.1 * r)] : [-0.5 * width, phone ? -0.1 * width : x - 1.2 * r],
    foot: phone ? [bottom - 0.62 * r, bottom - 4] : [height * 0.84, height],
  };
}

/** The line's y at x: smooth between its points (monotone cubic), level beyond them. */
export function lineAt(points: Line, x: number): number {
  const n = points.length;
  if (x <= points[0][0]) return points[0][1];
  if (x >= points[n - 1][0]) return points[n - 1][1];
  let i = 0;
  while (x > points[i + 1][0]) i++;
  const slope = (k: number) => (points[k + 1][1] - points[k][1]) / Math.max(1e-6, points[k + 1][0] - points[k][0]);
  const tangent = (k: number) => {
    if (k === 0) return slope(0);
    if (k === n - 1) return slope(n - 2);
    const [a, b] = [slope(k - 1), slope(k)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const h = points[i + 1][0] - points[i][0];
  const t = (x - points[i][0]) / h;
  const [t2, t3] = [t * t, t * t * t];
  return (2 * t3 - 3 * t2 + 1) * points[i][1] + (t3 - 2 * t2 + t) * h * tangent(i) + (3 * t2 - 2 * t3) * points[i + 1][1] + (t3 - t2) * h * tangent(i + 1);
}

/** How big a blade is that grows at y: far on the crest, near at the foot. */
export const nearness = (s: DoorScene, y: number): number => 0.56 + 0.26 * clamp((y - (s.y - 1.7 * s.r)) / (1.3 * s.r), 0, 1) + 0.95 * clamp((y - (s.y - 0.4 * s.r)) / (2.3 * s.r), 0, 1.15);

/** Below 1 = on one of the flat stones. */
export function onSlab(s: DoorScene, x: number, y: number): number {
  let near = 9;
  for (const [cx, cy, w, h] of s.slabs) near = Math.min(near, ((x - cx) / w) ** 2 + ((y - cy) / h) ** 2);
  return near;
}

/** Is there hill under this point? */
export const onHill = (s: DoorScene, x: number, y: number): boolean => y > lineAt(s.crest, x) - 0.1 * s.r && x < lineAt(s.side, y) + 0.1 * s.r && y < s.foot[1];

/** How much daylight the hill gets at a point: it comes out of the page's dark, sinks into it below, and steps back behind the text. */
export function litAt(s: DoorScene, x: number, y: number): number {
  const ramp = (from: number, to: number, v: number) => {
    const t = clamp((v - from) / (to - from), 0, 1);
    return t * t * (3 - 2 * t);
  };
  let text = 0;
  for (const b of s.rows) {
    const [u, v] = [Math.max(b.left - x, x - b.left - b.width, 0) * 0.7, Math.max(b.top - y, y - b.top - b.height, 0)];
    if (u > 34 || v > 34) continue;
    const d = Math.sqrt(u * u + v * v);
    text = Math.max(text, 1 - ramp(0, 34, d));
  }
  return (0.1 + 0.9 * ramp(s.dawn[0], s.dawn[1], x)) * (1 - 0.62 * text);
}
