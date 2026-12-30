/** Who wrote it: the ten hands in the order of the picture's layers. Layer 0 is the title as it is. */
import { distances, INK_W, letterSpans, PAD_X, PAD_Y, type Board } from "./board";
import { brush, chalk, crayon, pen, spray, type Hand } from "./hands-drawn";
import { news, stitches, tape, typewriter, wood } from "./hands-made";
import { makeGrain } from "./noise";

export const HANDS: readonly { name: string; draw: Hand }[] = [
  { name: "chalk", draw: chalk },
  { name: "crayon", draw: crayon },
  { name: "typewriter", draw: typewriter },
  { name: "wood", draw: wood },
  { name: "stitches", draw: stitches },
  { name: "brush", draw: brush },
  { name: "tape", draw: tape },
  { name: "spray", draw: spray },
  { name: "pen", draw: pen },
  { name: "news", draw: news },
];

/** The title's alpha, `INK_W` wide and `inkH` high, laid on a board with its margins. */
export function* makeBoard(ink: ArrayLike<number>, inkH: number, random: () => number): Generator<void, { board: Board; alpha: Uint8ClampedArray }, void> {
  const [w, h] = [INK_W + 2 * PAD_X, inkH + 2 * PAD_Y];
  const alpha = new Uint8ClampedArray(w * h);
  for (let y = 0; y < inkH; y++) for (let x = 0; x < INK_W; x++) alpha[(y + PAD_Y) * w + x + PAD_X] = ink[y * INK_W + x];
  yield;
  const grain = yield* makeGrain(random);
  const d = yield* distances(alpha, w, h);
  return { board: { w, h, inkH, d, letters: letterSpans(ink, INK_W, inkH), grain, random }, alpha };
}
