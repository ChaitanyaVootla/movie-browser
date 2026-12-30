/** Where the pane hangs, and what stands in the room behind it (pure). One unit = one css px while the title is 456 px wide. */
import type { Rect } from "../kit/geometry";

export interface Pane {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** Css px per unit. */
  k: number;
  /** 0: the title stands on the people, only the letters are of glass. 1: a whole pane. 2: no room for its end, it fades out. */
  hangs: 0 | 1 | 2;
}

/** `edge`: css px from the left to the people; `clear`: the title itself does not stand on them. */
export function paneFor(ink: Rect, width: number, phone: boolean, edge: number, clear: boolean): Pane {
  const k = ink.width / 456;
  const right = phone ? width + 40 : Math.min(edge - 66 * k, ink.left + ink.width + 214 * k);
  const whole = phone || right > ink.left + ink.width + 90 * k;
  return {
    left: -40, right: whole ? right : width * 2, k,
    top: ink.top - (phone ? 26 : 54) * k,
    bottom: ink.top + ink.height + 13 * k,
    hangs: whole ? 1 : clear ? 2 : 0,
  };
}

type Box = readonly [x: number, y: number, z: number, halfX: number, halfY: number, halfZ: number];

/** The floor lies this far under the eye, units. */
export const FLOOR = 350;
const TABLE_Y = 152;
/** Table: a slab on four legs, round its own middle on the floor; y runs down, so what stands is negative. */
const TABLE: readonly Box[] = [
  [0, -TABLE_Y, 0, 128, 5, 66],
  ...([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).map(([a, b]): Box => [a * 118, -TABLE_Y / 2, b * 56, 4.5, TABLE_Y / 2, 4.5]),
];
/** Chair: seat, two rails to lean on, two long posts, two short legs. */
const CHAIR: readonly Box[] = [
  [0, -96, 0, 46, 4.5, 44],
  [0, -190, 42, 46, 13, 3],
  [0, -148, 42, 46, 7, 3],
  [-43, -101, 42, 4, 101, 4],
  [43, -101, 42, 4, 101, 4],
  [-43, -47, -40, 4, 47, 4],
  [43, -47, -40, 4, 47, 4],
];
export const BOXES = [...TABLE, ...CHAIR];
export const TABLE_BOXES = TABLE.length;
