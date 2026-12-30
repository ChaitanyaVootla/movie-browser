/** Despicable Me: night, a full moon, and before it the title in clear yellow jelly. Slap it. */
import { clamp } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { MATERIAL } from "./material";
import { COLS, ROWS, Wobble } from "./wobble";

const YELLOW = [0.98, 0.76, 0.08] as const;
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const sizeOf = (s: SurfaceScene) => s.ink.width / 255;

/** Does the title stand beside the man? At tablet width it stands on him: then there is no room of ours, only the letters. */
const besideHim = (s: SurfaceScene) => s.phone || Math.min(...s.people.map((p) => p.x)) > s.ink.left + s.ink.width * 1.25 + 30;

/**
 * The jelly is larger than the page's logo wherever there is room above it. It grows from its foot, so that it stands where
 * the logo stands: from the left corner, on a phone from the middle.
 */
function bigOf(s: SurfaceScene): { grow: number; left: number; top: number; width: number; height: number; foot: readonly [number, number] } {
  const { ink } = s;
  const bottom = ink.top + ink.height;
  const grow = besideHim(s) ? clamp(s.phone ? 1.15 : (bottom - 14) / ink.height, 1, 1.25) : 1;
  const x = s.phone ? ink.left + ink.width / 2 : ink.left;
  return { grow, left: x - (x - ink.left) * grow, top: bottom - ink.height * grow, width: ink.width * grow, height: ink.height * grow, foot: [x, bottom] };
}

/** Between these two the room gives way to the still. */
function fadeOf(s: SurfaceScene): readonly [number, number] {
  const big = bigOf(s);
  const right = big.left + big.width;
  const from = Math.max(right + 30, s.still.left + s.still.width * 0.02);
  return [from, Math.max(from + 120, s.still.left + s.still.width * 0.24)];
}

function play(stage: Stage): Play {
  const { scene: s, field, bits, time, rng } = stage;
  const { grow, left, top, width, height, foot } = bigOf(s);
  /** Lengths on the hero; the mesh below counts in the logo's own size. */
  const k = sizeOf(s) * grow;
  const own = sizeOf(s);
  const floor = foot[1] + 2 * k;
  const mid = left + width / 2;
  const jelly = new Wobble(s.ink, 42 * own);
  const fade = fadeOf(s);
  const inJelly = (x: number, y: number) => [foot[0] + (x - foot[0]) / grow, foot[1] + (y + hop - foot[1]) / grow] as const;
  const gravity = 2700 * k;
  /** No jump and no piece may leave the hero at the top. */
  const room = Math.max(14 * k, Math.min(70 * k, top - 8));
  const leap = Math.sqrt(2 * gravity * room);
  let hop = 0;
  let up = 0;
  let apart = 0;
  let turn = 0;

  const onIt = (x: number, y: number) => ({ x: clamp(x, left, left + width), y: clamp(y, top, top + height * 0.85) });
  const drops = (x: number, y: number, n: number, speed: number, wide: number) =>
    bits.throw({ kind: "drop", n, x, y, wide, size: [2 * k + 0.6, 6 * k + 1], speed, angle: -Math.PI / 2, spread: 1.5, color: YELLOW, life: 1.3 });
  const jump = (speed: number) => {
    up = speed;
    hop = Math.max(hop, 0.01);
    // It stretches as it leaves the floor.
    jelly.land((-speed * 0.5) / grow);
  };

  return {
    stroke: ({ from, to, speed }) => {
      const p = onIt(to.x, to.y);
      if (Math.hypot(p.x - to.x, p.y - to.y) > 60 * k) return;
      const [dx, dy] = [to.x - from.x, to.y - from.y];
      const quick = Math.min(1, speed / 1800);
      const [jx, jy] = inJelly(to.x, to.y);
      jelly.pull(jx, jy, dx * 0.7, dy * 0.6, 78 * own);
      jelly.hit(jx, jy, dx * 9 * quick, dy * 6 * quick, 90 * own);
      field.stroke(from.x, from.y, to.x, to.y, 17 * k, 8 * k);
    },
    click: (go, x, y) => {
      const p = onIt(x, y);
      const [jx, jy] = inJelly(p.x, p.y);
      if (go === 1) {
        field.press(p.x, p.y, 26 * k, 11 * k);
        jelly.burst(jx, jy, 1700 * own, 105 * own);
        jelly.hit(jx, s.ink.top, (p.x < mid ? 1 : -1) * 260 * own, 0, 300 * own);
        drops(p.x, p.y, 6, 330 * k, 14 * k);
      } else if (go === 2) {
        jump(leap);
        time.after(0.02, () => drops(mid, floor - 4 * k, 6, 200 * k, width * 0.7));
      } else {
        // Into many small cubes, and together again.
        const mine = ++turn;
        drops(mid, top + height * 0.6, 14, 430 * k, width * 0.4);
        time.over(0.4, (t) => {
          if (mine === turn) apart = 0.9 * easeOut(t);
        });
        time.over(0.62, (t) => {
          if (mine !== turn || t === 0) return;
          apart = 0.9 * (1 - t * t * (3 - 2 * t));
          if (t < 1) return;
          jelly.land(560 * own);
          jelly.hit(...inJelly(mid, top + height / 2), (rng() - 0.5) * 500 * own, 0, 260 * own);
        }, 0.72);
      }
    },
    alone: (n) => {
      if (n % 2) jelly.hit(...inJelly(left + width, top + height * 0.2), -760 * own, 60 * own, 130 * own);
      else jump(leap * 0.7);
    },
    step: (dt) => {
      if (hop > 0 || up > 0) {
        up -= gravity * dt;
        hop += up * dt;
        if (hop <= 0) {
          const hard = -up;
          [hop, up] = [0, hard > 260 * k ? hard * 0.3 : 0];
          jelly.land((hard * 0.95) / grow);
        }
      }
      const moves = jelly.step(dt);
      return moves || hop > 0 || up > 0;
    },
    values: () => {
      const push: number[] = [];
      for (let i = 0; i < COLS * ROWS; i++) push.push(jelly.x[i], jelly.y[i]);
      return { uK: own, uGrow: [foot[0], foot[1], grow], uNight: besideHim(s) ? 1 : 0, uFloor: floor, uHop: hop, uBreak: apart, uSpread: [0.55, Math.max(0.05, Math.min(0.5, (top - 30 * k) / height))], uFade: fade, uPush: push };
    },
  };
}

export const YELLOW_JELLY: SurfaceSpec = {
  id: "yellow-jelly", picture: "oCFBzoJTke5NoyzK0E2EoBC52l6",
  people: [[0.38, 0.15], [0.41, 0.13], [0.43, 0.18], [0.443, 0.33], [0.5, 0.4], [0.526, 0.34], [0.54, 0.28], [0.594, 0.33], [0.605, 0.42], [0.677, 0.4], [0.65, 0.28], [0.685, 0.26], [0.757, 0.49], [0.61, 0.63], [0.6, 0.92], [0.385, 0.92], [0.427, 0.74], [0.42, 0.5], [0.4, 0.24]],
  material: MATERIAL,
  uniforms: {
    uK: "float", uGrow: "vec3", uNight: "float", uFloor: "float", uHop: "float", uBreak: "float", uSpread: "vec2", uFade: "vec2", uPush: `vec4[${(COLS * ROWS) / 2}]`,
  },
  letters: "mine", heal: 2.2, rim: 0.3, alone: [0.4, 19, 31],
  area: (s) => {
    if (s.phone) return { left: 0, top: s.ink.top - 65, width: s.width, height: s.height };
    return { left: 0, top: 0, width: Math.max(fadeOf(s)[1], s.ink.left + s.ink.width * 1.5), height: s.height };
  },
  play,
};
