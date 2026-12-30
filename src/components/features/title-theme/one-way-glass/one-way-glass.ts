/** The Departed: a one-way mirror. Light decides which side is true: his reflection, or the red room behind it. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { FINGER_MS, type HandAt } from "./hand-at";
import { Lamp } from "./lamp";
import { LAMP_Z, MATERIAL, PANE_Z } from "./material";
import { BOXES, FLOOR, paneFor } from "./room";

export const HAND: HandAt = { x: 0, y: 0, here: false, at: -Infinity };

/** Shares of the still: the middle of each man's face, and how much bigger or smaller the glass shows him. */
const MAN = { u: 0.517, v: 0.345, size: 0.86 };
const OTHER = { u: 0.882, v: 0.372, size: 1.12 };

/** All that light can do here; every value glides to its goal. */
const REST = { power: 1, front: 1, flood: 0, other: 0, gone: 0, one: 0, two: 0 };
type Light = typeof REST;
/** How fast each one goes there, per second. */
const PACE: Light = { power: 13, front: 8, flood: 9, other: 7, gone: 3.4, one: 7, two: 7 };
const NAMES = Object.keys(REST) as (keyof Light)[];

function play({ scene: s, field, bits, time, toPeople }: Stage): Play {
  const edge = s.people.reduce((m, p) => Math.min(m, p.x), Infinity);
  const middle = s.ink.top + s.ink.height * 0.5;
  const clear = [0.3, 0.6, 0.94].every((u) => toPeople(s.ink.left + s.ink.width * u, middle) > 0);
  const pane = paneFor(s.ink, s.width, s.phone, edge, clear);
  const { k } = pane;
  // Where the people begin beside the title, not further down.
  const toEdge = s.people.reduce((m, p) => (p.y > pane.top - 40 * k && p.y < pane.bottom + 30 * k ? Math.min(m, p.x) : m), s.width) + 60 * k;
  const from = { x: s.ink.left + s.ink.width * 0.74, y: s.ink.top - 5 * k };
  const inkRight = s.ink.left + s.ink.width;
  const roomy = Math.min(pane.right, s.width, inkRight + 214 * k) - inkRight;
  const face = { x: inkRight + roomy * 0.53, y: pane.top + (pane.bottom - pane.top) * 0.45 };
  const size = (s.phone ? 0.96 : 1) * ((pane.bottom - pane.top) / 263) * (540 / s.still.height) * (s.phone ? 0.42 : 1);
  const man = (m: typeof MAN) => [s.still.left + m.u * s.still.width, s.still.top + m.v * s.still.height, m.size * size];
  const toLamp = (x: number) => (((x - from.x) / k) * LAMP_Z) / PANE_Z;
  const home = toLamp(s.ink.left + s.ink.width * 0.36);
  const [least, most] = [toLamp(Math.max(8, s.ink.left - 30 * k)), toLamp(Math.min(pane.right - 24 * k, s.width - 24 * k, inkRight + 190 * k))];
  const lamp = new Lamp(home);
  const light = { ...REST };
  let goal: Light = { ...REST };
  const eye = { x: 0, y: 0 };
  const knock = { x: 0, y: 0, r: 0, much: 0 };
  let [runs, knocks, smoke, lure] = [0, 0, 0, null as number | null];

  /** What the light does, one thing after the other; a new run ends the old one. */
  const run = (parts: readonly (readonly [seconds: number, to: Partial<Light>, lamp?: number | null])[]) => {
    const mine = ++runs;
    goal = { ...REST };
    lure = null;
    for (const [at, to, x] of parts)
      time.after(at, () => {
        if (mine !== runs) return;
        goal = { ...goal, ...to };
        if (x !== undefined) lure = x;
      });
  };
  const hit = (x: number, y: number, much: number) => {
    const mine = ++knocks;
    time.over(0.75, (t) => mine === knocks && Object.assign(knock, { x, y, r: 460 * t, much: much * (1 - t) ** 1.3 }));
  };

  return {
    stroke: ({ from: a, to: b, speed }) => {
      field.stroke(a.x, a.y, b.x, b.y, (24 + 12 * Math.min(1, speed / 1800)) * Math.max(0.62, k), 8);
      time.after(FINGER_MS / 1000 + 0.1, () => undefined);
    },
    click: (go, x, y) => {
      time.after(FINGER_MS / 1000 + 0.1, () => undefined);
      hit(x, y, 1);
      if (go === 1) {
        // The switch on the other side: for two seconds it is only a window.
        run([[0, { power: 0.2 }], [0.09, { power: 1.25, flood: 1 }, clamp(toLamp(x), least, most)], [2.3, { flood: 0, power: 1 }], [2.6, {}, null]]);
      } else if (go === 2) {
        // Dark over there. The mirror is a mirror, but it is not him who looks back.
        run([[0, { power: 0, front: 0.35 }], [0.28, { front: 1.35, other: 1 }], [3, { front: 0.3 }], [3.2, { other: 0 }], [3.45, { front: 1, power: 1 }]]);
      } else {
        // Two beams cross on him; when they are out nobody stands there any more. An empty chair. Then all is as it was.
        const chair = toLamp(face.x - 30 * k);
        run([
          [0, { power: 0, front: 0.55 }], [0.28, { one: 1 }], [0.62, { two: 1 }], [1.35, { gone: 1 }], [2, { one: 0, two: 0, front: 0.4 }, chair],
          [2.35, { power: 1.35, flood: 0.9 }], [4.3, { flood: 0, power: 1 }, null], [4.5, { front: 1 }], [5, { gone: 0 }],
        ]);
        time.after(0.62, () => hit(face.x, face.y, 1.2));
        for (let i = 0; i < 3; i++)
          time.after(0.62 + i * 0.1, () => bits.throw({ kind: "puff", n: 9, x: face.x, y: face.y + 40 * k, wide: 60 * k, size: [12 * k, 46 * k], speed: 60 * k, angle: -Math.PI / 2, spread: 2, color: [0.5, 0.47, 0.42], life: 1.6 }));
      }
    },
    alone: (turn) => {
      if (turn % 3 === 2) {
        run([[0, { front: 0.3 }], [0.16, { other: 1, front: 1 }], [1.15, { front: 0.3 }], [1.3, { other: 0, front: 1 }]]);
        return;
      }
      // The lamp runs along its rail once: red goes through the letters and back.
      run([[0, {}, toLamp(s.ink.left + s.ink.width * 0.86)], [1.35, {}, null]]);
    },
    step: (dt) => {
      const hand = HAND.here && performance.now() - HAND.at < (s.phone ? FINGER_MS : 1e9);
      const to = lure ?? (hand ? clamp(toLamp(HAND.x), least, most) : home);
      let moves = lamp.step(dt, to);
      const look = hand ? { x: clamp((HAND.x - from.x) / k, -400, 400) * 0.16, y: clamp((HAND.y - from.y) / k, -100, 260) * 0.08 } : { x: 0, y: 0 };
      const e = 1 - Math.exp(-dt * 5);
      eye.x += (look.x - eye.x) * e;
      eye.y += (look.y - eye.y) * e;
      if (Math.hypot(look.x - eye.x, look.y - eye.y) > 0.3) moves = true;
      for (const n of NAMES) {
        light[n] += (goal[n] - light[n]) * (1 - Math.exp(-dt * PACE[n]));
        if (Math.abs(goal[n] - light[n]) > 0.004) moves = true;
        else light[n] = goal[n];
      }
      if (moves) smoke += dt;
      return moves;
    },
    values: () => ({
      uFrom: [from.x, from.y], uPane: [pane.hangs, 0, 0, k], uHangs: [pane.top, pane.bottom, pane.right, s.phone ? 1e4 : pane.hangs === 2 ? toEdge : edge + 4 * k],
      uEye: [eye.x, eye.y], uLamp: [lamp.x, -8, lamp.tilt, light.power], uFlood: light.flood, uSmoke: smoke,
      uFront: [light.front, light.other, light.gone], uFace: [face.x, face.y, roomy * 0.5], uMan: man(MAN), uMan2: man(OTHER),
      uKnock: [knock.x, knock.y, knock.r, knock.much], uCross: [face.x, face.y, light.one, light.two],
      uStand: [toLamp(face.x - 78 * k), FLOOR, 1290, toLamp(face.x + 30 * k), FLOOR, 1250],
      uTurned: [Math.cos(0.18), Math.sin(0.18), Math.cos(1.05), Math.sin(1.05)], uBox: BOXES.flat(),
    }),
  };
}

export const ONE_WAY_GLASS: SurfaceSpec = {
  id: "one-way-glass", picture: "347B6bIPWTUneNwcoJGnYpMC36M",
  people: [[0.302, 1], [0.305, 0.6], [0.34, 0.54], [0.43, 0.44], [0.462, 0.42], [0.442, 0.3], [0.446, 0.2], [0.5, 0.14], [0.56, 0.16], [0.592, 0.24], [0.585, 0.42], [0.65, 0.58], [0.7, 0.46], [0.745, 0.38], [0.785, 0.46], [0.806, 0.3], [0.87, 0.22], [0.95, 0.28], [0.95, 0.45], [1, 0.55], [1, 1]],
  material: MATERIAL,
  uniforms: {
    uFrom: "vec2", uPane: "vec4", uHangs: "vec4", uEye: "vec2", uLamp: "vec4", uFlood: "float", uSmoke: "float", uFront: "vec3", uFace: "vec3", uMan: "vec3", uMan2: "vec3",
    uKnock: "vec4", uCross: "vec4", uStand: "vec3[2]", uTurned: "vec4", uBox: `vec3[${BOXES.length * 2}]`,
  },
  letters: "mine", heal: 4.5, rim: 0, alone: [0.4, 16, 28], follow: true, play,
};
