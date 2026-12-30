/** What moves the resting shape (pure): a drip that gets heavy, the sheet that lets go, the curtain that comes down. */
import { clamp, smoothstep } from "../kit";
import { dripAt, hang, rim, type Drip, type LacquerScene } from "./layout";

/** A drip getting heavy: it swells, gives way, runs and hangs. Seconds from its start. */
export const RUN = { swell: 1.25, end: 4.6 } as const;

/** How far down it is (0..1) and how much fatter its end is (0..1). */
export function heavyDrip(t: number): { down: number; fat: number } {
  if (t <= 0) return { down: 0, fat: 0 };
  const swell = smoothstep(0, RUN.swell, t);
  const u = clamp((t - RUN.swell * 0.72) / (RUN.end - RUN.swell * 0.72), 0, 1);
  // Slow at first, then its own weight has it, then it runs dry and creeps.
  const down = u < 0.3 ? 1.9 * u * u : 1 - 0.829 * ((1 - u) / 0.7) ** 2.8;
  return { down: Math.min(1, down), fat: swell * (1 - 0.72 * smoothstep(RUN.swell, RUN.end, t)) };
}

/** A drop letting go of a drip's end: [lengthened by px, fatter by share]. `t` seconds, it falls at LET_GO. */
export const LET_GO = 0.62;
export function letGo(t: number, r: number): { longer: number; fat: number } {
  if (t < 0) return { longer: 0, fat: 0 };
  if (t < LET_GO) {
    const k = (t / LET_GO) ** 2;
    return { longer: r * 1.5 * k, fat: 0.4 * smoothstep(0, 0.8, t / LET_GO) };
  }
  // The thread snaps back, overshoots a little, hangs.
  const k = t - LET_GO;
  return { longer: r * 1.5 * Math.exp(-k * 7) * Math.cos(k * 15), fat: -0.22 * Math.exp(-k * 2.2) };
}

/** The sheet's way down (px), `t` seconds after it lost its hold: heavy, so it starts late and then does not stop. */
export const SLIDE_S = 1.25;
export function slideAt(t: number, h: number): number {
  const u = clamp(t / SLIDE_S, 0, 1);
  return (h + 130) * (u < 0.45 ? 1.235 * u * u : 0.25 + (u - 0.45) * 1.1115 + (u - 0.45) ** 2 * 0.4594);
}

/** The new curtain: where its front is (px), and the fingers that run ahead of it. */
export const CURTAIN_S = 2.9;
export function curtainAt(t: number, h: number): number {
  const u = clamp(t / CURTAIN_S, 0, 1);
  return -70 + (h + 210) * (0.62 * u + 0.38 * u * u);
}

export function curtainFingers(s: LacquerScene, t: number): Drip[] {
  const front = curtainAt(t, s.h);
  const unit = s.edge.unit;
  const right = s.phone ? s.w : s.edge.x1 + unit * 2;
  const n = Math.max(4, Math.round(right / (unit * 9.5)));
  const out: Drip[] = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [Math.sin(i * 12.9898 + 4.1) * 0.5 + 0.5, Math.sin(i * 78.233 + 1.3) * 0.5 + 0.5];
    const x = ((i + 0.5 + (a - 0.5) * 0.55) / n) * right;
    // Every finger has its own weight: the long ones are the fat ones.
    const ahead = unit * (2.2 + 9 * b * b) * smoothstep(0, 0.55, t / CURTAIN_S);
    out.push({ x, y0: front - unit * 3, tip: front + ahead, r: unit * (0.72 + 0.55 * b), neck: 0.62, bulb: 0.3 + 0.25 * a, lift: -1, lean: (a - 0.5) * unit * 0.5 });
  }
  return out;
}

/** The drips of the edge while the curtain comes down: each grows once the front has passed its root. */
export function grownDrips(drips: readonly Drip[], front: number, h: number): Drip[] {
  return drips.flatMap((d) => {
    const p = clamp((front - Math.max(0, d.y0)) / (h * 0.5), 0, 1);
    if (p <= 0) return [];
    return [{ ...d, r: d.r * Math.min(1, 0.3 + p * 2.4), tip: d.y0 + (d.tip - d.y0) * (1 - (1 - p) ** 2) }];
  });
}

/** What hangs near her thins out before the sheet could take it down over her. `limit`: how far right it may go. */
export function sheetDrips(drips: readonly Drip[], slide: number, limit: number, h: number): Drip[] {
  const gone = smoothstep(0, h * 0.13, slide);
  return drips.flatMap((d) => (d.x + d.r * 1.5 < limit ? [d] : gone < 0.96 ? [{ ...d, r: d.r * (1 - gone) }] : []));
}

const wave = (unit: number, x: number) => {
  const k = unit / 12;
  return 1 + 0.07 * Math.sin((x / k) * 0.0105 + 0.6) + 0.035 * Math.sin((x / k) * 0.031 + 2);
};

/** The sheet's upper end at x while it slides. */
export const sheetTop = (s: LacquerScene, slide: number, x: number): number => slide * wave(s.edge.unit, x) - 60;

/** What lies bare between the overhang and the pool of a phone, at x: from, to. */
export function windowOf(s: LacquerScene, slide: number, strip: number, x: number): [number, number] {
  const down = slide * wave(s.edge.unit, x);
  return [hang(s.edge, x) + down, rim({ ...s.edge, strip }, x) + down];
}

/** A phone: the pool comes up from below again, over the letters. Its rim. */
export function risingStrip(s: LacquerScene, t: number): number {
  const u = clamp((t - 0.35) / (CURTAIN_S - 0.6), 0, 1);
  const low = (s.quiet?.top ?? s.h) - 4;
  return low + (s.edge.strip - low) * (u < 1 ? u * u * (3 - 2 * u) : 1);
}

/** The curtain's lower end at x, fingers and all. */
export function curtainEnd(s: LacquerScene, front: number, fingers: readonly Drip[], x: number): number {
  const k = s.edge.unit / 12;
  let y = front + k * (11 * Math.sin((x / k) * 0.016 + 1) + 6 * Math.sin((x / k) * 0.041));
  for (const f of fingers) {
    if (Math.abs(x - f.x) > f.r * 1.6) continue;
    // Down from the front until the finger ends.
    let low = y;
    for (let at = f.tip + f.r * 1.6; at > y; at -= 2) {
      if (dripAt(f, x, at) < 0) {
        low = at;
        break;
      }
    }
    y = Math.max(y, low);
  }
  return y;
}
