/** The Amazing Spider-Man 2: a man of electricity. Every touch traps a discharge in the block of acrylic round the title. */
import { clamp, type Point } from "../kit/geometry";
import type { Play, Stage, SurfaceScene, SurfaceSpec } from "../kit/surface";
import { Figures, type Life } from "./figures";
import { LAMPS, MATERIAL } from "./material";
import { growTree, makeNet, type Box, type Growth } from "./tree";

export const PICTURE = "u7SeO6Y42P7VCTWLhpnL96cyOqd";
/** Where the people begin in the still. */
export const WOMAN = 0.332;
const PEOPLE: readonly (readonly [number, number])[] = [
  [0.35, 1], [0.335, 0.76], [0.335, 0.4], [0.345, 0.33], [0.352, 0.18], [0.385, 0.11], [0.43, 0.13], [0.455, 0.22], [0.47, 0.165], [0.52, 0.17], [0.535, 0.29], [0.585, 0.17], [0.64, 0.17], [0.66, 0.35], [0.67, 0.65], [0.61, 0.73], [0.58, 1],
];

interface Block extends Box {
  /** Where the back runs to, and how far. */
  away: readonly [number, number, number];
}

/** The block has room above the title for the figure; its back leans away to the right. */
export function placeBlock(s: SurfaceScene): Block {
  const { left, top, width, height } = s.ink;
  const bottom = top + height + (s.phone ? 12 : 22);
  if (s.phone) return { x0: Math.max(5, left - 9), x1: Math.min(s.width - 5, left + width + 9), y0: Math.max(80, top - 38), y1: bottom, away: [s.width * 0.5, top - 190, 0.14] };
  const man = Math.min(...s.people.map((p) => p.x));
  const x1 = Math.max(left + width + 14, Math.min(left + width + 150, man - 74));
  return { x0: Math.max(10, left - 28), x1, y0: Math.max(64, top - 152), y1: bottom, away: [x1 + 230, Math.max(64, top - 152) - 200, 0.15] };
}

const onEdge = (b: Box, p: Point): Point => ({ x: clamp(p.x, b.x0 + 4, b.x1 - 4), y: clamp(p.y, b.y0 + 4, b.y1 - 4) });

function play(stage: Stage, canvas: HTMLCanvasElement | null): Play {
  const { scene: s, bits, time, rng, toLetters } = stage;
  const b = placeBlock(s);
  const [w, h] = [b.x1 - b.x0, b.y1 - b.y0];
  const net = makeNet({ x0: b.x0 + 3, y0: b.y0 + 3, x1: b.x1 - 3, y1: b.y1 - 3 }, clamp((w * h) / 34, 1800, 5200), rng);
  const size = clamp(Math.sqrt(w * h) / 420, 0.5, 1.1);
  const figures = canvas && new Figures(canvas, b, Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2.4e6 / (w * h))), (b.y1 - b.away[1]) * b.away[2] * 0.96, toLetters, size);
  if (canvas) Object.assign(canvas.style, { left: `${s.corner.x + b.x0}px`, top: `${s.corner.y + b.y0}px`, width: `${w}px`, height: `${h}px`, visibility: "visible" });
  /** The old figure of the block comes in where the storm is. */
  const door: Point = { x: b.x1 - 5, y: b.y0 + h * (s.phone ? 0.22 : 0.36) };
  const old = growTree(net, { roots: [door], reach: Math.max(w * 1.6, h * 1.8), bold: 1.5 }, rng);
  let frost = 0;
  let since = 9;
  let path: Point[] = [];
  let long = 0;
  let turnOf = 0;

  const strike = (grow: Growth, life: Life) => {
    const [x, y] = [grow.roots.reduce((m, p) => m + p.x, 0) / grow.roots.length, grow.roots.reduce((m, p) => m + p.y, 0) / grow.roots.length];
    figures?.add(growTree(net, grow, rng), x, y, life);
  };
  const sparks = (p: Point, n: number, speed: number) =>
    bits.throw({ kind: "spark", n, x: p.x, y: p.y, wide: 5, size: [0.7, 1.9], speed, angle: -Math.PI / 2, spread: 2.8, color: [0.66, 0.84, 1], life: 0.55 });
  /** The old figure fills with current again. */
  const wakeOld = () => {
    if (!figures) return;
    const at = figures.list.findIndex((f) => f.stay === Infinity);
    if (at >= 0) figures.list.splice(at, 1);
    figures.add(old, door.x - w * 0.2, door.y + h * 0.12, { grow: 0.95, bright: 1, stay: Infinity });
  };
  figures?.add(old, door.x - w * 0.2, door.y + h * 0.12, { grow: 0, bright: 0, stay: Infinity });

  return {
    stroke: ({ from, to, speed, way }) => {
      if (since > 0.3) [path, long] = [[], 0];
      since = 0;
      if (!path.length) path.push(onEdge(b, from));
      const p = onEdge(b, to);
      long += Math.hypot(to.x - from.x, to.y - from.y);
      const end = path[path.length - 1];
      if (Math.hypot(p.x - end.x, p.y - end.y) > net.gap * 1.6) path.push(p);
      // A figure feathers out of the way the hand went, a wide one when it was fast.
      if (long < (s.phone ? 56 : 90) && way > 24) return;
      if (long < 26) return;
      strike({ roots: path, reach: (60 + Math.min(240, speed * 0.095)) * size, bold: 2 }, { grow: 0.28, bright: 0.95, stay: 2.6 });
      if (speed > 1200) sparks(p, 6, 170);
      [path, long] = [[p], 0];
    },
    click: (go, x, y) => {
      const at = onEdge(b, { x, y });
      if (go === 1) {
        strike({ roots: [at], reach: 460 * size, bold: 4 }, { grow: 0.45, bright: 1, stay: 3.6, slow: 1.3 });
        sparks(at, 12, 240);
      } else if (go === 2) {
        // It strikes through to the edges of the block.
        const ends = [{ x: b.x0 + 4, y: b.y0 + h * (0.2 + 0.5 * rng()) }, { x: b.x1 - 4, y: b.y0 + h * (0.2 + 0.6 * rng()) }, { x: clamp(at.x + (rng() - 0.5) * w * 0.5, b.x0 + 9, b.x1 - 9), y: b.y0 + 4 }];
        strike({ roots: [at], reach: w * 1.7, through: ends, bold: 1.6 }, { grow: 0.7, bright: 1, stay: 3.2, slow: 1.2 });
        sparks(at, 10, 220);
        ends.forEach((end, i) => time.after(0.42 + i * 0.1, () => sparks(end, 12, 280)));
      } else {
        // Out of every letter at once.
        const roots: Point[] = [];
        for (let i = 0; i < net.x.length; i++) {
          const d = toLetters(net.x[i], net.y[i]);
          if (net.near[i * 8] >= 0 && d > 0 && d < net.gap && rng() < 0.4) roots.push({ x: net.x[i], y: net.y[i] });
        }
        if (!roots.length) roots.push(at);
        time.over(0.35, (k) => (frost = 0.25 * k));
        strike({ roots, reach: h * 1.8 }, { grow: 1.1, bright: 0.88, stay: 4.4, slow: 2 });
        time.over(1.6, (k) => (frost = 0.25 + 0.75 * k), 0.4);
        time.over(3.2, (k) => (frost = (1 - k) ** 1.5), 4.2);
        [0.3, 0.55, 0.8].forEach((t, i) => time.after(t, () => sparks({ x: b.x0 + w * (0.2 + 0.3 * i), y: b.y0 + 5 }, 10, 260)));
      }
    },
    alone: () => {
      turnOf++;
      wakeOld();
      if (turnOf > 1) time.after(1.2, () => strike({ roots: [{ x: b.x0 + w * (0.15 + 0.6 * rng()), y: b.y0 + h * 0.3 }], reach: 240 * size, bold: 3 }, { grow: 0.35, bright: 0.8, stay: 2.4 }));
    },
    step: (dt) => {
      since += dt;
      return figures?.step(dt) ?? false;
    },
    values: () => {
      figures?.paint();
      const lit = (figures?.list ?? []).slice(-LAMPS).map((f) => {
        const grown = f.grow > 0 ? clamp(f.age / f.grow, 0, 1) : 1;
        return [f.x, f.y, (40 + 150 * grown) * size * (f.slow ? 1.9 : 1) * (f.stay === Infinity ? 1.5 : 1), figures ? figures.heat(f) : 0];
      });
      while (lit.length < LAMPS) lit.push([0, 0, 1, 0]);
      return {
        uBox: [b.x0, b.y0, b.x1, b.y1], uVan: [...b.away], uLamp: lit.flat(), uRest: 1, uFrost: frost, uFloor: [b.y1 - (s.phone ? -400 : 40), 0],
        uEdge: s.phone ? [-90, -60] : [b.x1 + 10, b.x1 + 90],
      };
    },
  };
}

/** Marks the canvas of the figures, which the layer makes. */
export const FIGURES = "data-trapped-figures";
/** It lies directly over the surface, which has put its own canvas under the texts by now. */
function figuresCanvas(): HTMLCanvasElement | null {
  const canvas = document.querySelector<HTMLCanvasElement>(`canvas[${FIGURES}]`);
  if (canvas?.nextSibling) canvas.parentElement?.append(canvas);
  return canvas;
}

export const TRAPPED_LIGHTNING: SurfaceSpec = {
  id: "trapped-lightning", picture: PICTURE, people: PEOPLE, material: MATERIAL,
  uniforms: { uBox: "vec4", uVan: "vec3", uLamp: `vec4[${LAMPS}]`, uRest: "float", uFrost: "float", uFloor: "vec2", uEdge: "vec2" },
  letters: "mine", heal: 1, rim: 0, alone: [0.4, 21, 32], play: (stage) => play(stage, figuresCanvas()),
};
