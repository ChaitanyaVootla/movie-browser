/** Where the cables hang: pure numbers from the measured hero. Layer px, y down. */
import { clamp, type Point, type Rect } from "../kit";

export interface Veil {
  left: number;
  bottom: number;
  /** How far above the picture's foot the lower fade ends. */
  lift: number;
}
export interface CableSpec {
  curve: readonly [Point, Point, Point, Point];
  /** Thickness (px). */
  d: number;
  /** 0 = in front of the title, 1 = back by the figures (hazier, smaller in depth). */
  deep: number;
  /** Which of the two broken ends it has, turned by `roll`. */
  body: 0 | 1;
  roll: number;
}
export interface Room {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect;
  /** The two helmets in the picture. */
  faces: readonly Rect[];
  size: number;
}

/** Out of sight above the hero. */
const ABOVE = -74;
/** The page's bar over the hero's top on wide windows. */
const BAR = 64;

const right = (r: Rect) => r.left + r.width;
const foot = (r: Rect) => r.top + r.height;

/** Stretches from 0 to `end` that no head covers. */
function free(faces: readonly Rect[], end: number): [number, number][] {
  const out: [number, number][] = [];
  let from = 0;
  for (const f of [...faces].sort((a, b) => a.left - b.left)) {
    if (right(f) <= from) continue;
    if (f.left >= end) break;
    if (f.left > from) out.push([from, f.left]);
    from = right(f);
  }
  if (from < end) out.push([from, end]);
  return out;
}

/** Where a head stands right at the title's end: how far left of it the cable must stay (null = there is room beside the title). */
function crowded({ ink, faces, phone }: Room): number | null {
  if (phone) return null;
  const inkR = right(ink);
  const head = faces.filter((f) => right(f) > inkR && f.left < inkR + 78 && foot(f) > ink.top - 60).sort((a, b) => a.left - b.left)[0];
  return head ? head.left : null;
}

/** Thickness and end of the cable over the title's last letters, for a crowded title. */
function perch(room: Room, wall: number) {
  const d = clamp(room.ink.height * 0.42, 25, 44) * room.size;
  return { d, x: Math.min(right(room.ink) - 0.6 * d, wall - 1.9 * d), y: room.ink.top - 1.02 * d };
}

/** Beside the title's last letter, hooked towards it. */
function beside(room: Room): CableSpec {
  const { width, ink, faces, phone, size } = room;
  const inkR = right(ink);
  const head = crowded(room);
  if (head !== null) {
    const { d, x, y } = perch(room, head);
    const down = y - ABOVE;
    return { curve: [{ x: x - 0.5 * d, y: ABOVE }, { x: x - 0.1 * d, y: ABOVE + down * 0.36 }, { x: x + 0.25 * d, y: ABOVE + down * 0.72 }, { x, y }], d, deep: 0, body: 0, roll: 0 };
  }
  const next = Math.min(width + 30, ...faces.filter((f) => f.left > inkR).map((f) => f.left));
  const d = clamp(Math.min(ink.height * 0.5, (next - inkR) * 0.5), 25, 54) * size;
  // Its strands spread 1.6 thicknesses to that side.
  const end = { x: Math.min(inkR + d * (phone ? 0.95 : 0.85), next - 1.6 * d), y: ink.top + ink.height * (phone ? 0.3 : 0.42) };
  const far = Math.min(end.x + 1.2 * d, next - 1.46 * d);
  const down = end.y - ABOVE;
  // It leans in from the right where no head stands in the way up there.
  const wall = faces.some((f) => f.left > inkR && f.left < far + 5 * d && f.top < BAR);
  const lean = wall || phone ? 0.1 : 2.6;
  return {
    curve: [
      { x: far + lean * d, y: ABOVE },
      { x: far + (0.1 + 0.26 * lean) * d, y: ABOVE + down * 0.34 },
      { x: far + (wall || phone ? 0.3 : 0.1) * d, y: ABOVE + down * 0.72 },
      end,
    ],
    d,
    deep: 0,
    body: 0,
    roll: 0,
  };
}

/** Over the title: comes in from the left and holds itself out above the letters. */
function over(room: Room): CableSpec {
  const { ink, faces, phone, size, width } = room;
  if (phone) {
    // Down through the widest gap between the heads.
    const gap = free(faces, width).filter(([a, b]) => a > 0 && b < width).sort((a, b) => b[1] - b[0] - a[1] + a[0])[0] ?? [width * 0.38, width * 0.52];
    const x = (gap[0] + gap[1]) / 2;
    const d = clamp((gap[1] - gap[0]) * 0.32, 19, 25) * size;
    const y = ink.top - 1.05 * d;
    return { curve: [{ x: x + d * 0.5, y: ABOVE }, { x: x + d * 0.7, y: 10 }, { x: x - d * 0.95, y: y * 0.62 }, { x: x + d * 0.1, y }], d, deep: 0.25, body: 1, roll: 0.5 };
  }
  const d = clamp(ink.height * 0.44, 25, 47) * size;
  const end = { x: ink.left + ink.width * 0.5, y: ink.top - Math.max(1.02 * d, Math.min(1.45 * d, (ink.top - BAR) * 0.36)) };
  const gaps = free(faces.filter((f) => foot(f) > BAR && f.top < ink.top), right(ink)).filter(([a, b]) => b - a > 3.6 * d);
  const reach = ([a, b]: readonly [number, number]) => Math.max(a + 1.7 * d, Math.min(end.x, b - (b < right(ink) ? 1.9 : 0) * d));
  const best = gaps.sort((a, b) => Math.abs(reach(a) - end.x) - Math.abs(reach(b) - end.x))[0];
  if (best) end.x = reach(best);
  const head = crowded(room);
  if (head !== null) end.x = Math.min(end.x, perch(room, head).x - 3.6 * d);
  const down = end.y - ABOVE;
  const span = Math.min(down * 1.02, end.x - Math.max(24, ink.left * 0.7));
  const x = end.x - span;
  return {
    curve: [{ x, y: ABOVE }, { x: x + span * 0.02, y: ABOVE + down * 0.62 }, { x: x + span * 0.48, y: end.y - down * 0.03 }, end],
    d,
    deep: 0.1,
    body: 1,
    roll: 0,
  };
}

/** Further back, between the two figures. */
function between({ width, height, faces, phone, size, ink }: Room): CableSpec | null {
  if (phone || faces.length < 2) return null;
  const [a, b] = faces[0].left < faces[1].left ? faces : [faces[1], faces[0]];
  const [l, r] = [Math.max(right(a), right(ink) + 120), Math.min(b.left, width)];
  if (r - l < 180) return null;
  const d = clamp((r - l) * 0.135, 26, 40) * size;
  const x = l + (r - l) * 0.46;
  const y = height * 0.33;
  return { curve: [{ x: x + 1.6 * d, y: ABOVE }, { x: x + 1.9 * d, y: y * 0.3 }, { x: x - 1.5 * d, y: y * 0.55 }, { x: x - 0.2 * d, y }], d, deep: 1, body: 0, roll: 2.5 };
}

export function hang(room: Room): CableSpec[] {
  return [beside(room), over(room), between(room)].filter((c): c is CableSpec => c !== null);
}
