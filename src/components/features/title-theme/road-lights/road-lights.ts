/** Supernatural: headlights on a night road. What the beams, the storm and the thing in the mist do; the look is in night.glsl.ts. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { NIGHT_MATERIAL } from "./night.glsl";

/** In shares of the still: the middle of both pairs of headlights, where the road begins, the hill's edge at the left. */
const LAMPS = { left: -0.009, right: 0.26, y: 0.633 };
const ROAD = 0.715;
const HILL = 0.29;
/** Two brightenings of the whole picture never come closer than this, s. */
const FLASH_GAP = 0.6;

const smooth = (k: number) => k * k * (3 - 2 * k);

/** Where lamps, road and trees stand. Exported for the test. */
export function placeOf(s: SurfaceScene) {
  const { still } = s;
  const k = clamp(still.width / 960, 0.5, 1.35);
  const at = (u: number, v: number) => ({ x: still.left + u * still.width, y: still.top + v * still.height });
  const left = at(LAMPS.left, LAMPS.y);
  const right = at(LAMPS.right, LAMPS.y);
  // Trees only where there is room beside the car.
  const trees = still.left - 0.1 * still.width;
  return {
    k, left, right, trees, bed: at(0, ROAD).y,
    // The trunk behind which it comes to stand.
    post: 0.5 * Math.max(120 * k, trees),
    // The first brother begins at 0.465 of the still.
    edge: still.left + 0.455 * still.width,
    rest: s.phone ? { x: s.ink.left + s.ink.width * 0.45, y: s.ink.top + s.ink.height } : { x: Math.min(left.x - 260 * k, s.ink.left + s.ink.width * 0.25), y: left.y - 112 * k },
    end: s.phone ? [s.ink.top + s.ink.height + 4, s.ink.top + s.ink.height + 70] : [Math.min(s.height, still.top + still.height) - 70 * k, Math.min(s.height, still.top + still.height) - 6],
  };
}

function play({ scene: s, field, bits, time }: Stage): Play {
  const at = placeOf(s);
  const { k } = at;
  const aim = { x: at.rest.x, y: at.rest.y, much: 0, until: 0 };
  const it = { x: 0, height: 1, much: 0, lean: 0 };
  let [clock, mist, flow, busy, power, bolt, gust, glare, swing, flashed, dimmed, act] = [0, 0, 0, 0, 1, 0, 0, 0, 0, -9, -9, 0];

  const stir = (seconds: number) => (busy = Math.max(busy, clock + seconds));
  const point = (x: number, y: number, seconds: number) => {
    Object.assign(aim, { x: Math.min(x, at.left.x - 40 * k), y, until: clock + seconds });
    stir(seconds + 0.8);
  };
  const blow = (much: number, seconds: number, delay = 0) => time.over(seconds, (t) => (gust = much * Math.sin(Math.PI * t) ** 0.7), delay);
  const spray = (n: number, speed: number) => {
    const wheel = { x: at.right.x - 0.02 * s.still.width, y: at.bed + 6 * k };
    bits.throw({ kind: "crumb", n, ...wheel, wide: 16 * k, size: [0.8 * k, 2.6 * k], speed: speed * k, angle: -2.75, spread: 0.5, color: [0.42, 0.4, 0.33], life: 0.5 });
    bits.throw({ kind: "drop", n: n * 2, ...wheel, wide: 22 * k, size: [0.6 * k, 1.9 * k], speed: speed * 1.1 * k, angle: -2.6, spread: 0.7, color: [1, 0.93, 0.66] });
  };
  /** The storm of the photo answers: once hard, once more softly. */
  const lightning = (me: number) => {
    if (clock - flashed < FLASH_GAP) return;
    flashed = clock;
    time.over(1.5, (t) => {
      if (me !== act) return;
      const s_ = t * 1.5;
      bolt = Math.max(Math.min(1, s_ / 0.05) * Math.exp(-s_ * 5.5), s_ > 0.4 ? 0.55 * Math.min(1, (s_ - 0.4) / 0.05) * Math.exp(-(s_ - 0.4) * 3.6) : 0) * (1 - t ** 4);
    });
  };
  /** Lets it stand there. */
  const stand = (x: number, height: number) => Object.assign(it, { x, height, lean: 0 });
  const room = Math.max(120 * k, at.trees);
  const alive = s.width - at.edge > 0 && at.trees > 160 * k;

  return {
    stroke: ({ from, to, speed }) => {
      field.stroke(from.x, from.y, to.x, to.y, (34 - 8 * Math.min(1, speed / 2400)) * k, 24);
      point(to.x, to.y, 0.5);
      gust = Math.max(gust, Math.min(0.5, speed / 5000));
      time.over(1.2, (t) => (gust *= 1 - t * 0.2));
    },
    click: (go, x, y) => {
      const me = ++act;
      // Many fast clicks must not make the lamps blink.
      const dims = go > 1 && clock - dimmed > 1.5 * FLASH_GAP;
      if (dims) dimmed = clock;
      const was = Math.min(1, power);
      [bolt, it.much, power] = [0, 0, was];
      // Lamps that were just failing come back softly.
      if (was < 1) time.over(0.4, (t) => me === act && (power = was + (1 - was) * smooth(t)));
      if (go === 1) {
        // Full beam at that place, wheels that spin on wet gravel.
        point(x, y, 1.3);
        if (clock - flashed > FLASH_GAP) {
          flashed = clock;
          time.over(1.9, (t) => me === act && (power = 1 + 0.75 * Math.min(1, t * 14) * (1 - smooth(clamp(t * 1.5 - 0.5, 0, 1)))));
        }
        spray(9, 420);
        time.after(0.12, () => spray(12, 560));
        blow(0.6, 2);
      } else if (go === 2) {
        // Lightning; for as long as it lasts something stands far off between the trunks.
        stand(alive ? (x < room * 0.5 ? room * 0.8 : room * 0.3) : at.right.x + 90 * k, (alive ? 196 : 90) * k);
        lightning(me);
        time.over(1.15, (t) => me === act && (it.much = 0.95 * Math.min(1, t * 20) * smooth(clamp((1 - t) * 3, 0, 1))));
        if (dims) time.over(1.7, (t) => me === act && (power = 1 - 0.72 * Math.min(1, t * 12) * (1 - smooth(clamp(t * 2.2 - 1.2, 0, 1)))));
        blow(1, 2.6);
        stir(3);
      } else {
        // The lamps fail. When they come back it stands there, half behind a trunk. They fail again, and nothing was there.
        stir(6);
        stand(alive ? at.post + 25 * k : at.right.x + 100 * k, (alive ? 346 : 170) * k);
        point(it.x + 60 * k, at.bed - 0.3 * it.height, 3.4);
        if (dims) time.over(0.16, (t) => me === act && (power = 1 - 0.95 * t));
        time.over(0.09, (t) => {
          if (me !== act) return;
          [power, it.much] = [Math.max(power, 0.05 + 1.05 * t), 1];
          flashed = clock;
        }, 0.85);
        // One small tilt of the head.
        time.over(0.7, (t) => me === act && (it.lean = 0.5 * smooth(t)), 2.05);
        time.over(0.1, (t) => me === act && (power = 1.1 - 1.05 * t), 3.25);
        time.over(0.1, (t) => {
          if (me !== act) return;
          [power, it.much] = [0.05 + 0.95 * t, 0];
          if (t === 1) field.stroke(it.x, at.bed - 210 * k, it.x + 14 * k, at.bed - 40 * k, 58 * k, 12);
        }, 3.7);
        blow(1.2, 2.4, 3.6);
      }
    },
    alone: (turn) => {
      stir(4.6);
      // The beams go over trees and letters, as if the car turned in from the road.
      time.over(4.4, (t) => (swing = Math.sin(t * Math.PI * 2) * (1 - t) ** 0.7 * (turn === 1 ? 1 : 0.7)));
      if (turn % 3 === 0) time.after(1.2, () => lightning(act));
      blow(0.5, 4.2);
    },
    step: (dt) => {
      clock += dt;
      const moving = clock < busy;
      flow += (Number(moving) - flow) * (1 - Math.exp(-dt * (moving ? 5 : 1.8)));
      if (!moving && flow < 0.02) flow = 0;
      mist += dt * flow;
      const held = clock < aim.until;
      aim.much += (Number(held) - aim.much) * (1 - Math.exp(-dt * (held ? 9 : 2.2)));
      if (!held && aim.much < 0.004) aim.much = 0;
      const near = Math.hypot(aim.x - at.left.x, aim.y - at.left.y) / (190 * k);
      glare += (aim.much * Math.exp(-near * near) - glare) * (1 - Math.exp(-dt * 8));
      return moving || flow > 0 || aim.much > 0;
    },
    values: () => ({
      uK: k, uCar: [at.left.x, at.left.y, at.right.x, at.right.y], uBed: ROAD, uHill: HILL, uTrees: at.trees, uEdge: at.edge, uEnd: at.end,
      uRest: [at.rest.x, at.rest.y - swing * 210 * k], uAim: [aim.x, aim.y, smooth(clamp(aim.much, 0, 1))],
      uPower: [power, bolt], uGust: gust, uMist: mist, uGlare: glare,
      uThing: [it.x, at.bed - 6 * k, it.height, it.much], uLean: it.lean, uPost: [at.post, 13 * k * Number(alive)], uApart: (s.phone ? 40 : 135) * k,
    }),
  };
}

export const ROAD_LIGHTS: SurfaceSpec = {
  id: "road-lights",
  picture: "ncDCKfs9IFw2tqFyvfpPoSUo6Do",
  // Both brothers and the gun, one outline; the first one's left side matters.
  people: [[0.462, 1], [0.476, 0.62], [0.482, 0.36], [0.5, 0.23], [0.528, 0.17], [0.522, 0.09], [0.545, 0.035], [0.585, 0.035], [0.612, 0.09], [0.6, 0.2], [0.64, 0.3], [0.66, 0], [1, 0], [1, 1]],
  material: NIGHT_MATERIAL,
  uniforms: {
    uK: "float", uCar: "vec4", uBed: "float", uHill: "float", uTrees: "float", uEdge: "float", uEnd: "vec2", uRest: "vec2", uAim: "vec3",
    uPower: "vec2", uGust: "float", uMist: "float", uGlare: "float", uThing: "vec4", uLean: "float", uPost: "vec2", uApart: "float",
  },
  letters: "mine", heal: 4.4, rim: 0.3, alone: [0.4, 16, 28], follow: true,
  area: (s) => ({ left: 0, top: 0, width: Math.max(placeOf(s).edge, s.ink.left + s.ink.width + 12), height: s.phone ? placeOf(s).end[1] : s.height }),
  play,
};
