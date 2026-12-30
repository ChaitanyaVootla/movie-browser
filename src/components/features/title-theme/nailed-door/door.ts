/** The cabin door: how it hangs in this hero, how the wind and the hand move it, how boards are nailed on and torn off. The look is in door.glsl.ts. */
import { clamp, type Rect } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import type { Move } from "./aside";
import { DOOR_MATERIAL } from "./door.glsl";

/** In the still, shares: where his face begins, and the right end of the hat's brim. */
const [FACE, BRIM] = [0.52, 0.88];
/** Radians: how far it stands open at rest, held by boards, and in the storm. */
export const AJAR = 0.33;
const NAILED = 0.012;
const WIDE = 1.33;

/** He stands on the right; on narrow screens smaller, over the texts' right end. */
export const manBeside = (hero: { width: number; height: number }, still: Rect, titleRight: number): Move => {
  // Beside him there must be room for title and frame; where there is not, he is smaller and his hat leaves the picture.
  const room = hero.width - titleRight - 150;
  const scale = clamp(room / (still.width * (BRIM - FACE)), 0.6, 1);
  return { left: Math.max(hero.width - 14 - still.width * scale * BRIM, titleRight + 150 - still.width * scale * FACE), top: still.top, scale };
};

export function doorOf(s: SurfaceScene) {
  const inkRight = s.ink.left + s.ink.width;
  const inkFoot = s.ink.top + s.ink.height;
  const S = s.phone ? 0.6 : clamp(s.height / 540, 0.85, 1.35);
  const small = !s.phone && s.still.top + s.still.height < s.height - 40;
  const words = s.texts.filter((t) => t.top > inkFoot - 4);
  const said = Math.min(...words.map((t) => t.top), s.height);
  const line = Math.max(...words.map((t) => t.left + t.width), inkRight);
  const x0 = s.phone ? 7 : Math.max(10, s.ink.left - 30);
  const x1 = s.phone ? s.width - 24 : small ? inkRight + 52 : clamp(Math.max(inkRight + 84, line + 48), 0, s.still.left + 0.27 * s.still.width);
  const top = s.phone ? s.still.top + s.still.height - 44 : 20 * S;
  const eye = { x: x0 + (x1 - x0) * 1.42, y: s.ink.top + s.ink.height * 0.45, z: (x1 - x0) * 1.75 };
  const middle = (inkFoot + said) / 2;
  const battens: [number, number][] = [
    [s.phone ? top + 8 : Math.max(top + 30 * S, s.ink.top - 42 * S), s.phone ? 0.1 : 21 * S],
    [middle, clamp((said - inkFoot) / 2 - 5, 9, 23 * S)],
    [s.height - 8 * S, 22 * S],
  ];
  /** Where a point of the door (u from the hinge, v down) is seen when it stands open by `th`. */
  const seen = (u: number, v: number, th: number) => {
    const k = 1 / (1 - (u * Math.sin(th)) / eye.z);
    return { x: eye.x + (x0 + u * Math.cos(th) - eye.x) * k, y: eye.y + (v - eye.y) * k };
  };
  // The title is painted so that it stands where the page has it while the door is ajar.
  const back = (x: number) => (x - x0) / (Math.cos(AJAR) + ((x - eye.x) * Math.sin(AJAR)) / eye.z);
  const [a, b] = [back(s.ink.left), Math.min(back(inkRight), x1 - x0 - (s.phone ? 12 : 30 * S))];
  const paint = { x: (a + b) / 2, y: s.ink.top + s.ink.height / 2, k: (b - a) / s.ink.width };
  // Boards go from the door over the frame, clear of title and words.
  const half = s.phone ? 74 : clamp((x1 - x0) * 0.21, 84, 132);
  const at = (y: number) => ({ x: x1 - half + 32 * S, y });
  const slots = s.phone
    ? [at(middle - 2), at(s.height - 22)]
    : [at(battens[0][0] + 8 * S), at(middle - 4), at(Math.min(s.height - 60 * S, said + 118 * S))];
  // How much of the still is left, and where the wall goes over into it.
  // On a wide page the still begins further right than the wall would end: then the wall goes on into it.
  const on = Math.max(x1 + 44 * S, s.still.left + 0.05 * s.still.width);
  const edge: [number, number, number, number] = s.phone
    ? [-2, -1, top - 16, top + 34]
    : small
      ? [x1 + 22 * S, x1 + 92 * S, s.still.top + s.still.height * 0.66, s.still.top + s.still.height - 4]
      : [on, on + 146 * S, s.height * 8, s.height * 9];
  const union = (list: Rect[]): [number, number, number, number] => {
    const [l, t, r, b] = [Math.min(...list.map((q) => q.left)), Math.min(...list.map((q) => q.top)), Math.max(...list.map((q) => q.left + q.width)), Math.max(...list.map((q) => q.top + q.height))];
    return list.length ? [(l + r) / 2, (t + b) / 2, (r - l) / 2, (b - t) / 2] : [0, s.height * 2, 1, 1];
  };
  /** The running text, and the rows under it: middle and half size. */
  const cut = said + 48;
  const shades = [...union(words.filter((t) => t.top < cut)), ...union(words.filter((t) => t.top >= cut))];
  return { S, shades, x0, x1, top, wide: x1 - x0, eye, battens, seen, paint, half, slots, edge };
}

interface Board {
  slot: number;
  x: number;
  y: number;
  turn: number;
  /** 0 not there; 1 on the door, more = nearer to us. */
  near: number;
  lift: number;
  /** 0 whole, -1 and 1 its halves. */
  half: number;
  vx: number;
  vy: number;
  spin: number;
  seed: number;
  nails: [number, number];
}

const none = (): Board => ({ slot: -1, x: 0, y: 0, turn: 0, near: 0, lift: 0, half: 0, vx: 0, vy: 0, spin: 0, seed: 0.3, nails: [0, 0] });
const SNOW = [0.86, 0.91, 1] as const;
const WOOD = [0.5, 0.36, 0.23] as const;

/** `end`: the page's dark at the foot, sRGB, and how high it reaches. */
export function play({ scene: s, bits, time, rng }: Stage, end: readonly number[] = [0, 0, 0, 1]): Play {
  const uEnd = end.map((v, i) => (i > 2 ? v : v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const d = doorOf(s);
  const { S } = d;
  const boards = [none(), none(), none(), none()];
  const wind = { way: rng() * 900, now: 0, push: 0 };
  const shake = { x: 0, y: 0, vx: 0, vy: 0 };
  let [th, turn, held, hold, snow, plaster, free, storm] = [AJAR, 0, -9, AJAR, 0.55, 0, 0, 0];
  let clock = 0;
  let nailed = 0;
  bits.floor = () => Infinity;

  const edgeX = () => d.seen(d.wide, d.eye.y, th).x;
  const puff = (x: number, y: number, n: number, speed: number, angle: number, big = 1) => {
    bits.throw({ kind: "puff", n, x, y, wide: 26 * S, size: [9 * S, 60 * S * big], speed, angle, spread: 0.7, color: SNOW, life: 1.3 });
    bits.throw({ kind: "drop", n: n * 2, x, y, wide: 40 * S, size: [0.7, 2.1 * S], speed: speed * 1.3, angle, spread: 0.8, color: SNOW, life: 0.8 });
  };
  /** Snow bursts in through the gap, all along its height. */
  const burst = (hard: number) => {
    for (let i = 0; i < 5; i++) time.after(i * 0.05, () => puff(edgeX() + 8, d.top + (s.height - d.top) * (0.06 + 0.2 * i + 0.1 * rng()), Math.round(5 * hard), 520 * S * hard, Math.PI + 0.25, hard));
  };
  const jolt = (hard: number) => {
    shake.vx += between(rng, 60, 90) * hard * (rng() < 0.5 ? -1 : 1);
    shake.vy += 70 * hard;
  };
  const dust = (n: number) => bits.throw({ kind: "crumb", n, x: d.x0 + d.wide * 0.6, y: d.top + 6, wide: d.wide * 0.4, size: [0.8, 2.4 * S], speed: 40, angle: Math.PI / 2, spread: 0.6, color: [0.78, 0.82, 0.9] });
  /** It hits the frame. */
  const bang = (speed: number) => {
    const hard = clamp(Math.abs(speed) / 5, 0, 1);
    jolt(hard);
    snow = Math.max(0.35, snow - 0.12 * hard);
    if (hard > 0.12) {
      dust(Math.round(26 * hard));
      puff(d.x1, s.height * 0.55, Math.round(5 * hard), 300 * S * hard, Math.PI + 0.3, 0.7);
    }
  };
  const gust = (hard: number, seconds: number) => {
    time.over(seconds, (k) => (wind.push = k > 0.87 ? 0 : hard * Math.sin((Math.PI * k) / 0.87) ** 0.7));
  };

  const nail = (x: number, y: number) => {
    const taken = boards.filter((b) => b.near > 0 && b.half === 0).map((b) => b.slot);
    const slot = d.slots.map((_, i) => i).filter((i) => !taken.includes(i)).sort((a, b) => Math.abs(d.slots[a].y - y) - Math.abs(d.slots[b].y - y))[0] ?? 0;
    const b = boards[nailed++ % 2];
    const at = d.slots[slot];
    const lean = between(rng, 0.09, 0.15) * (rng() < 0.5 ? -1 : 1);
    Object.assign(b, none(), { slot, seed: rng() * 0.9 + 0.05, near: 1.5, x, y });
    time.over(0.24, (k) => {
      const q = 1 - (1 - k) ** 2;
      Object.assign(b, { x: x + (at.x - x) * q, y: y + (at.y - y) * q, near: 1.45 - 0.45 * k * k, lift: (1 - k) * 1.2, turn: lean + (1 - q) * 0.9 });
      if (k === 1) {
        jolt(0.35);
        held = clock;
        hold = NAILED;
      }
    });
    // Two blows a nail, first the door, then the frame.
    [0.42, 0.6, 0.84, 1.02].forEach((t, i) =>
      time.after(t, () => {
        const end = i < 2 ? 0 : 1;
        b.nails[end] = i % 2 ? 1 : 0.55;
        jolt(0.34);
        const px = at.x + (end ? 1 : -1) * (d.half - 22 * S);
        bits.throw({ kind: "crumb", n: 5, x: px, y: at.y, wide: 6, size: [0.8, 2.6 * S], speed: 170 * S, angle: -Math.PI / 2, spread: 1.4, color: WOOD });
        dust(4);
      }),
    );
  };
  const whole = () => boards.slice(0, 2).filter((b) => b.near > 0 && b.half === 0);
  /** All boards go at once: each in two, one half flies at us. */
  const tear = () => {
    whole().forEach((b, i) => {
      const other = boards[2 + i];
      Object.assign(other, b, { half: 1, nails: [0, 1], vx: 260 * S, vy: -140 * S, spin: 3.4, seed: b.seed * 0.7 + 0.1 });
      Object.assign(b, { half: -1, nails: [1, 0], vx: -720 * S * between(rng, 0.8, 1.1), vy: -210 * S * between(rng, 0.4, 1.3), spin: -between(rng, 4, 7) });
      bits.throw({ kind: "crumb", n: 24, x: b.x, y: b.y, wide: 26 * S, size: [1.2 * S, 5.5 * S], speed: 620 * S, angle: Math.PI + 0.4, spread: 1.1, color: WOOD, life: 1.6 });
    });
  };

  const step = (dt: number): boolean => {
    clock += dt;
    const grip = clock - held < 0.16;
    const shut = whole().length > 0;
    const rest = shut ? NAILED : AJAR;
    wind.now += (wind.push - wind.now) * Math.min(1, dt * (wind.push > wind.now ? 9 : 2.6));
    if (wind.push === 0 && wind.now < 0.012) wind.now = 0;
    wind.way += wind.now * dt * 620 * S;
    for (let left = dt; left > 1e-5; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      const blow = wind.now * (0.85 + 0.5 * Math.sin(clock * 13.1) * Math.sin(clock * 7.3 + 1));
      let a = (rest - th) * (shut ? 900 : 16) - turn * (shut ? 26 : 2.7);
      a += shut ? blow * 9 : blow * 17 * Math.max(0, 1 - th / 0.95);
      if (storm > 0) a += storm * 170 * (WIDE - th) - turn * 9;
      if (grip) a += (hold - th) * 420 - turn * 24;
      turn += a * h;
      th += turn * h;
      if (th < 0) {
        th = 0;
        bang(turn);
        turn *= -0.22;
      }
      if (th > WIDE + 0.04) {
        th = WIDE + 0.04;
        turn *= -0.3;
      }
      shake.vx += (-shake.x * 1500 - shake.vx * 22) * h;
      shake.vy += (-shake.y * 1500 - shake.vy * 22) * h;
      shake.x += shake.vx * h;
      shake.y += shake.vy * h;
    }
    const gone = clamp((th - 0.62) / 0.25, 0, 1);
    free += clamp(gone - free, -dt * 8, dt * 13);
    snow += (0.55 + 0.4 * wind.now - snow) * Math.min(1, dt * (wind.now > 0.2 ? 1.5 : 0.5));
    if (plaster > 0) plaster = Math.max(0, plaster - dt * 0.19);
    let flying = false;
    for (const b of boards) {
      if (b.near <= 0 || b.half === 0) continue;
      flying = true;
      b.vy += 1150 * S * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.turn += b.spin * dt;
      b.near += dt * (b.half < 0 ? 1.1 : 0.5);
      b.lift = Math.min(3, b.lift + dt * 5);
      if (b.y > s.height + 160 * S || b.x < -260 * S) b.near = 0;
    }
    const quiet = Math.abs(turn) < 0.004 && Math.abs(th - rest) < 0.003 && Math.abs(shake.vx) + Math.abs(shake.vy) < 1.5 && Math.abs(snow - 0.55) < 0.02;
    if (quiet && wind.now === 0 && !grip && storm === 0) {
      [th, turn, shake.x, shake.y, shake.vx, shake.vy] = [rest, 0, 0, 0, 0, 0];
      return flying || plaster > 0 || free > 0;
    }
    return true;
  };

  let bored = 0;
  return {
    stroke: ({ from, to, speed }) => {
      const dx = to.x - from.x;
      if (storm > 0) return;
      if (clock - held > 0.16) hold = th;
      held = clock;
      const fast = clamp(speed / 1800, 0, 1);
      wind.now = Math.max(wind.now, 0.25 + 0.7 * fast);
      if (whole().length) {
        // Nailed shut: it only works against the boards.
        hold = clamp(NAILED - (dx / d.wide) * 1.5, 0, 0.05);
        if (rng() < 0.15 + fast * 0.3) jolt(0.12 + 0.3 * fast);
        return;
      }
      // Its edge goes with the hand: to the right it closes, to the left it comes open.
      hold = clamp(hold - (dx / d.wide) * (1.5 + fast), 0, 0.98);
      if (Math.abs(dx) > 6 && rng() < 0.1 + 0.35 * fast) puff(edgeX() + 6, to.y, 2 + Math.round(3 * fast), (260 + 420 * fast) * S, dx < 0 ? Math.PI + 0.2 : Math.PI - 0.5, 0.7);
    },
    click: (go, x, y) => {
      bored = 0;
      if (go < 3) {
        gust(0.3, 0.9);
        nail(x, y);
        return;
      }
      // The boards creak, then everything goes.
      gust(1, 2.5);
      jolt(0.6);
      time.after(0.16, () => {
        tear();
        held = -9;
        storm = 1;
        turn = 5;
        jolt(1);
        burst(1.35);
      });
      time.after(0.75, () => burst(1.1));
      time.after(2.35, () => {
        storm = 0;
        plaster = 0.95;
        turn = -3.2;
      });
    },
    alone: () => {
      if (whole().length) {
        // It wants in. The second time a board does not hold.
        gust(0.75, 1.7);
        [0.15, 0.5, 0.8].forEach((t) => time.after(t, () => jolt(0.55)));
        if (++bored > 1) {
          bored = 0;
          time.after(0.85, () => {
            tear();
            turn = 3.4;
            burst(0.9);
          });
        }
        return;
      }
      gust(0.95, 1.9);
      time.after(0.12, () => burst(0.75));
    },
    step,
    values: () => ({
      uDoor: [d.x0, d.x1, d.top, th],
      uEye: [d.eye.x, d.eye.y, d.eye.z],
      uWood: [edgeX(), s.phone ? 58 : 92 * S, d.wide / (s.phone ? 5 : 6), S],
      uBatten: d.battens.flat(),
      uInkAt: [d.paint.x, d.paint.y, d.paint.k],
      uWind: [wind.way, wind.now],
      uShake: [shake.x, shake.y],
      uSnow: snow,
      uEnd,
      uPlaster: plaster,
      uFree: free,
      uWords: d.shades,
      uLamp: [s.ink.left + s.ink.width * (s.phone ? 0.4 : 0.34), s.ink.top - 30 * S, 330 * S, 1.5],
      uEdge: d.edge,
      uBoard: boards.flatMap((b) => [b.x, b.y, b.turn, b.near]),
      uPart: boards.flatMap((b) => [b.half, d.half, b.lift, b.seed]),
      uNails: [...boards[0].nails, ...boards[1].nails],
    }),
  };
}

export const DOOR: SurfaceSpec = {
  id: "nailed-door",
  picture: "cDxcPmqwhAfpdHFB8mvIqDZslT9",
  letters: "mine",
  heal: 0,
  rim: 0,
  alone: [0.4, 23, 34],
  follow: true,
  people: [[0.345, 0.115], [0.5, 0], [0.77, 0], [0.765, 0.2], [0.885, 0.43], [0.76, 0.6], [0.78, 1], [0.14, 1], [0.2, 0.8], [0.265, 0.65], [0.31, 0.47], [0.39, 0.36], [0.44, 0.22]],
  material: DOOR_MATERIAL,
  uniforms: {
    uDoor: "vec4", uEye: "vec3", uWood: "vec4", uBatten: "vec2[3]", uInkAt: "vec3", uWind: "vec2", uShake: "vec2", uSnow: "float", uPlaster: "float", uFree: "float", uEnd: "vec4",
    uLamp: "vec4", uWords: "vec4[2]", uEdge: "vec4", uBoard: "vec4[4]", uPart: "vec4[4]", uNails: "vec4",
  },
  area: (s) => {
    const { edge } = doorOf(s);
    return s.phone ? { left: 0, top: edge[2] - 2, width: s.width, height: s.height - edge[2] + 2 } : edge[2] > s.height ? { left: 0, top: 0, width: edge[1] + 4, height: s.height } : { left: 0, top: 0, width: s.width, height: s.height };
  },
  play: (stage) => play(stage),
};
