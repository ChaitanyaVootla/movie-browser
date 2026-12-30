/** The two things worked out once per visit, the ripples and the dishes, in small bites between other work: in one go they would hold the page. */
import { createRng } from "../kit";
import { dishRoom, KINDS, writeDish } from "./dish";
import { rippleRows, TILE, wavesOf } from "./ripples";

export interface Shapes {
  ripples: Uint8Array;
  dishes: Float32Array;
}
const BITE_MS = 5;
const ROWS = 8;

/** Calls `done` when all is there. Returns the way to stop it. */
export function bakeShapes(seed: number, done: (s: Shapes) => void): () => void {
  const shapes: Shapes = { ripples: new Uint8Array(TILE * TILE * 4), dishes: dishRoom() };
  const waves = wavesOf(createRng(671));
  const steps = TILE / ROWS + KINDS;
  let i = 0;
  let timer = 0;
  const bite = () => {
    const t0 = performance.now();
    while (i < steps && performance.now() - t0 < BITE_MS) {
      if (i < KINDS) writeDish(seed, i, shapes.dishes);
      else rippleRows(waves, shapes.ripples, (i - KINDS) * ROWS, (i - KINDS + 1) * ROWS);
      i++;
    }
    if (i < steps) timer = window.setTimeout(bite, 0);
    else done(shapes);
  };
  timer = window.setTimeout(bite, 0);
  return () => window.clearTimeout(timer);
}
