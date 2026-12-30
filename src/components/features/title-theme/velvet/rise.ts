/** Pure: the third go. The footlights sink, a held breath, the curtain rises, stands open, comes down, bounces once at its hem. */
export const UP = { hush: 0.75, up: 2.45, fall: 5.55, floor: 6.05, still: 6.42, end: 7.4 };

const ease = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

export interface Rise {
  /** 0 = hangs, 1 = open. */
  lift: number;
  /** How bright the footlights are. */
  foot: number;
  /** The night behind: stars that twinkle, the falling one. */
  night: number;
}
export function riseAt(t: number): Rise {
  let lift = 0;
  if (t > UP.hush && t < UP.up) {
    const p = (t - UP.hush) / (UP.up - UP.hush);
    // Heavy to start with, then it runs, and it settles slowly under the arch.
    lift = p < 0.12 ? 0.6 * p * p : 1 - Math.pow(1 - ease((p - 0.02) / 0.98), 1.25);
  } else if (t >= UP.up && t < UP.fall) lift = 1 + 0.012 * Math.sin((t - UP.up) * 5) * Math.exp(-(t - UP.up) * 1.6);
  else if (t >= UP.fall && t < UP.floor) {
    const p = (t - UP.fall) / (UP.floor - UP.fall);
    lift = 1 - p * p * (0.9 + 0.1 * p);
  } else if (t >= UP.floor && t < UP.still) {
    const p = (t - UP.floor) / (UP.still - UP.floor);
    lift = 0.05 * 4 * p * (1 - p);
  }
  return { lift, foot: 1 - 0.72 * ease(t / 0.9) + 0.34 * ease((t - UP.up + 0.6) / 1.6) + 0.38 * ease((t - UP.fall + 0.1) / 1.7), night: ease((t - UP.hush) / 1.2) * (1 - ease((t - UP.fall) / 0.6)) };
}
