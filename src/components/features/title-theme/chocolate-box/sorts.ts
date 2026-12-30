/** The twelve chocolates of the box: their shapes as numbers, what is on them, and the box itself. Pure. */
import { clamp } from "../kit";

export const COLS = 4;
export const ROWS = 3;
/** Half the box inside its walls, how high the walls are, how thick the card is. One cell is 1. */
export const BOX = { x: 2.1, z: 1.6, wall: 0.56, card: 0.055, floor: 0.05 } as const;
/** The lid: a little wider, deep enough for the tallest. */
export const LID = { x: BOX.x + 0.085, z: BOX.z + 0.085, deep: 0.62, over: 0.3 } as const;

export const COAT = { dark: 0, milk: 1, white: 2, cocoa: 3 } as const;
export const TRIM = { none: 0, fine: 1, bold: 2, waves: 3, ridges: 4, leaf: 5, sprinkle: 6, gold: 7 } as const;
/** What the shader paints on a spot, by number (sixteenths of `aStuff`). */
export const PART = { coat: 0, cut: 1, hazel: 2, walnut: 3, green: 4, coconut: 5, salt: 6, berry: 7, almond: 8 } as const;

export type Topping = "hazel" | "walnut" | "almond" | "green" | "coconut" | "salt" | "berry" | "swirl" | null;
export interface Sort {
  coat: number;
  /** Half its width and depth, its height. */
  rx: number;
  rz: number;
  h: number;
  /** How square it is seen from above: 2 round, 6 nearly square. */
  square: number;
  /** How far the upper edge is rounded, cells. */
  round: number;
  /** Arched on top by so much. */
  crown: number;
  trim: number;
  topping: Topping;
}
const S = (coat: number, rx: number, rz: number, h: number, square: number, round: number, crown: number, trim: number, topping: Topping = null): Sort => ({ coat, rx, rz, h, square, round, crown, trim, topping });

export const SORTS: readonly Sort[] = [
  S(COAT.milk, 0.37, 0.37, 0.4, 5, 0.09, 0.02, TRIM.fine),
  S(COAT.dark, 0.39, 0.39, 0.46, 2, 0.36, 0.05, TRIM.none, "hazel"),
  S(COAT.white, 0.37, 0.37, 0.4, 4.2, 0.12, 0.03, TRIM.bold, "berry"),
  S(COAT.cocoa, 0.38, 0.38, 0.62, 2, 0.38, 0, TRIM.none),
  S(COAT.dark, 0.38, 0.38, 0.34, 6, 0.06, 0.01, TRIM.waves),
  S(COAT.milk, 0.41, 0.34, 0.38, 2.3, 0.2, 0.05, TRIM.none, "walnut"),
  S(COAT.dark, 0.38, 0.38, 0.38, 2, 0.1, 0.02, TRIM.none, "green"),
  S(COAT.milk, 0.38, 0.38, 0.6, 2, 0.2, 0, TRIM.none, "swirl"),
  S(COAT.dark, 0.41, 0.31, 0.42, 3.4, 0.16, 0.05, TRIM.ridges),
  S(COAT.white, 0.36, 0.36, 0.58, 2, 0.36, 0, TRIM.none, "coconut"),
  S(COAT.milk, 0.38, 0.38, 0.43, 2, 0.34, 0.04, TRIM.gold, "salt"),
  S(COAT.dark, 0.42, 0.32, 0.36, 2.4, 0.17, 0.05, TRIM.leaf, "almond"),
];
export const MANY = SORTS.length;

/** What may be inside. The shader paints them by number. */
export const FILLINGS = ["caramel", "cherry", "praline", "mint", "layers", "raspberry", "ball", "pistachio", "coffee", "orange", "coconut", "honeycomb"] as const;
export type Filling = (typeof FILLINGS)[number];
export const FILL = Object.fromEntries(FILLINGS.map((f, i) => [f, i])) as Record<Filling, number>;
/** Those that pull threads when the halves part: how many, how far they stretch (cells), how thick. */
export const STICKY: Partial<Record<Filling, { many: number; far: number; thick: number }>> = {
  caramel: { many: 7, far: 1.5, thick: 0.05 },
  cherry: { many: 2, far: 0.55, thick: 0.028 },
  raspberry: { many: 2, far: 0.42, thick: 0.03 },
  orange: { many: 2, far: 0.5, thick: 0.028 },
};

/** Where a cell of the box is, in the box. */
export const cellAt = (cell: number): readonly [number, number] => [(cell % COLS) - (COLS - 1) / 2, Math.floor(cell / COLS) - (ROWS - 1) / 2];

/** Half its width seen from above, in a direction. */
export function outline(s: Pick<Sort, "rx" | "rz" | "square">, a: number): number {
  const [c, d] = [Math.abs(Math.cos(a)) / s.rx, Math.abs(Math.sin(a)) / s.rz];
  return (c ** s.square + d ** s.square) ** (-1 / s.square);
}

/** A cup with a rosette piped on it: section without the grooves (those are in `mesh.ts`). */
function piped(s: Sort, t: number): readonly [r: number, y: number] {
  const cup = 0.27;
  if (t < 0.6) {
    const u = t / 0.6;
    return [0.97 * u ** 0.85, cup + (s.h + 0.06 - cup) * (1 - u ** 1.25)];
  }
  if (t < 0.88) {
    const u = (t - 0.6) / 0.28;
    return [0.97 + 0.05 * Math.sin(Math.PI * Math.min(1, u * 2.2)) - 0.13 * u, cup * (1 - u)];
  }
  return [0.84 * (1 - (t - 0.88) / 0.12), 0];
}

/** Its section from the middle of the top (0) over the edge and down to the middle of the foot (1): share of the outline, height. */
export function section(s: Sort, t: number): readonly [r: number, y: number] {
  if (s.topping === "swirl") return piped(s, t);
  if (s.h > 0.55) {
    // Rolled between two hands, and set down.
    const R = s.h / 1.88;
    const a = Math.min(1, t / 0.88) * 2.65;
    if (t <= 0.88) return [Math.sin(a) * (R / s.rx), R * 0.88 + R * Math.cos(a)];
    return [Math.sin(2.65) * (R / s.rx) * (1 - (t - 0.88) / 0.12), 0];
  }
  const mean = (s.rx + s.rz) / 2;
  const b = Math.min(s.round, s.h - 0.05);
  const inner = 1 - b / mean;
  const lengths = [Math.max(0.02, inner * mean), (Math.PI / 2) * b, s.h - b, 0.08, mean * 0.9];
  const whole = lengths.reduce((p, q) => p + q, 0);
  let l = clamp(t, 0, 1) * whole;
  if (l <= lengths[0]) {
    const u = l / lengths[0];
    return [inner * u, s.h + s.crown * (1 - u * u)];
  }
  l -= lengths[0];
  if (l <= lengths[1]) {
    const a = l / b;
    return [inner + (b / mean) * Math.sin(a), s.h - b + b * Math.cos(a)];
  }
  l -= lengths[1];
  if (l <= lengths[2]) {
    // The side leans out a little, and the coat has run into a small foot.
    const u = l / lengths[2];
    return [1 + 0.035 * u + 0.055 * Math.exp(-((((1 - u) * (s.h - b)) / 0.05) ** 2)), (s.h - b) * (1 - u) + 0.022 * u];
  }
  l -= lengths[2];
  if (l <= lengths[3]) {
    const a = (l / lengths[3]) * (Math.PI / 2);
    return [1.09 - 0.03 * (1 - Math.cos(a)), 0.022 * Math.cos(a)];
  }
  l -= lengths[3];
  return [1.06 * (1 - Math.min(1, l / lengths[4])), 0];
}
