/** Writes the pile into the numbers the GPU draws from: back to front, with the ground under it and the light in the column. */
import { clamp } from "../kit";
import { State } from "./flight";
import { MOST, type Play } from "./pile";
import { STRIDE } from "./renderer";
import { halfAt } from "./slots";
import { around, times } from "./turn";

/** Room for the leaves, the ground and the glow. */
export const ROOM = MOST + 60;

const GROUND = [0.75, 0, 0, 0];

export function createInstances() {
  const data = new Float32Array(ROOM * STRIDE);
  const keys = new Float32Array(MOST);
  let n = 0;
  /** One quad: middle, half size, picture; how it is turned; cup, bend, light, sun; warmth, shadow, strength, glow. */
  const add = (x: number, y: number, half: number, tile: number, q: readonly number[], cup: number, bend: number, light: number, sun: number, warm: number, shadow: number, strength: number, glow: number) => {
    if (n >= ROOM) return;
    let o = n++ * STRIDE;
    data[o++] = x;
    data[o++] = y;
    data[o++] = half;
    data[o++] = tile;
    data[o++] = q[0];
    data[o++] = q[1];
    data[o++] = q[2];
    data[o++] = q[3];
    data[o++] = cup;
    data[o++] = bend;
    data[o++] = light;
    data[o++] = sun;
    data[o++] = warm;
    data[o++] = shadow;
    data[o++] = strength;
    data[o] = glow;
  };
  return {
    data,
    fill(p: Play, size: number): number {
      const { l, leaves, slots, order } = p;
      const s = l.s;
      n = 0;
      // The ground: earth and old leaves in the dark, so that no bright picture shows through a gap.
      for (const slot of slots) {
        if (slot.kind !== "heap" || slot.sun > 0.13 || slot.over.length < 6 || n > 45 || (slot.key * 1000) % 3 > 1) continue;
        add(slot.x, slot.y + 8 * s, halfAt(s, slot.d) * 1.7, -1, GROUND, 0, 0, 0, 0, 0, 0, 0.8, 0);
      }
      if (p.glow > 0.003) {
        const { x, foot, top, r } = l.column;
        const bow = p.whirl ? clamp(p.whirl.t - 3.6, 0, 1) : 1;
        add(x - bow * 40 * s, (foot + top) / 2, r * 1.9, -2, [((foot - top) / r) * 0.36, 0, 0, 0], 0, 0, 0, 0, 0, 0, 1, 0.5 * p.glow);
      }
      for (let i = 0; i < leaves.length; i++) {
        const leaf = leaves[i];
        // In its place a leaf has the place's order; in the air the one of its depth, over what lies there.
        const at = leaf.slot >= 0 ? slots[leaf.slot] : null;
        keys[i] = leaf.state === State.Rest && at ? at.key : leaf.state === State.Land && at ? Math.max(at.key, leaf.d + 0.17 - leaf.age * 0.3) : leaf.d + 0.17;
      }
      // Almost in order already: an insertion sort is the quickest.
      for (let i = 1; i < order.length; i++) {
        const v = order[i];
        let j = i - 1;
        while (j >= 0 && keys[order[j]] > keys[v]) order[j + 1] = order[j--];
        order[j + 1] = v;
      }
      for (const i of order) {
        const leaf = leaves[i];
        if (leaf.y < -120 * s || leaf.x < -140 * s || leaf.x > l.width + 140 * s) continue;
        const rest = leaf.state === State.Rest;
        const slot = leaf.slot >= 0 ? slots[leaf.slot] : null;
        const shake = leaf.stir > 0 ? leaf.stir * 0.5 * Math.sin(p.time * (11 + 6 * leaf.twirl * 0.1) + leaf.phase) : 0;
        const q = shake ? times(around(Math.cos(leaf.phase), Math.sin(leaf.phase) * 0.6, 0, shake + leaf.stir * 0.25), leaf.q) : leaf.q;
        const air = rest ? 0 : leaf.state === State.Land ? clamp(1 - leaf.age * 1.8, 0, 1) : 1;
        const sun = rest && slot ? slot.sun * clamp(leaf.shade * 1.4 - 0.4, 0, 1) : 0.75;
        // Inside the column the front ones have the light behind them.
        const inside = p.glow * (leaf.state === State.Whirl ? clamp(0.6 + (leaf.d - 0.55) * 1.6, 0.15, 1.3) : 0.3);
        const wave = air * 0.06 * Math.sin(p.time * 9 + leaf.phase);
        add(leaf.x + leaf.ox, leaf.y + leaf.oy - leaf.stir * 4 * s, halfAt(s, leaf.d) * leaf.size * size * (rest ? 1 : 1 - 0.22 * p.glow), leaf.tile, q, leaf.cup + wave, leaf.bend, leaf.shade * (rest && slot ? 0.66 + 0.42 * Math.sqrt(slot.sun) : 1.08), sun, leaf.warm, 0.9 * (1 - 0.8 * air) * (1 - 0.7 * (rest && slot ? slot.sun : 0.6)), 1, inside);
      }
      return n;
    },
  };
}
