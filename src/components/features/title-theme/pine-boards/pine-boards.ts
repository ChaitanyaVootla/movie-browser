/** Cobra Kai: thick pine planks with the title burnt in jut into the sunset; blows snap them until only the sun is left behind the title. */
import type { Play, Stage, SurfaceSpec, UniformValues } from "../kit/surface";
import { placeFor } from "./layout";
import { MATERIAL, UNIFORMS } from "./material";
import { SLIVERS, SLOTS, Stack } from "./stack";

const PALE: readonly [number, number, number] = [0.93, 0.74, 0.46];
const DEEP: readonly [number, number, number] = [0.7, 0.45, 0.22];
const DUST: readonly [number, number, number] = [0.86, 0.64, 0.4];
const SMOKE: readonly [number, number, number] = [0.42, 0.34, 0.29];

function play({ scene: s, field, bits, time, rng, now }: Stage): Play {
  const at = placeFor(s);
  const { title, size: K } = at;
  let last = -100;
  let ember = 0;
  let sun = 0;
  let sunTo = 0;
  let loose = 0;
  bits.floor = () => Infinity;

  const burst = (x: number, power: number) => {
    const y = (at.top + at.bottom) / 2;
    const wide = (at.bottom - at.top) * 0.42;
    const go = (n: number, color: typeof PALE, big: number, speed: number) =>
      bits.throw({ kind: "crumb", n, x, y, wide, size: [0.9, big * Math.sqrt(K)], speed: speed * power * Math.sqrt(K), angle: -Math.PI / 2, spread: 2.3, color, life: 2 });
    go(Math.round(14 * power), PALE, 4.4, 430);
    go(Math.round(9 * power), DEEP, 3.2, 300);
    bits.throw({ kind: "puff", n: Math.round(8 * power), x, y, wide, size: [9 * K, 34 * K], speed: 150 * power, angle: -Math.PI / 2, spread: 2.6, color: DUST, life: 1.1 });
  };
  const stack = new Stack(at, s.height, rng, {
    snapped: (x, power, none) => {
      burst(x, power);
      // The torn-up grain goes with the plank it was in.
      field.step(60);
      if (!none) return;
      // Nothing left: the sun comes through and the title stands in it.
      loose = 1;
      sunTo = 1;
      time.after(2.6, () => {
        if (loose && !stack.whole().length) stack.refill(true);
      });
    },
    arrived: (front) => {
      if (!front || !loose) return;
      stack.burn();
      loose = 0;
      sunTo = 0;
      time.over(1.7, (k) => (ember = 0.6 * (1 - k) ** 1.6));
      for (let i = 0; i < 16; i++) {
        const x = title.left + rng() * title.width;
        const y = title.top + title.height * (0.2 + 0.6 * rng());
        time.after(0.06 + rng() * 0.8, () => bits.throw({ kind: "puff", n: 1, x, y, wide: 4, size: [6 * K, 20 * K], speed: 46, angle: -Math.PI / 2, spread: 0.5, color: SMOKE, life: 1.5 }));
      }
    },
  });
  /** Whole again, once nobody has struck for a while. */
  const later = (seconds: number) =>
    time.after(seconds, () => {
      if (now() - last > seconds - 0.05 && !loose) stack.refill(false);
    });

  const strike = (x: number, n: number, power: number) => {
    last = now();
    if (stack.strike(x, n, power)) return true;
    return false;
  };
  const middle = title.left + title.width * 0.5;

  return {
    stroke: ({ from, to, speed }) => {
      const [x, y] = [to.x, to.y];
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const top = at.top + at.step.y * 6;
      if (y < top - 20 || y > at.bottom + 20 || x > at.right + 40) return;
      stack.push(dy * 9 + Math.sign(dy || 1) * Math.min(12, speed / 260) * (x / at.right));
      if (y > at.top + at.step.y * 6 && y < at.bottom && Math.min(from.x, x) < at.right) field.stroke(from.x, from.y, x, y, 8.5 * Math.sqrt(K), 2.4);
      if (rng() < Math.abs(dx) / 60 && y > at.top && y < at.bottom)
        bits.throw({ kind: "crumb", n: 2, x, y, wide: 5, size: [0.8, 2.6 * Math.sqrt(K)], speed: 90 + speed * 0.09, angle: Math.atan2(dy, dx), spread: 0.8, color: PALE, life: 1 });
    },
    click: (go, x) => {
      const aim = x < at.right + 10 ? x : middle + (rng() - 0.3) * title.width * 0.4;
      if (loose) {
        // Struck into the empty air: the next ones come at once.
        last = now();
        burst(aim, 0.7);
        if (!stack.whole().length) stack.refill(true);
        else stack.push(420);
        return;
      }
      const hit = strike(aim, go === 3 ? 9 : go, go === 1 ? 0.8 : go === 2 ? 1.05 : 1.35);
      if (!hit) {
        stack.push(500);
        burst(aim, 0.6);
      }
      later(6.5);
    },
    alone: (turn) => {
      if (turn % 2 === 1) {
        strike(title.left + title.width * (turn === 1 ? 0.6 : 0.25 + 0.55 * rng()), 1, 0.75);
        later(0.75);
      } else {
        stack.push(330);
        bits.throw({ kind: "crumb", n: 12, x: middle, y: at.top + at.step.y * 3, wide: title.width * 0.4, size: [0.8, 2.4], speed: 50, angle: -Math.PI / 2, spread: 1.4, color: PALE, life: 1.2 });
      }
    },
    step: (dt) => {
      const moves = stack.step(dt);
      if (sun === sunTo) return moves;
      // It comes up in one slow go and leaves more slowly still: nothing here ever flashes.
      sun = sunTo ? Math.min(1, sun + dt / 0.8) : Math.max(0, sun - dt / 1.6);
      return true;
    },
    values: (): UniformValues => {
      const [a, l, r, b]: number[][] = [[], [], [], []];
      // Broken ones before all, the last broken behind the others; then the stack from front to back.
      const broken = stack.planks.filter((p) => p.crack !== null);
      const list = [...broken, ...stack.planks.filter((p) => p.crack === null).sort((p, q) => p.depth - q.depth)].slice(0, SLOTS);
      for (let i = 0; i < SLOTS; i++) {
        const p = list[i];
        a.push(...(p ? [p.slide, p.depth, p.crack ?? -1e4, p.seed] : [0, 99, -1e4, 0]));
        l.push(...(p ? [p.held.x, p.held.y, p.held.turn, p.burnt ? 1 : 0] : [0, 0, 0, 0]));
        r.push(...(p ? [p.free.x, p.free.y, p.free.turn, p.age] : [0, 0, 0, 0]));
      }
      for (let i = 0; i < SLIVERS; i++) {
        const v = stack.slivers[i];
        b.push(...(v ? [v.x, v.y, v.turn, v.long] : [0, 0, 0, 0]));
      }
      return {
        uWood: [at.left, at.top, at.right, at.bottom], uDeep: [at.thick.x, at.thick.y, at.step.x, at.step.y], uA: a, uL: l, uR: r, uBits: b,
        uDo: [stack.flex, ember, sun * sun * (3 - 2 * sun), loose], uSome: [list.length, Math.min(SLIVERS, stack.slivers.length), K], uMine: [title.left, title.top, title.width, title.height],
      };
    },
  };
}

export const PINE_BOARDS: SurfaceSpec = {
  id: "pine-boards",
  picture: "u33eRn38Hvx2cxXO736GRZWEj1T",
  // The two fighters, traced from the still and joined by a hair from foot to foot.
  people: [
    [0.5249, 0.3825], [0.524, 0.3693], [0.5269, 0.3623], [0.522, 0.3465], [0.5121, 0.3737], [0.5052, 0.3658], [0.4701, 0.3596], [0.4602, 0.3667], [0.4109, 0.3728], [0.4054, 0.3693], [0.4104, 0.3553], [0.398, 0.3658],
    [0.3936, 0.3535], [0.3916, 0.3316], [0.3936, 0.3228], [0.4326, 0.3281], [0.4509, 0.3211], [0.476, 0.3254], [0.4765, 0.3184], [0.4731, 0.3088], [0.4148, 0.307], [0.402, 0.3018], [0.3956, 0.2921], [0.3788, 0.2912],
    [0.3812, 0.2439], [0.3719, 0.2333], [0.3625, 0.2316], [0.3516, 0.2386], [0.3496, 0.2281], [0.3457, 0.2246], [0.3156, 0.2474], [0.3007, 0.2649], [0.3042, 0.2825], [0.3141, 0.3], [0.3323, 0.3149], [0.3368, 0.343],
    [0.357, 0.3974], [0.359, 0.4167], [0.3546, 0.4289], [0.3605, 0.4421], [0.3659, 0.443], [0.3546, 0.4956], [0.3551, 0.5114], [0.3615, 0.5219], [0.3921, 0.5158], [0.4025, 0.5079], [0.4178, 0.5263], [0.4104, 0.5053],
    [0.4089, 0.4877], [0.401, 0.4877], [0.3995, 0.4737], [0.3916, 0.4728], [0.3975, 0.4421], [0.4099, 0.4237], [0.4741, 0.393], [0.5249, 0.3825], [0.5758, 0.4605], [0.562, 0.4947], [0.5763, 0.4807], [0.5891, 0.4798],
    [0.5916, 0.4684], [0.603, 0.4658], [0.6104, 0.4237], [0.6212, 0.4053], [0.6449, 0.4219], [0.6356, 0.5184], [0.6341, 0.5667], [0.6365, 0.6158], [0.6538, 0.6167], [0.6494, 0.6579], [0.6519, 0.6605], [0.6696, 0.6193],
    [0.6588, 0.5298], [0.6632, 0.5211], [0.6627, 0.4965], [0.6988, 0.4105], [0.6973, 0.3886], [0.7012, 0.3421], [0.6993, 0.2868], [0.6923, 0.2684], [0.6973, 0.2579], [0.6958, 0.2474], [0.6894, 0.2395], [0.6879, 0.2289],
    [0.676, 0.2202], [0.6672, 0.2202], [0.6573, 0.2061], [0.6489, 0.2026], [0.643, 0.2053], [0.641, 0.2158], [0.6459, 0.2333], [0.6494, 0.2325], [0.6528, 0.2211], [0.6578, 0.2263], [0.6543, 0.2623], [0.6568, 0.2737],
    [0.6489, 0.2754], [0.642, 0.2904], [0.6464, 0.3044], [0.6519, 0.3018], [0.6528, 0.2877], [0.6598, 0.2947], [0.6573, 0.3623], [0.636, 0.3474], [0.6365, 0.3579], [0.6079, 0.3553], [0.6005, 0.3719], [0.5758, 0.4605],
  ],
  letters: "mine",
  material: MATERIAL,
  uniforms: UNIFORMS,
  heal: 9,
  rim: 0,
  alone: [0.75, 18, 30],
  area: (s) => ({ left: 0, top: 0, width: Math.min(s.width, Math.max(s.ink.left + s.ink.width * 2.1, placeFor(s).right + 320, s.width * (s.still.left < 0 ? 0.98 : 0.81))), height: s.height }),
  play,
};
