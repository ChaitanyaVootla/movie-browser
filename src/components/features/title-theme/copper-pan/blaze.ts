/**
 * The brandy's light, the only thing here that makes much of the hero brighter. It rises slowly and only when it has been
 * out for a while, whoever asks and however often: never more than one rise in any two seconds.
 */
export const RISE_S = 0.55;
const FALL_S = 0.9;
/** It stays out for so long before it can rise again, s. */
export const OUT_S = 1.6;

export interface Blaze {
  value: number;
  out: number;
  rising: boolean;
}

export const newBlaze = (): Blaze => ({ value: 0, out: OUT_S, rising: false });

export function stepBlaze(b: Blaze, dt: number, wanted: boolean): number {
  if (wanted && (b.rising || b.out >= OUT_S)) {
    b.rising = true;
    b.out = 0;
    b.value = Math.min(1, b.value + dt / RISE_S);
  } else {
    // Once it falls it falls to the end.
    b.rising = false;
    b.value = Math.max(0, b.value - dt / FALL_S);
    if (b.value === 0) b.out += dt;
  }
  return b.value;
}
