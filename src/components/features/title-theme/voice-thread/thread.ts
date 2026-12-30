/** The thread's own movement (pure): a soft string between her name and his ear. It is pulled, plucked, and says things again. */

export interface Thread {
  /** Swing of every point, css px, and its speed. */
  off: Float64Array;
  speed: Float64Array;
}

export interface Pull {
  /** 0..1 along the thread, and how far it is held out there. */
  t: number;
  far: number;
  /** 0..1: only leaning, or held fast. */
  firm: number;
}

/** Of a swing, what is left each second. */
const LOSS = 1.5;

export const createThread = (n: number): Thread => ({ off: new Float64Array(n), speed: new Float64Array(n) });

/** A held string: straight to both ends, soft at the finger. */
export const heldShape = (at: number, t: number): number => (at <= t ? at / Math.max(t, 0.02) : (1 - at) / Math.max(1 - t, 0.02)) ** 1.35;

export function pluck(th: Thread, t: number, far: number, wide: number): void {
  const n = th.off.length;
  for (let i = 1; i < n - 1; i++) th.speed[i] += far * Math.exp(-(((i / (n - 1) - t) / wide) ** 2));
}

/** Moves on by `dt`; `mouth` is what is spoken into it at her end just now. True while it swings so that one sees it. */
export function moveThread(th: Thread, dt: number, pull: Pull | null, mouth: number | null): boolean {
  const { off, speed } = th;
  const n = off.length;
  const steps = Math.max(1, Math.ceil(dt / 0.004));
  const h = Math.min(dt, 0.05) / steps;
  // A wave takes about 0.8 s from end to end.
  const c2 = ((n - 1) / 0.8) ** 2;
  for (let step = 0; step < steps; step++) {
    if (mouth !== null) for (let i = 1; i <= 5; i++) off[i] += (mouth * (i / 5) - off[i]) * Math.min(1, h * 60);
    for (let i = 1; i < n - 1; i++) {
      const at = i / (n - 1);
      let a = c2 * (off[i - 1] - 2 * off[i] + off[i + 1]) - 22 * off[i] - (LOSS * 2 + 10 * Math.max(0, at - 0.82)) * speed[i];
      if (pull) {
        const w = pull.firm > 0.5 ? 34 : 7;
        a += pull.firm > 0.5 ? w * w * (pull.far * heldShape(at, pull.t) - off[i]) - 1.7 * w * speed[i] : w * w * (pull.far * Math.exp(-(((at - pull.t) / 0.16) ** 2)) - off[i]) - 1.8 * w * speed[i];
      }
      speed[i] += a * h;
    }
    for (let i = 1; i < n - 1; i++) off[i] += speed[i] * h;
  }
  let much = 0;
  for (let i = 0; i < n; i++) much = Math.max(much, Math.abs(off[i]) + Math.abs(speed[i]) * 0.05);
  if (much < 0.35 && !pull && mouth === null) {
    off.fill(0);
    speed.fill(0);
    return false;
  }
  return true;
}

/** What she makes of a movement: the same melody, upside down, calmer at the end, with a small trill of her own. */
export function answerTo(track: readonly number[], most: number): number[] {
  if (track.length < 3) return [];
  const mean = track.reduce((a, b) => a + b, 0) / track.length;
  const big = Math.max(6, ...track.map((v) => Math.abs(v - mean)));
  const n = Math.min(110, Math.max(36, Math.round(track.length * 1.25)));
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const at = t * (track.length - 1);
    const [a, b] = [track[Math.floor(at)], track[Math.min(track.length - 1, Math.ceil(at))]];
    const v = (a + (b - a) * (at % 1) - mean) / big;
    return most * Math.sin(Math.PI * Math.min(1, t * 6) * 0.5) * (1 - t ** 3) * (-0.8 * v + 0.34 * Math.sin(t * 38) * (0.4 + t));
  });
}
