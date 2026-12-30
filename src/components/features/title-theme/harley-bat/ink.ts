/** What someone drew on the bat with a marker: our own words and doodles, unrolled. Up is the barrel's end. */
import { createRng } from "../kit";
import { smoothRun, writeLine } from "./letters";

export const INK_W = 512;
export const INK_H = 1536;
/** Around the bat, one turn is this many bat lengths (at the barrel). */
const TURN = 0.4;

type P = readonly [number, number];
const BLACK = "20,16,24";
const RED = "168,18,34";

export function paintInk(canvas: HTMLCanvasElement): void {
  canvas.width = INK_W;
  canvas.height = INK_H;
  const c = canvas.getContext("2d");
  if (!c) return;
  const rng = createRng(1941);
  c.lineCap = c.lineJoin = "round";
  /** Traced twice or more, as one does with a dying marker: the passes do not quite meet. */
  const pen = (points: readonly P[], width: number, color = BLACK, passes = 2) => {
    for (let k = 0; k < passes; k++) {
      const [ox, oy] = [(rng() - 0.5) * width * 0.7, (rng() - 0.5) * width * 0.7];
      c.strokeStyle = `rgba(${color},${0.72 + 0.2 * rng()})`;
      c.lineWidth = width * (0.75 + rng() * 0.45);
      c.beginPath();
      points.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x + ox + (rng() - 0.5) * width * 0.25, y + oy + (rng() - 0.5) * width * 0.25));
      c.stroke();
    }
  };
  /** One bat length is INK_H down and INK_W / TURN across: draw in bat lengths, so shapes keep their form on the wood. */
  const X = INK_W / TURN;
  const place = (angle: number, v: number, turn: number, size: number, points: readonly P[]): P[] =>
    points.map(([px, py]) => {
      const [x, y] = [px * size, py * size];
      const [s, k] = [Math.sin(turn), Math.cos(turn)];
      return [INK_W * (0.5 + angle / (2 * Math.PI)) + (x * k - y * s) * X, (1 - v) * INK_H + (x * s + y * k) * INK_H];
    });
  const write = (text: string, angle: number, v: number, size: number, width: number, color = BLACK, passes = 3, turn = -Math.PI / 2) => {
    for (const run of writeLine(text, rng, 0.07, 0.17)) pen(place(angle, v, turn, size, run.points.map(([x, y]) => [x, y - 0.5])), width, color, passes);
  };
  const doodle = (points: readonly P[], angle: number, v: number, size: number, width: number, color = BLACK, turn = 0, passes = 2) => pen(place(angle, v, turn, size, points), width, color, passes);

  // Front: what it says. The red went on first and never fitted the black.
  write("BE NICE", 0.03, 0.576, 0.088, 20, RED, 2);
  write("BE NICE", 0.0, 0.572, 0.088, 14, BLACK, 3);
  doodle([[-0.5, 0.1], [0.45, -0.12]], 0.72, 0.752, 0.2, 5, RED, -Math.PI / 2);
  // A band of crooked diamonds round the waist, every other one filled.
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI + ((i + (row % 2) * 0.5) * 2 * Math.PI) / 8 + (rng() - 0.5) * 0.06;
      const shape = place(a, 0.468 + row * 0.024 + (rng() - 0.5) * 0.004, 0, 0.0225, [[0, -1], [0.98, 0], [0, 1], [-0.98, 0], [0, -1]]);
      if (row !== 1) {
        c.fillStyle = `rgba(${row ? RED : BLACK},0.86)`;
        c.beginPath();
        shape.forEach(([x, y], k) => c[k ? "lineTo" : "moveTo"](x + (rng() - 0.5) * 5, y + (rng() - 0.5) * 5));
        c.fill();
      }
      pen(shape, 4, BLACK, 1);
    }
  // Round the back: the score so far, and whatever came to mind.
  for (let i = 0; i < 4; i++) doodle([[0, -0.5], [0.06, 0.5]], 1.75 + i * 0.13, 0.86, 0.04, 6, BLACK);
  doodle([[-0.6, 0.35], [0.6, -0.35]], 1.95, 0.86, 0.05, 6, BLACK);
  for (let i = 0; i < 3; i++) doodle([[0, -0.5], [-0.05, 0.5]], 1.78 + i * 0.13, 0.805, 0.04, 6, BLACK);
  doodle(smoothRun([[0, 0.9], [-0.85, 0.05], [-0.8, -0.6], [-0.35, -0.75], [0, -0.3], [0.35, -0.78], [0.85, -0.55], [0.8, 0.1], [0, 0.95]]), -1.35, 0.74, 0.021, 7, RED, 0.2, 3);
  doodle([[0, -1], [0.55, 0.85], [-0.95, -0.3], [0.95, -0.32], [-0.6, 0.82], [0.02, -1]], -1.25, 0.9, 0.02, 5, BLACK, 0.1);
  doodle([[0.2, -1], [-0.45, 0.1], [0.12, 0.02], [-0.25, 1]], 1.2, 0.665, 0.026, 6, BLACK, 0.2, 3);
  doodle(smoothRun([[0, 0], [0.2, -0.1], [0.1, -0.35], [-0.3, -0.25], [-0.35, 0.25], [0.15, 0.5], [0.65, 0.1], [0.5, -0.6], [-0.2, -0.85]]), 2.35, 0.7, 0.022, 5, BLACK);
  write("OOPS", 3.0, 0.6, 0.05, 7, BLACK, 2);
  write("MINE!", -2.1, 0.6, 0.05, 8, RED, 3);
  // A face with crossed eyes on its far side.
  doodle(smoothRun([[-0.9, 0.05], [-0.5, 0.65], [0.1, 0.8], [0.6, 0.5], [0.95, -0.1]]), -2.35, 0.86, 0.024, 6);
  for (const s of [-0.5, 0.45]) {
    doodle([[s - 0.22, -0.75], [s + 0.2, -0.3]], -2.35, 0.86, 0.024, 6);
    doodle([[s + 0.2, -0.78], [s - 0.22, -0.28]], -2.35, 0.86, 0.024, 6);
  }
}
