/** Black Mirror: a screen that is switched off, with us in it. How it looks: glass.glsl.ts; where it breaks: cracks.ts. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { crackOf, crackThrough, openOf, starOf, type Crack, type Piece } from "./cracks";
import { GLASS_MATERIAL, MOST_PIECES } from "./glass.glsl";

/** The cuts in this logo's letters, px of a 1000 px wide copy (404 high): the upper one through A, C and K, the lower one through M and I. */
const UPPER = [[830, 134], [785, 126], [670, 107], [560, 82], [440, 58], [345, 40]] as const;
const LOWER = [[-150, 172], [-60, 214], [20, 252], [120, 293], [205, 328], [300, 364], [395, 398], [470, 416]] as const;
/** Ends of the two long cracks in the still, shares of it. */
const LONG = [[0.262, 0.427], [0.243, 0.429]] as const;
const SHORT = [[0.282, 0.55], [0.26, 0.561]] as const;
/** So long the hand has to rest until somebody is there again, s, and how much nearer each time (0 = far, 1 = at our shoulder). */
const WAITS = 1.5;
const NEARER = 0.2;

/** A hovering hand: the kit tells a prop only of pressed ones. The layer counts its moves here. */
export const watched = { moves: 0 };

export function placesOf(s: SurfaceScene) {
  const k = clamp(s.still.height / 540, 0.5, 1.5);
  const right = s.ink.left + s.ink.width;
  if (s.phone) return { k: 0.56, x: s.width * 0.25, y: 50 };
  const most = s.still.left + 0.4 * s.still.width;
  // Where the picture reaches behind the title he stands over it, at the left.
  if (most < right * 0.6) return { k: Math.min(k, 1), x: s.width * 0.2, y: s.height * 0.15 };
  return { k, x: Math.min(right + 185 * k, most), y: s.still.top + 0.235 * s.still.height };
}

/** Middle and height of the head, css px: in the room, or right behind the letters. */
export function somebodyAt(s: SurfaceScene, near: number, behind: boolean): [x: number, y: number, head: number] {
  const { k, x, y } = placesOf(s);
  if (behind) {
    const head = (s.phone ? 150 : 206) * k * (1 + 0.09 * near);
    return [s.ink.left + s.ink.width * 0.5, s.ink.top - head * 0.1, head];
  }
  const head = (142 + 88 * near) * k;
  return [x + 10 * near * k, y + (20 + 24 * near) * k, head];
}

/** The crack that was there before us: from the picture through the letters. */
export function standing(s: SurfaceScene): Piece[] {
  const letter = ([u, v]: readonly [number, number]) => ({ x: s.ink.left + (u / 1000) * s.ink.width, y: s.ink.top + (v / 404) * s.ink.height });
  const still = ([u, v]: readonly [number, number]) => ({ x: s.still.left + u * s.still.width, y: s.still.top + v * s.still.height });
  const upper = UPPER.map(letter);
  const from = s.phone ? [{ x: s.width * 0.72, y: s.still.top + s.still.height * 0.87 }] : LONG.map(still);
  const [a, b] = [from[from.length - 1], upper[0]];
  // It comes out of the picture, or ends on its own where the picture's crack begins behind the letters.
  const way = a.x - b.x;
  const lead = way > 60 ? [...from, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 5 }] : way > 8 ? from : [{ x: b.x + s.ink.width * 0.16, y: b.y + s.ink.height * 0.07 }];
  const long = [...lead, ...upper];
  const pieces = [...crackThrough(long, 1.5, 3.1), ...crackThrough(LOWER.map(letter), 1.7, 8.4)];
  if (s.phone) return pieces;
  const [c, d] = SHORT.map(still);
  return [...pieces, ...crackThrough([c, d, { x: d.x - s.still.width * 0.075, y: d.y + s.still.height * 0.045 }], 0.8, 5.7)];
}

function play({ scene: s, field, bits, time, rng, now }: Stage): Play {
  const { k, x: gx, y: gy } = placesOf(s);
  const smooth = (v: number) => v * v * (3 - 2 * v);
  const old = crackOf(standing(s), true);
  const size = (s.phone ? 120 : 190) * k;
  let stars: { crack: Crack; at: [number, number]; blow: number; heal: boolean }[] = [];
  let [run, light, cold] = [0, 1, 0];
  const dead = { x: 0, much: 0 };
  const him = { here: 1, near: 0, tilt: 0.05, behind: false, movedAt: -99, sure: -99, seen: watched.moves };
  let busy = false;
  const nearer = (much: number) => (him.near = him.near > 0.95 ? 0 : Math.min(1, him.near + much));
  /** The light behind us fails for a moment. */
  const dark = (then: () => void) => {
    time.over(0.45, (v) => (light = 1 - 0.93 * smooth(v)));
    time.after(0.75, then);
    time.over(0.9, (v) => (light = 0.07 + 0.93 * smooth(v)), 0.9);
  };

  const chips = (x: number, y: number, n: number, speed: number) =>
    bits.throw({ kind: "crumb", n, x, y, wide: 8 * k, size: [0.8, 2.4], speed: speed * k, angle: -Math.PI / 2, spread: Math.PI, color: [0.8, 0.9, 0.96], life: 0.9 });
  const strike = (x: number, y: number, rays: number) => {
    const star = { crack: starOf({ x, y }, size, rays, 7, rng), at: [x, y] as [number, number], blow: 0, heal: false };
    const count = () => old.pieces.length + stars.reduce((n, o) => n + o.crack.pieces.length, 0) + star.crack.pieces.length;
    while (stars.length && (stars.length > 1 || count() > MOST_PIECES)) stars.shift();
    stars.push(star);
    time.over(0.42, (v) => {
      star.crack.front = star.crack.long * (1 - (1 - v) ** 2.4);
      star.blow = Math.min(1, v * 8);
      run = v < 1 ? 1 - v : 0;
    });
    // The glass closes again, from the ends to the middle.
    time.over(2.6, (v) => {
      if (star.heal) return;
      star.crack.front = star.crack.long * (1 - smooth(v));
      star.blow = 1 - smooth(clamp((v - 0.45) / 0.55, 0, 1));
      if (v === 1) stars = stars.filter((o) => o !== star);
    }, 6.5);
    chips(x, y, 9, 150);
    time.after(0.07, () => chips(x, y, 6, 70));
    return star;
  };

  return {
    stroke: ({ from, to, speed }) => {
      him.movedAt = now();
      field.stroke(from.x, from.y, to.x, to.y, (54 - 14 * Math.min(1, speed / 2200)) * Math.max(0.75, k), 11);
    },
    click: (go, x, y) => {
      strike(x, y, go === 2 ? 8 : 9);
      if (go === 1 || busy) him.movedAt = now();
      else if (go === 2) {
        // The light fails. When it burns again, somebody stands at our shoulder, whatever the hand does.
        Object.assign(dead, { x, much: 1 });
        time.over(1.5, (v) => (dead.much = v < 1 ? (1 - v) ** 1.4 : 0));
        him.sure = now() + 0.7;
        dark(() => {
          Object.assign(him, { near: 1, here: 1, tilt: 0.13, sure: now() + 2.6 });
        });
      } else {
        // Dark. Then the glass itself lights up, and somebody stands right behind the letters.
        busy = true;
        time.over(0.4, (v) => (light = 1 - smooth(v)));
        time.over(0.4, (v) => (him.here = Math.min(him.here, 1 - v)));
        time.after(1.05, () => Object.assign(him, { behind: true, here: 1, near: 0, tilt: 0 }));
        time.over(1.1, (v) => (cold = smooth(v)), 1.1);
        time.over(3.2, (v) => Object.assign(him, { near: v, tilt: 0.12 * smooth(v) }), 1.7);
        time.over(0.35, (v) => (cold = 1 - smooth(v)), 4.9);
        time.after(5.35, () => Object.assign(him, { behind: false, here: 0, near: 0, tilt: 0.05, movedAt: now() + 1.2 }));
        time.over(1.4, (v) => (light = smooth(v)), 5.7);
        time.after(7.2, () => (busy = false));
      }
    },
    // We did nothing. The light fails, and it is nearer.
    alone: () => {
      if (!busy) dark(() => nearer(0.25));
    },
    step: (dt) => {
      if (him.seen !== watched.moves) [him.seen, him.movedAt] = [watched.moves, Math.max(him.movedAt, now())];
      if (busy) return true;
      const rests = now() - him.movedAt;
      const want = now() < him.sure || rests > WAITS ? 1 : 0;
      if (want && him.here < 0.02 && now() >= him.sure) {
        nearer(NEARER);
        him.tilt = between(rng, -0.08, 0.1);
      }
      // Gone at once, back so slowly that one is never sure.
      him.here += (want - him.here) * (1 - Math.exp(-dt * (want ? 2.1 : 15)));
      if (Math.abs(want - him.here) < 0.012) him.here = want;
      return him.here !== want || rests < WAITS + 0.1 || now() < him.sure;
    },
    values: () => {
      const [a, b] = [new Array<number>(MOST_PIECES * 4).fill(0), new Array<number>(MOST_PIECES * 4).fill(0)];
      const blows = new Array<number>(8).fill(0);
      let n = 0;
      for (const crack of [old, ...stars.map((o) => o.crack)])
        for (const p of crack.pieces) {
          if (n >= MOST_PIECES) break;
          a.splice(n * 4, 4, p.a.x, p.a.y, p.b.x, p.b.y);
          b.splice(n * 4, 4, openOf(p, crack.front), p.wide, p.seed, p.tip ? 1 : 0);
          n++;
        }
      stars.forEach((o, i) => blows.splice(i * 4, 4, o.at[0], o.at[1], 27 * k, o.blow));
      return {
        uGlass: [gx, gy, k], uRoomLight: light, uCold: cold, uSomebody: somebodyAt(s, him.near, him.behind), uTilt: him.tilt, uHere: him.here,
        uPiece: a, uPieceB: b, uMany: n, uRun: run, uDead: [dead.x, dead.much], uBlow: blows,
      };
    },
  };
}

export const BLACK_GLASS: SurfaceSpec = {
  id: "black-glass",
  picture: "mh6gP5cljG1WzlFQqe2S0pKHjP6",
  people: [],
  material: GLASS_MATERIAL,
  uniforms: {
    uGlass: "vec3", uRoomLight: "float", uCold: "float", uSomebody: "vec3", uTilt: "float", uHere: "float",
    uPiece: `vec4[${MOST_PIECES}]`, uPieceB: `vec4[${MOST_PIECES}]`, uMany: "float", uRun: "float", uDead: "vec2", uBlow: "vec4[2]",
  },
  letters: "mine",
  heal: 3.4,
  rim: 0,
  alone: [0.4, 20, 32],
  follow: true,
  play,
};
