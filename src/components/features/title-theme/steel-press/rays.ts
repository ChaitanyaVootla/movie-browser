/** The Terminator's red rays: on wide pages the longest of them reach on out of the still to the press's column. */
import type { WideHero, WideLandSpec } from "../night-shutters/wide-land";

/** Where each ray of the still begins on the left (shares of it), how much it falls to the right, how thick it is, and how far it gets on the way to the press. */
const RAYS: readonly (readonly [u: number, v: number, fall: number, thick: number, far: number])[] = [
  [0.137, 0.158, 1.094, 0.0165, 1],
  [0.075, 0.251, 0.8125, 0.0125, 1],
  [0.107, 0.367, 0.583, 0.0165, 0.72],
  [0.036, 0.4865, 0.4026, 0.0195, 1.05],
  [0.02, 0.636, 0.15, 0.018, 1.05],
  [0.071, 0.742, 0, 0.0135, 0.6],
  [0.092, 0.8545, -0.16, 0.0145, 0.9],
];

/** From the still's end of a ray to where it is lost, css px of the hero. */
export function rayOn({ still }: WideHero, end: number, [u, v, fall, , far]: (typeof RAYS)[number]): [number, number, number, number] {
  const x = still.left + u * still.width;
  const y = still.top + v * still.height;
  const to = x + (end - x) * far;
  return [x, y, to, y + ((to - x) / still.width) * fall * still.height];
}

function reach(ctx: CanvasRenderingContext2D, hero: WideHero, end: number): void {
  ctx.save();
  // The still's black is blacker than the page's: no step at its edge.
  const { left } = hero.still;
  const black = ctx.createLinearGradient(left, 0, end, 0);
  for (const [t, a] of [[0, 1], [0.5, 0.5], [1, 0]] as const) black.addColorStop(t, `rgb(0 0 0 / ${a})`);
  ctx.fillStyle = black;
  ctx.fillRect(end, 0, left + 1 - end, hero.height);
  ctx.lineCap = "round";
  for (const ray of RAYS) {
    const [x, y, tx, ty] = rayOn(hero, end, ray);
    const light = ctx.createLinearGradient(x, y, tx, ty);
    // As red as the still's own where it leaves it; lost in the smoke at its end.
    for (const [t, a] of [[0, 1], [0.35, 0.86], [0.7, 0.45], [1, 0]] as const) light.addColorStop(t, `rgb(163 11 4 / ${a})`);
    ctx.strokeStyle = light;
    ctx.lineWidth = ray[3] * hero.still.height;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
  }
  ctx.restore();
}

/** The press ends 97 px right of the title at its full size of 550 px. */
export const REACH: WideLandSpec = { picture: "ffdqHMWkh1h9MABwIfbfRJhgFW6", end: ({ logo }) => logo.left + logo.width * (1 + 90 / 550), under: 20, dim: 0.85, soft: 3, more: reach };
