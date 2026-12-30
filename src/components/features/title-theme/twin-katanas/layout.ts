/** Where everything hangs, for each shape of hero. Pure: css px of the layer in, plain data out. */
import { clamp, fromPicture, type LogoLedge, type PictureView, type Point, type Rect } from "../kit";
import { GRIPS, HIM_Z, WINDOWS } from "./figure";
import { depthFor, fromScreen, type Camera, type V3 } from "./space";

export interface Slot {
  /** Where the bullet hangs, and the window it was fired from. */
  hang: V3;
  from: V3;
  /** The letter it would hit; -1 = it flies past the viewer. */
  letter: number;
}
export interface Scene {
  w: number;
  h: number;
  phone: boolean;
  cam: Camera;
  /** A bullet's length on the title's plane. */
  size: number;
  ink: Rect;
  /** The lines under the title, to be kept readable: left, top, right, bottom. */
  text: [number, number, number, number];
  view: PictureView;
  slots: Slot[];
  blade: { long: number; half: number };
  /** The top of each grip's scabbard on the layer (left, right) and which of them can be seen. */
  shoulders: [Point, Point];
  seen: [boolean, boolean];
}

/** p = on the picture (its px), t = on the title (shares of its box). s = how large it looks. Window: index in WINDOWS. */
interface Hang {
  on: "p" | "t";
  x: number;
  y: number;
  s: number;
  window: number;
  letter: number;
}
const at = (on: "p" | "t", x: number, y: number, s: number, window: number, letter = -1): Hang => ({ on, x, y, s, window, letter });

const ROOMY: Hang[] = [at("t", 0.52, -1.16, 1.06, 5, 3), at("p", 208, 262, 0.74, 9, 7), at("p", 1112, 366, 1.22, 2), at("p", 1140, 612, 2.05, 10), at("p", 1150, 128, 0.5, 4), at("p", 474, 66, 0.34, 8)];
const NARROW: Hang[] = [at("t", 0.36, -0.5, 0.8, 5, 2), at("p", 1105, 372, 1.08, 2), at("p", 1140, 612, 1.95, 10), at("p", 1150, 128, 0.5, 4), at("p", 474, 66, 0.34, 8)];
const TALL: Hang[] = [at("p", 1118, 350, 1.12, 4, 6), at("p", 506, 176, 0.6, 5, 0), at("p", 1140, 600, 1.85, 10), at("p", 1172, 118, 0.48, 4)];
const PHONE: Hang[] = [at("p", 1132, 398, 1.12, 2, 7), at("p", 156, 560, 1.0, 5, 0), at("p", 62, 78, 1.95, 11), at("p", 1186, 96, 0.55, 4)];

const DEPTH = 2600;

export function layOut(ledge: LogoLedge, view: PictureView, column: Rect | null, size: number): Scene | null {
  const { ink, width: w, height: h, phone } = ledge;
  if (!ink) return null;
  const cam: Camera = { cx: w * 0.5, cy: h * 0.46, p: clamp(w * 0.78, 520, 1250) };
  const long = clamp(ink.height * size, 44, 104);
  // The logo stands under his mask when the hero is taller than it is wide for its picture.
  const hangs = phone ? PHONE : h > w * 0.62 ? TALL : w < 1200 ? NARROW : ROOMY;
  const slots = hangs.map((g): Slot => {
    const p = g.on === "p" ? fromPicture(view, g.x, g.y) : { x: ink.left + ink.width * g.x, y: ink.top + ink.height * g.y };
    const reach = long * 0.5 * g.s;
    // Near ones may leave the frame a little, the others stay whole.
    const edge = g.s > 1.6 ? 0.15 : 0.8;
    // A far one may not hang in front of the last letter.
    const beside = g.s < 1 && Math.abs(p.y - ink.top - ink.height / 2) < ink.height * 0.5 + reach * 0.5 && p.x > ink.left ? ink.left + ink.width + reach + 12 : 0;
    const x = clamp(Math.max(p.x, beside), reach * edge, w - reach * edge);
    const y = Math.max(p.y, reach * 0.55);
    const o = fromPicture(view, WINDOWS[g.window][0], WINDOWS[g.window][1]);
    return { hang: fromScreen(cam, x, y, depthFor(cam, g.s)), from: fromScreen(cam, o.x, o.y, -DEPTH), letter: g.letter };
  });
  const shoulders = GRIPS.map((g) => fromPicture(view, g.base[0] + g.out[0] * g.length * 0.3, g.base[1] + g.out[1] * g.length * 0.3)) as [Point, Point];
  const seen = GRIPS.map((g) => {
    const top = fromPicture(view, g.base[0] + g.out[0] * g.length * 0.8, g.base[1] + g.out[1] * g.length * 0.8);
    return top.x > 6 && top.x < w - 6 && top.y > 0 && top.y < h;
  }) as [boolean, boolean];
  return {
    w,
    h,
    phone,
    cam,
    size: long,
    ink,
    // The tagline runs a little wider than the logo and the buttons.
    text: phone ? [-60, ink.top + ink.height + 6, w + 60, h] : [0, ink.top + ink.height + 6, Math.max((column?.left ?? 0) + (column?.width ?? 0), ink.left + ink.width * 1.13), h],
    view: { ...view },
    slots,
    blade: { long: clamp(w * 0.27, 190, 420), half: clamp(long * 0.135, 7, 13) },
    shoulders,
    seen,
  };
}

/** Whether he stands in front of a thing at this depth. */
export const behindHim = (z: number): number => clamp((HIM_Z + 60 - z) / 120, 0, 1);
