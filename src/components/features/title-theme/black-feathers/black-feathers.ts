/** Black Swan: the poster's white goes on as a white wing; black feathers push up through it, and a hand turns them over. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { MATERIAL } from "./material";
import { MOST_LOOSE, Plucked } from "./plucked";

/** Where the black ends at rest, always clear of the title: its line's height, from which x it falls away, how steeply. */
function frontOf(s: SurfaceScene, k: number): readonly [number, number, number] {
  const below = s.texts.filter((r) => r.top > s.ink.top);
  const top = below.reduce((m, r) => Math.min(m, r.top), s.ink.top + s.ink.height + 40 * k);
  const right = below.reduce((m, r) => Math.max(m, r.left + r.width), s.ink.left + s.ink.width);
  // The tagline follows closely on a phone: there the black begins nearer to the title, or its first line stands on the edge.
  const line = Math.max(s.ink.top + s.ink.height + (s.phone ? 7 : 16), top - 12 * k);
  return s.phone ? [line, 9999, 0] : [line, right + 6, 0.5];
}

function play({ scene: s, field, time, rng, toPeople, toLetters }: Stage): Play {
  const k = clamp(s.ink.width / 500, 0.62, 1.3);
  const front = frontOf(s, k);
  const edge = s.phone ? s.still.top + 0.86 * s.still.height : Math.min(s.width * 0.56, ...s.people.map((p) => p.x + 34));
  const loose = new Plucked(rng, k);
  const gust = { at: 0, much: 0 };
  const take = { x: 0, y: 0, far: 0 };
  let beat = 0;
  /** 1 while it plays by itself: then no black feather may touch the letters. */
  let quiet = 1;
  const onWing = (x: number, y: number) => (s.phone ? y > edge - 10 : x < edge + 20 && toPeople(x, y) > 6);
  const isBlack = (x: number, y: number) => y > front[0] + 10 + Math.max(0, x - front[1]) * front[2];
  const blow = (much: number) => time.over(1.5, (t) => Object.assign(gust, { at: t, much: much * Math.min(1, (1 - t) * 6) }));
  const wingBeat = (seconds: number, much: number) => time.over(seconds, (t) => (beat = much * Math.sin(t * Math.PI * 2) * (1 - t) ** 0.6));
  let ruffled = 0;
  return {
    stroke: ({ from, to, speed }) => {
      if (!onWing(to.x, to.y)) return;
      quiet = 0;
      field.stroke(from.x, from.y, to.x, to.y, (34 + 12 * Math.min(1, speed / 1800)) * k, 10);
      ruffled += Math.hypot(to.x - from.x, to.y - from.y);
      if (ruffled < 420 * k) return;
      ruffled = 0;
      loose.pluck(to.x, to.y, isBlack(to.x, to.y) ? 1 : 0, { x: (to.x - from.x) * 14, y: -170 * k });
    },
    click: (go, x, y) => {
      quiet = 0;
      // Beside the wing one comes down out of the air.
      const there = onWing(x, y);
      const dark = isBlack(x, y) ? 1 : 0;
      if (go === 1) {
        if (there) field.press(x, y, 48 * k, 10);
        loose.pluck(x, y, there ? 1 - dark : 1, { x: between(rng, -90, 90) * k, y: -330 * k });
        wingBeat(0.7, 0.25);
      } else if (go === 2) {
        if (there) time.over(0.22, (t) => field.press(x, y, (40 + 74 * t) * k, 10));
        for (let i = 0; i < 6; i++) time.after(i * 0.035, () => loose.pluck(x + between(rng, -40, 40) * k, y + between(rng, -30, 30) * k, i % 2, { x: between(rng, -420, 420) * k, y: between(rng, -520, -200) * k }));
        blow(1.1);
      } else {
        // The black takes the wing from the click outwards, beats once, and lets the white come back.
        Object.assign(take, { x, y });
        const far = Math.max(x, s.width * 0.6 - x, s.height * 0.6) / (300 * k) + 1;
        time.over(0.75, (t) => (take.far = far * t));
        time.after(0.45, () => wingBeat(1.3, 0.75));
        for (let i = 0; i < 5; i++) time.after(0.2 + i * 0.09, () => loose.pluck(s.ink.left + rng() * s.ink.width, s.ink.top - 20 * k, 0, { x: between(rng, -200, 260) * k, y: between(rng, -420, -160) * k }));
        time.over(1.5, (t) => (take.far = far * (1 - t * t * (3 - 2 * t))), 2.1);
      }
    },
    alone: (turn) => {
      quiet = 1;
      blow(0.8);
      // Black ones push through the white, here and there, one after the other.
      for (let i = 0; i < 5; i++) {
        time.after(0.25 + i * 0.16, () => {
          // Above the title, or beside it; the shader keeps every whole feather 20 px off the letters.
          const beside = i % 2 === 1;
          const right = s.ink.left + s.ink.width;
          const [x, y] = s.phone
            ? [s.width * (beside ? between(rng, 0.9, 1) : between(rng, 0, 0.1)), between(rng, edge - 24, s.ink.top)]
            : beside ? [between(rng, right + 50 * k, Math.max(right + 60 * k, edge - 30)), between(rng, 60, front[0] - 70 * k)] : [edge * between(rng, 0.08, 0.9), between(rng, 20, Math.max(40, s.ink.top - 100 * k))];
          if (toLetters(x, y) < 22) return;
          time.over(0.5, (t) => field.press(x, y, 30 * k * t + 8, 10));
        });
      }
      if (turn % 2 === 1) time.after(0.5, () => loose.pluck(s.phone ? s.width * 0.8 : edge * 0.86, s.phone ? edge + 10 : 60, 0, { x: -60 * k, y: 0 }));
    },
    step: (dt) => loose.step(dt),
    values: () => {
      const { at, how } = loose.numbers();
      return {
        uK: k, uQuiet: quiet, uFront: front, uEdge: edge, uTake: [take.x, take.y, take.far], uGust: [gust.at, gust.much], uBeat: beat, uLoose: at, uLooseHow: how,
        uDirW: s.phone ? [0.5, -0.866] : [0.94, 0.342], uDirB: s.phone ? [-0.26, -0.966] : [0.36, -0.933],
      };
    },
  };
}

export const BLACK_FEATHERS: SurfaceSpec = {
  id: "black-feathers", picture: "g0geLM1zXpLb9mpqKw1ePcA5bTJ",
  people: [[0.27, 1], [0.35, 0.93], [0.42, 0.87], [0.43, 0.78], [0.385, 0.62], [0.36, 0.47], [0.37, 0.33], [0.35, 0.2], [0.41, 0.07], [0.49, 0], [0.57, 0.08], [0.63, 0.24], [0.62, 0.55], [0.58, 0.78], [0.59, 0.88], [0.73, 1]],
  material: MATERIAL,
  uniforms: {
    uK: "float", uQuiet: "float", uFront: "vec3", uEdge: "float", uTake: "vec3", uGust: "vec2", uBeat: "float", uLoose: `vec4[${MOST_LOOSE}]`, uLooseHow: `vec3[${MOST_LOOSE}]`,
    uDirW: "vec2", uDirB: "vec2",
  },
  letters: "mine", heal: 4.5, rim: 0, alone: [0.8, 10, 24],
  // Where the title stands on her (a tablet) there is no wing, only what falls: all of the hero.
  area: (s) => ({ left: 0, top: 0, width: s.phone || s.ink.left + s.ink.width > s.width * 0.6 ? s.width : s.width * 0.64, height: s.height }),
  play,
};
