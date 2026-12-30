/** Air: a few dozen bubbles that wobble up and flow round the fish of the still. */
import type { Circle } from "../kit";

const MAX = 56;

export interface Bubbles {
  /** x, y, z, radius each, ready for the GPU. */
  data: Float32Array;
  count: () => number;
  blow: (x: number, y: number, z: number, n: number, spread: number, size: number) => void;
  step: (dt: number, now: number, around: readonly Circle[]) => void;
}

export function createBubbles(rnd: () => number): Bubbles {
  const data = new Float32Array(MAX * 4);
  const age = new Float32Array(MAX);
  let count = 0;
  return {
    data,
    count: () => count,
    blow: (x, y, z, n, spread, size) => {
      for (let i = 0; i < n && count < MAX; i++, count++) {
        data.set([x + (rnd() - 0.5) * spread, y + (rnd() - 0.5) * spread, z + 4, size * (0.35 + rnd() * rnd())], count * 4);
        age[count] = 0;
      }
    },
    step: (dt, now, around) => {
      for (let i = 0; i < count; i++) {
        const o = i * 4;
        const r = data[o + 3];
        age[i] += dt;
        // Small ones rise slowly and straight, large ones wobble up.
        data[o + 1] -= dt * (26 + r * 17) * Math.min(1, 0.25 + age[i] * 1.6);
        data[o] += dt * Math.sin(now * 0.005 + i * 2.1) * r * 5;
        // Only the ones in front of the picture have a fish in their way.
        if (data[o + 2] > 0) {
          for (const c of around) {
            const [dx, dy] = [data[o] - c.x, data[o + 1] - c.y];
            if (dx * dx + dy * dy < (c.r + r + 4) ** 2) data[o] += Math.sign(dx || -1) * dt * 170;
          }
        }
        // The last of its life it shrinks away.
        if (age[i] > 2.6) data[o + 3] = r * Math.max(0, 1 - dt * 5);
        if (data[o + 1] > -20 && age[i] < 3.4) continue;
        count--;
        data.copyWithin(o, count * 4, count * 4 + 4);
        age[i] = age[count];
        i--;
      }
    },
  };
}
