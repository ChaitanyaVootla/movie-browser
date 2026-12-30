/** Where everything is, in the layer's css pixels. Pure. Shares of the still were measured on it: a new image needs new ones. */
import { clamp, type Rect } from "../kit";
import { project, type View } from "./camera";
import { about, setPose, still as rest, type Pose, type V3 } from "./solid";
import { BOX } from "./sorts";

/** The still these numbers belong to. */
export const PICTURE = "esIkb7Wkfk016ZNpqX24w0gbgkb";
/** The man on the bench: from his arm to his other arm, shares of the still's width. */
export const HIM = { left: 0.325, right: 0.575 } as const;

export interface Page {
  width: number;
  height: number;
  phone: boolean;
  /** The title. */
  ink: Rect;
  /** The line of text under it. */
  words: Rect | null;
  /** The still's box before we move it. */
  still: Rect;
}

export interface Room {
  width: number;
  height: number;
  phone: boolean;
  view: View;
  yaw: number;
  /** The open lid: beside the middle, behind it (in the box's own directions), how steeply it stands, its own turn. */
  lid: { x: number; z: number; lean: number; yaw: number };
  /** Where there is no room for it beside the words it is taken out of the picture instead: there. */
  gone: V3 | null;
  bench: Pose;
  dark: readonly [number, number];
  /** Where its foot begins to go and where it is gone, px from the top. */
  foot: readonly [number, number];
  /** What the still is moved and scaled by, from its upper left corner. */
  aside: { x: number; scale: number };
}

const right = (r: Rect | null): number => (r ? r.left + r.width : 0);

export function roomFor(p: Page): Room {
  const { width: W, height: H, phone, still } = p;
  const yaw = phone ? 0.2 : 0.24;
  let [cx, cy, size, stillScale, him] = [0, 0, 0, 1, 0];
  let lid = { x: 0.42, z: -3.05, lean: 1.05, yaw: -0.09 };
  let gone: V3 | null = null;
  let dark: readonly [number, number];
  const text = Math.max(right(p.ink), right(p.words));
  if (phone) {
    size = clamp(W / 9.3, 34, 52);
    stillScale = 1.25;
    cx = W * 0.69;
    cy = p.ink.top - 1.42 * size;
    lid = { x: 0.38, z: -3.15, lean: 0.74, yaw: 0 };
    him = W * 0.03;
    dark = [W * 0.32, W * 0.41];
  } else if (W < 1180) {
    // As big as the space under the words lets it be.
    const under = p.words ?? p.ink;
    size = clamp(Math.min(W / 12.4, (H - under.top - under.height - 4) / 2.4), 44, 88);
    const tall = H > 600;
    stillScale = tall ? 0.8 : 1;
    cx = tall ? W * 0.71 : W * 0.6;
    cy = H - 0.86 * size;
    him = tall ? W * 0.56 : W * 0.78;
    // Past his feet when he sits above the box, straight up when he sits beside it.
    gone = tall ? [10, 1.6, -1.5] : [-0.8, 7.4, -9];
    dark = [cx - 4.6 * size, cx - 2.8 * size];
  } else {
    size = clamp(Math.min(H / 6, (W - text) / 8.4), 56, 120);
    // Clear of the words, whatever they are.
    cx = Math.max(W * 0.54, text + 18 + 2.42 * size);
    cy = H - 1.02 * size;
    him = cx + 2.78 * size;
    dark = [cx - 3.4 * size, cx - 2.1 * size];
  }
  const view: View = { cx: Math.round(cx), cy: Math.round(cy), scale: Math.round(size * 10) / 10, width: W, height: H };
  // He keeps clear of the box, and stays in the picture.
  const w = still.width * stillScale;
  const most = W - still.left - w * (HIM.right + 0.02);
  const x = Math.round(clamp(him - (still.left + w * HIM.left), phone ? -w : 0, Math.max(0, most)));
  const bench = rest();
  setPose(bench, [phone ? 3.6 : 3.05, 0, gone ? -2.75 : lid.lean > 0.9 ? -4.35 : -4.6], about(1, 0.035));
  // On a phone the title lies under the box: there the bench goes out behind the letters.
  const foot = phone ? ([p.ink.top - 4, p.ink.top + 0.5 * p.ink.height] as const) : ([H - 34, H] as const);
  return { width: W, height: H, phone, view, yaw, lid, gone, bench, dark, foot, aside: { x, scale: stillScale } };
}

/** The box on the canvas, with a little round it. */
export function boxOn(v: View, yaw: number): Rect {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const all = [[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([a, b]) => [0, BOX.wall].map((y) => {
    const [x, z] = [a * (BOX.x + BOX.card), b * (BOX.z + BOX.card)];
    return project(v, x * c + z * s, y, -x * s + z * c);
  }));
  const [xs, ys] = [all.map((q) => q.x), all.map((q) => q.y)];
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}
