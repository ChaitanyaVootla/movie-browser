/** Reservoir Dogs: the picture's four coloured shadows, and white and brown, as six thick paints that run down round the title. */
import { clamp } from "../kit/geometry";
import { between } from "../kit/rng";
import type { Play, Stage, SurfaceSpec } from "../kit/surface";
import { MATERIAL, MOST_DRIPS } from "./material";
import { MOST_SMEARS, Smears } from "./smears";
import { paintEnd } from "./still-shift";

type Color = readonly [number, number, number];
/** The shader's six as they look on the screen, for the drops: brown, pink, yellow, blue, orange, white. */
const PAINTS: readonly Color[] = [[0.53, 0.28, 0.14], [0.87, 0.36, 0.56], [0.93, 0.7, 0.19], [0.33, 0.63, 0.87], [0.9, 0.4, 0.13], [0.93, 0.92, 0.88]];
/** Between two letters of the big word, shares of the logo's width: each letter stands in one paint. */
const GAPS = [-0.012, 0.2515, 0.4985, 0.7485, 1.012] as const;
/** What a click throws: never brown, the letters would be lost in it. */
const THROWN = [5, 2, 3, 1, 4] as const;

const easeOut = (t: number) => 1 - (1 - t) ** 3;

function play({ scene: s, field, bits, time, rng }: Stage): Play {
  const k = clamp(s.ink.width / 500, 0.56, 1.1);
  const { ink, phone, still } = s;
  const gaps = GAPS.map((g) => ink.left + g * ink.width);
  // Where there is no room left of the picture's white wall, that wall is the white one.
  const wall = still.left + 0.186 * still.width;
  const edges = [-60, ...gaps, phone ? s.width + 60 : Math.max(gaps[4] + 2, Math.min(paintEnd(ink.left, ink.width), wall - 6))];
  const below = s.texts.filter((r) => r.top > ink.top + ink.height * 0.85);
  const text = [Math.min(s.height, ...below.map((r) => r.top)), Math.max(0, ...below.map((r) => r.left + r.width))];
  const textLeft = Math.min(s.width, ...below.map((r) => r.left));
  const sheet = Math.min(ink.top + ink.height + 5 * k, text[0] - 16 * k);
  const top = phone ? Math.min(still.top + still.height * 0.8, ink.top - 58) : -80;
  const smears = new Smears(40 * k, 46 * k);

  const drips = Array.from({ length: MOST_DRIPS }, (_, i) => {
    const c = Math.floor(i / 3);
    const [from, to] = [Math.max(6, edges[c]), Math.min(s.width - 6, edges[c + 1])];
    const x = to - from < 24 ? -999 : from + (to - from) * ((i % 3) * 0.32 + 0.18 + 0.1 * (rng() - 0.5));
    const r = (i % 3 === 1 ? between(rng, 8, 11) : between(rng, 5, 7.5)) * k;
    // Beside the texts they run far down, over them they stop; a few go on in the dark behind.
    const free = x + r < textLeft - 4 || x - r > text[1] + 8;
    const short = Math.max(sheet + 4 * k, text[0] - r - between(rng, 7, 16) * k);
    const rest = free ? sheet + (s.height - sheet) * between(rng, 0.35, 0.8) : rng() < 0.3 ? between(rng, text[0] + 50 * k, s.height - 70 * k) : short;
    return { c, x, r: Math.min(r, (to - from) * 0.2), rest, more: 0, free };
  });
  const columns = PAINTS.map(() => ({ front: -300, end: -200, swell: -200, much: 0 }));
  const blobs = [0, 1, 2].map(() => ({ x: 0, y: 0, r: 0, color: 0, run: 0, small: 1, seed: 1, thick: 1, id: 0 }));
  const right = phone ? s.width + 999 : still.left + 0.395 * still.width;
  const wide = Math.max(40, (s.width - right) / 6);
  let flow = 0;
  let count = 0;
  let thrown = 0;

  const columnAt = (x: number) => edges.findIndex((_, i) => x < (edges[i + 1] ?? Infinity));
  /** A thick wave runs down one paint, its drips get longer and let a drop go. */
  const wave = (c: number, delay: number) => {
    const col = columns[c];
    const from = Math.max(top, -40) - 40 * k;
    time.over(1.5, (t) => {
      col.swell = from + (sheet + 30 * k - from) * t ** 1.5;
      col.much = t >= 1 ? 0 : Math.min(1, t * 5) * Math.min(1, (1 - t) * 4);
    }, delay);
    drips.forEach((d, i) => {
      if (d.c !== c) return;
      const far = (d.free ? 34 : 9) * k * (0.6 + 0.8 * rng());
      const at = delay + 1.25 + 0.25 * rng();
      time.over(0.8, (t) => (d.more = Math.max(d.more, far * easeOut(t))), at);
      time.over(2.4, (t) => (d.more = far * (1 - t) ** 2), at + 0.85);
      if (i % 3 === 1 || d.free) {
        time.after(at + 0.8, () => {
          bits.throw({ kind: "drop", n: 1, x: d.x, y: d.rest + d.more + d.r, wide: 1, size: [d.r * 0.5, d.r * 0.6], speed: 20, angle: Math.PI / 2, spread: 0.05, color: PAINTS[c], life: 1.2 });
        });
      }
    });
  };
  const splash = (x: number, y: number, r: number) => {
    const b = blobs[count % blobs.length];
    const id = ++count;
    // Another colour than the paints it lands on.
    const under = [x - r, x, x + r].map((v) => (y < sheet ? columnAt(v) : -1));
    let color: number = THROWN[thrown++ % THROWN.length];
    for (let i = 0; i < 4 && under.includes(color); i++) color = THROWN[thrown++ % THROWN.length];
    Object.assign(b, { x, y, color, run: 0, small: 1, seed: 1 + rng() * 9, thick: 1, id });
    const mine = (f: (t: number) => void) => (t: number) => {
      if (b.id === id) f(t);
    };
    time.over(0.24, mine((t) => (b.r = r * (0.35 + 0.65 * easeOut(t) + 0.12 * Math.sin(Math.PI * t)))));
    time.over(2.6, mine((t) => (b.run = r * 2.3 * (1 - (1 - t) ** 2.2))), 0.18);
    time.over(1.5, mine((t) => {
      b.thick = 1 - t;
      b.r = t >= 1 ? 0 : r * (1 - 0.75 * t * t);
      b.small = 1 - t;
    }), 5);
    bits.throw({ kind: "drop", n: 18, x, y, wide: r * 0.8, size: [2 * k, 7 * k], speed: 520 * k, angle: -Math.PI / 2, spread: 3.1, color: PAINTS[color], life: 1.1 });
  };

  return {
    stroke: ({ from, to, speed }) => {
      smears.draw(from, to);
      field.stroke(from.x, from.y, to.x, to.y, 15 * k, 5 * k);
      if (speed > 900 && rng() < 0.4 && to.y < sheet && to.x < edges[6]) {
        const c = clamp(columnAt(to.x), 0, 5);
        bits.throw({ kind: "drop", n: 2, x: to.x, y: to.y, wide: 16 * k, size: [1.5 * k, 4 * k], speed: 260, angle: Math.atan2(to.y - from.y, to.x - from.x), spread: 0.7, color: PAINTS[c], life: 0.9 });
      }
    },
    click: (go, x, y) => {
      if (go < 3) {
        splash(x, y, (go === 1 ? 50 : 72) * k);
        columns.forEach((_, c) => wave(c, 0.1 + 0.05 * Math.abs(((edges[c] + edges[c + 1]) / 2 - x) / (90 * k))));
        return;
      }
      // Everything at once: all six pour down on both sides of the men, over the title too, and run off.
      splash(x, y, 60 * k);
      const from = Math.max(top, -10) - 60 * k;
      const far = s.height + 160 * k;
      columns.forEach((col, c) => {
        const wait = 0.06 + 0.055 * ((c * 5) % 6);
        time.over(0.95, (t) => {
          col.front = from + (far - from) * t ** 1.35;
          if (t < 0.5) col.end = from - 60 * k;
        }, wait);
        time.over(1.05, (t) => {
          col.end = from - 60 * k + (far + 60 * k - from) * t ** 1.5;
          if (t >= 1) Object.assign(col, { front: -300, end: -200 });
        }, wait + 0.52);
        time.after(wait + 0.86, () => {
          const at = (edges[c] + edges[c + 1]) / 2;
          bits.throw({ kind: "drop", n: 6, x: Math.max(10, at), y: s.height - 8, wide: 60 * k, size: [2 * k, 6 * k], speed: 430 * k, angle: -Math.PI / 2, spread: 0.6, color: PAINTS[c], life: 1 });
        });
        wave(c, wait + 1.5);
      });
    },
    alone: (n) => {
      const start = flow;
      time.over(3, (t) => (flow = start + 0.5 * (t * t * (3 - 2 * t))));
      for (let c = 0; c < 6; c++) wave(c, 0.13 * (n % 2 ? 5 - c : c));
    },
    step: (dt) => smears.step(dt),
    values: () => ({
      uEdge: [...edges, 0], uSheet: [top, sheet, s.height + 9, k], uText: text, uRight: [right, wide], uFlow: flow,
      uDrip: drips.flatMap((d) => [d.x, d.rest + d.more, d.r, 0]), uSmear: smears.numbers(),
      uGush: columns.flatMap((c) => [c.front, c.end, c.swell, c.much]),
      uBlob: blobs.flatMap((b) => [b.x, b.y, b.r, b.color]), uBlobRun: blobs.flatMap((b) => [b.run, b.small, b.seed, b.thick]),
    }),
  };
}

export const SIX_PAINTS: SurfaceSpec = {
  id: "six-paints", picture: "aEqbFDt6dYL0PU9R87DI6JIvqIP",
  people: [[0.2, 0.5], [0.2, 0.2], [0.215, 0.13], [0.25, 0.14], [0.3, 0.115], [0.345, 0.125], [0.375, 0.2], [0.38, 0.36], [0.37, 0.49], [0.3, 0.51]],
  material: MATERIAL,
  uniforms: {
    uEdge: "vec4[2]", uSheet: "vec4", uText: "vec2", uRight: "vec2", uFlow: "float", uDrip: `vec4[${MOST_DRIPS}]`, uSmear: `vec4[${MOST_SMEARS}]`,
    uGush: "vec4[6]", uBlob: "vec4[3]", uBlobRun: "vec4[3]",
  },
  letters: "mine", heal: 2.4, rim: 0.5, alone: [0.5, 8, 18], play,
};
