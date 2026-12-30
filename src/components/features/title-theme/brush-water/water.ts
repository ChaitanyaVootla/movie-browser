/** The painted water: where its wave stands, how it follows the hand, what the clicks do. How it is drawn: water.glsl.ts. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { Rope } from "./rope";
import { WATER_MATERIAL } from "./water.glsl";

/** Left and lower outline of the four in the still, traced on a crop: x 0.06..0.6 on 1300 px, y 0..1 on 1354 px. */
const TRACE = [
  795, 0, 767, 72, 761, 132, 751, 196, 683, 204, 702, 236, 727, 262, 720, 300, 710, 332, 680, 350, 670, 382, 675, 410, 690, 418, 675, 462, 638, 464, 659, 478,
  633, 507, 670, 490, 690, 495, 708, 486, 736, 452, 733, 500, 744, 545, 760, 554, 835, 520, 915, 489, 985, 564, 1016, 622, 985, 630, 930, 659, 850, 668, 818, 664,
  762, 655, 745, 612, 720, 563, 698, 578, 654, 626, 604, 688, 560, 685, 505, 694, 496, 678, 466, 660, 445, 631, 426, 638, 400, 618, 360, 600, 328, 632, 300, 657,
  268, 671, 240, 700, 214, 706, 195, 752, 205, 826, 218, 826, 194, 868, 221, 914, 210, 905, 197, 952, 160, 924, 118, 894, 75, 876, 89, 975, 104, 1085, 121, 1141,
  153, 1163, 99, 1225, 51, 1311, 66, 1314, 130, 1276, 250, 1284, 338, 1272, 296, 1354,
];
export const PEOPLE: readonly (readonly [number, number])[] = [
  ...Array.from({ length: TRACE.length / 2 }, (_, i): [number, number] => [0.06 + (TRACE[i * 2] / 1300) * 0.54, TRACE[i * 2 + 1] / 1354]),
  [1, 1], [1, 0],
];

/** The wave: the middle of its turn, its size, how flat it is. `right`: how far its crest reaches. Exported for the test. */
export function curlOf(s: SurfaceScene) {
  if (s.phone) return { x: s.width + 8 - 165, y: s.ink.top + 56, size: 0.5, flat: 1.43, right: s.width + 8, over: false };
  const sky = s.still.left + 0.292 * s.still.width;
  // On a narrow page the title stands on the people: the wave keeps to the bit of sky left of them, lower and darker.
  const over = sky < s.ink.left + s.ink.width + 40;
  const size = clamp(s.ink.width / 474, 0.8, 1.45) * (over ? 0.8 : 1);
  return { x: sky - 330 * size, y: s.ink.top + (over ? 60 : 118) * size, size, flat: 1.43, right: sky, over };
}

type Surge = { at: number; high: number; wide: number };
type Crown = { x: number; y: number; r: number; much: number };

function play({ scene: s, bits, time, rng }: Stage): Play {
  const curl = curlOf(s);
  const z = curl.size;
  const calm = curl.over ? 0.24 : 0.42;
  const rope = new Rope(9, 74 * z);
  const surges: Surge[] = Array.from({ length: 4 }, () => ({ at: 9, high: 0, wide: 1 }));
  const crowns: Crown[] = Array.from({ length: 3 }, () => ({ x: 0, y: 0, r: 0, much: 0 }));
  let [awake, pace, flow, wide, wish, side, slip, next, nextCrown, sea, swing, held, busy] = [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, false];

  const angleOf = (x: number, y: number) => Math.atan2((y - curl.y) * curl.flat, x - curl.x);
  /** A swell that runs along the wave from here to its tip. */
  const surge = (from: number, high: number, wideness = 0.24, seconds = 1.7) => {
    const g = surges[next++ % surges.length];
    Object.assign(g, { at: from, high: 0, wide: wideness });
    time.over(seconds, (k) => Object.assign(g, { at: from - 3 * k * (0.6 + 0.4 * k), high: high * Math.sin(Math.PI * Math.min(1, k * 1.02)) ** 0.8 }));
    awake = Math.max(awake, seconds + 0.5);
  };
  const spray = (x: number, y: number, n: number, speed: number, wideness = 10, angle = -Math.PI / 2, spread = 1) => {
    bits.throw({ kind: "drop", n, x, y, wide: wideness * z, size: [1.2 * z, 4.6 * z], speed: speed * z, angle, spread, color: [0.8, 0.92, 0.98] });
    bits.throw({ kind: "drop", n: Math.ceil(n / 2), x, y, wide: wideness * z, size: [1 * z, 3 * z], speed: speed * 0.7 * z, angle, spread: spread * 1.4, color: [0.32, 0.62, 0.92] });
  };
  const crown = (x: number, y: number, far: number, seconds: number, much = 1) => {
    const c = crowns[nextCrown++ % crowns.length];
    Object.assign(c, { x, y, r: 6 * z, much });
    time.over(seconds, (k) => Object.assign(c, { r: (8 + far * (1 - (1 - k) ** 2.4)) * z, much: much * (k < 0.12 ? 0.4 + 5 * k : (1 - (k - 0.12) / 0.88) ** 0.7) * (k < 1 ? 1 : 0) }));
    awake = Math.max(awake, seconds + 0.3);
  };

  return {
    stroke: ({ from, to, speed, way }) => {
      if (way < 30 && wide < 4) {
        rope.start(from);
        wide = 9 * z;
      }
      rope.lead(to);
      const pull = clamp(speed / 1500, 0, 1);
      wish = (50 + 18 * pull) * z * clamp(way / 90, 0.35, 1);
      held = 0.22;
      awake = Math.max(awake, 2.4);
      const near = Math.hypot(to.x - curl.right + 60 * z, to.y - curl.y);
      if (way % 160 < 14 && near < 420 * z) surge(angleOf(to.x, to.y) + 0.35, 24 + 22 * pull, 0.22, 1.4);
      if (rng() < 0.3 + 0.4 * pull) spray(to.x, to.y, 2, 150 + 170 * pull, 14, Math.atan2(to.y - from.y, to.x - from.x), 1.1);
    },
    click: (go, x, y) => {
      awake = Math.max(awake, 3);
      if (go === 1) {
        crown(x, y, 92, 1.05);
        spray(x, y, 16, 330);
        surge(0.5, 46);
        return;
      }
      if (go === 2) {
        // Two crowns, and the whole wave rears up.
        crown(x, y, 150, 1.25);
        time.after(0.13, () => crown(x, y, 78, 1.1, 0.85));
        spray(x, y, 22, 430);
        for (let i = 0; i < 4; i++) time.after(i * 0.17, () => surge(0.9, 74 - i * 8, 0.3, 1.5));
        return;
      }
      crown(x, y, 120, 0.9);
      spray(x, y, 14, 360);
      if (busy) return;
      busy = true;
      awake = 7;
      // The wave draws back, then the sea stands up behind everybody.
      const ease = (k: number) => k * k * (3 - 2 * k);
      time.over(0.55, (k) => (slip = ease(k)), 0.05);
      time.over(1.05, (k) => (sea = ease(k) ** 0.85), 0.45);
      for (let i = 0; i < 9; i++) time.after(1.0 + i * 0.07, () => spray(rng() * s.width, (0.05 + 0.5 * rng()) * s.height, 6, 260, 90));
      time.over(1.5, (k) => (sea = 1 - ease(k)), 2.7);
      time.over(1.2, (k) => (slip = 1 - ease(k)), 3.3);
      for (let i = 0; i < 10; i++) time.after(2.8 + i * 0.11, () => bits.throw({ kind: "drop", n: 7, x: rng() * s.width, y: rng() * 0.3 * s.height, wide: 130 * z, size: [1 * z, 3.4 * z], speed: 60, angle: Math.PI / 2, spread: 0.4, color: [0.74, 0.88, 0.97] }));
      time.after(4.6, () => {
        [sea, slip, busy] = [0, 0, false];
        surge(0.8, 60);
      });
    },
    alone: (turn) => {
      surge(0.9, turn === 1 ? 58 : 44, 0.26, 2);
      time.after(0.35, () => surge(0.9, 36, 0.2, 1.9));
      const tip = { x: curl.right - 60 * z, y: s.ink.top + 20 * z };
      time.after(0.7, () => spray(tip.x, tip.y, 8, 210, 20, -2.2, 0.8));
    },
    step: (dt) => {
      awake = Math.max(0, awake - dt);
      pace += ((awake > 0 ? 1 : 0) - pace) * (1 - Math.exp(-dt * (awake > 0 ? 6 : 2.4)));
      flow += pace * dt * (1 + 1.2 * sea);
      swing += dt * pace * 1.6;
      held -= dt;
      if (wide > 0) {
        if (held < 0) wish = 0;
        wide += (wish - wide) * (1 - Math.exp(-dt * (wish > wide ? 16 : 1.9)));
        rope.step(dt, held > 0);
        const bend = rope.bend();
        // The crest goes to the outer side of the arc, and only changes sides when the arc is clearly turned.
        if (Math.abs(bend) > 0.35 && Math.sign(bend) !== side && wide < 16 * z) side = Math.sign(bend);
        if (wide < 1.4 * z && held < 0) wide = 0;
        else if (held < 0 && rng() < dt * 26) {
          const p = rope.points[Math.floor(rng() * 6)];
          spray(p.x, p.y, 1, 60, 16, Math.PI / 2, 1.2);
        }
      }
      if (pace < 0.012 && awake === 0) pace = 0;
      return awake > 0 || pace > 0 || wide > 0;
    },
    values: () => {
      const b = rope.box(150 * z);
      return {
        uCurl: [curl.x + slip * 460 * z, curl.y, z, curl.flat], uFlow: flow, uFoam: 1, uTip: 2.35, uCalm: calm,
        uSurge: surges.flatMap((g) => [g.at, g.high, g.wide]), uCrown: crowns.flatMap((c) => [c.x, c.y, c.r, c.much]),
        uRope: rope.flat(), uRopeIs: [wide, side, flow * 260 * z], uRopeBox: [b.left, b.top, b.left + b.width, b.top + b.height],
        uSea: [sea, swing],
      };
    },
  };
}

export const BRUSH_WATER: SurfaceSpec = {
  id: "brush-water",
  picture: "7e9maFsRJanwrR7YFgn6rEmudiX",
  people: PEOPLE,
  material: WATER_MATERIAL,
  uniforms: {
    uCurl: "vec4", uFlow: "float", uFoam: "float", uTip: "float", uCalm: "float", uSurge: "vec3[4]", uCrown: "vec4[3]",
    uRope: "vec2[9]", uRopeIs: "vec3", uRopeBox: "vec4", uSea: "vec2",
  },
  letters: "page",
  heal: 1,
  rim: 0,
  alone: [0.5, 16, 28],
  play,
};
