/** Where the case and its table stand in the hero, and who is in the photograph. Pure. */
import type { MaskChannel, Rect, Shape } from "../kit";
import { apply, HX, HZ, LID, placeParts, REST, RIM, type M34 } from "./shape";
import { project, type View } from "./view";

export const PICTURE = "suaEOtk1N1sgg2MTM7oZd2cfVp3";
/** The outlines below are measured in a copy of this size. */
export const PICTURE_SIZE = { width: 1400, height: 788 } as const;

const MEN: Shape[] = [
  // The left one with his arm, hand and gun.
  [[70, 262], [92, 250], [150, 254], [232, 262], [262, 280], [300, 292], [330, 298], [400, 262], [470, 236], [530, 222], [545, 170], [540, 110], [566, 78], [612, 66], [660, 84], [690, 130], [704, 190], [704, 232], [735, 250], [770, 300], [776, 420], [770, 560], [778, 690], [770, 750], [742, 740], [735, 788], [470, 788], [410, 744], [368, 716], [420, 600], [470, 470], [478, 400], [430, 380], [330, 392], [300, 380], [250, 386], [182, 380], [166, 336], [120, 322], [74, 300]],
  // The right one.
  [[545, 312], [580, 300], [660, 310], [700, 322], [760, 300], [830, 262], [882, 246], [878, 200], [852, 150], [858, 90], [900, 48], [960, 34], [1020, 48], [1052, 96], [1056, 150], [1040, 200], [1050, 244], [1110, 262], [1166, 292], [1196, 380], [1206, 520], [1214, 660], [1204, 788], [812, 788], [806, 650], [800, 520], [792, 430], [740, 440], [690, 440], [626, 436], [606, 380], [560, 362]],
];
const FACES: Shape[] = [
  [[548, 100], [580, 74], [640, 74], [672, 110], [682, 190], [664, 240], [620, 262], [580, 240], [556, 190]],
  [[866, 120], [890, 70], [960, 50], [1020, 80], [1036, 140], [1022, 200], [990, 246], [930, 256], [888, 220]],
];
export const PEOPLE: readonly MaskChannel[] = [{ shapes: MEN }, { shapes: FACES }];

export interface Page {
  width: number;
  height: number;
  phone: boolean;
  /** The lettering, the words under it, the still as the page has it. */
  ink: Rect;
  words: Rect;
  still: Rect;
}

export interface Room {
  width: number;
  height: number;
  phone: boolean;
  view: View;
  ink: Rect;
  still: Rect;
  /** Right end and top of what is read. */
  calm: { right: number; top: number };
  /** The table's far edge (z), and the px between which it comes out of the dark. */
  far: number;
  from: readonly [number, number];
  /** How high its foot fades, px. */
  foot: number;
  /** The still fades out on its left. */
  wide: boolean;
}

export function roomFor(p: Page): Room {
  const { width, height, ink, words, still, phone } = p;
  const right = Math.max(words.left + words.width, ink.left + ink.width);
  const calm = { right, top: words.top };
  if (phone) {
    const scale = Math.min(176, width * 0.44);
    const tall = Math.round(ink.top + ink.height + 26);
    const view: View = { cx: width * 0.6, cy: ink.top - 12 - scale * 0.1, scale, width, height: tall };
    return { width, height: tall, phone, view, ink, still, calm, far: -0.62, from: [-60, 40], foot: 40, wide: false };
  }
  const tall = still.left < 0;
  const scale = tall ? Math.min(260, width * 0.287) : Math.min(620, height * 0.93, (width - right - 12) / 1.27);
  const cx = tall ? width - scale * 0.42 : right + 8 + scale * 0.615 + Math.max(0, width - right - scale * 1.3) * 0.08;
  const cy = height - 16 - scale * 0.098;
  return {
    width, height, phone, ink, still, calm, far: -0.72,
    view: { cx: Math.round(cx), cy: Math.round(cy), scale, width, height },
    from: tall ? [width * 0.36, width * 0.7] : [cx - scale * 1.05, cx - scale * 0.55],
    foot: 22, wide: !tall,
  };
}

const corners = (y: number) => [[-HX, y, HZ], [HX, y, HZ], [HX, y, -HZ], [-HX, y, -HZ]] as const;

/** The case on the page, px. */
export function caseBox(v: View, parts: readonly M34[] = placeParts(REST)): Rect {
  const spots = [...corners(0).map((c) => apply(parts[0], c)), ...corners(RIM).map((c) => apply(parts[0], c)), ...corners(RIM + LID).map((c) => apply(parts[1], c))].map((q) => project(v, q[0], q[1], q[2]));
  const xs = spots.map((s) => s.x);
  const ys = spots.map((s) => s.y);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}
