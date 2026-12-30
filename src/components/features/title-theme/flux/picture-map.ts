/**
 * Back to the Future's still, traced: the curves its long exposure drew over the bodywork, the
 * car (which stays the photograph), the bed of fire, the road. All in picture pixels (1920 x 1080).
 */
import type { PictureSize, Shape } from "../kit";

export const PICTURE = "2H2YYbn8wDzYXtak83Md6PAwMdp";
export const SIZE: PictureSize = { width: 1920, height: 1080 };

/** The road meets the night here. */
export const ROAD_Y = 712;
/** The part of the picture the fire's flow lives in: left, top, width, height. */
export const FIRE_BOX = [1130, 380, 800, 360] as const;
/** The front lamp: where the light comes from. */
export const LAMP = { x: 322, y: 590 } as const;

/** Traced by hand on the still, then moved onto its own bright ridges (within half a pixel). Left to right. */
export const LANES: readonly (readonly (readonly [number, number])[])[] = [
  // the tall arc
  [[588, 528], [633, 504.5], [681, 491.6], [729, 476.1], [777, 465.5], [825, 457.1], [876, 454.9], [922, 439.1], [967, 414.3], [1010, 389.1], [1053, 365], [1101, 347.9], [1149, 345.2], [1196, 355.9], [1245, 372.1], [1293, 386.6], [1330, 397.1]],
  // the bright second arc
  [[590, 511], [642, 501.6], [689, 490.1], [738, 474.7], [788, 463.1], [834, 445.9], [876, 420.1], [923, 400.1], [971, 388], [1019, 379.6], [1067, 379], [1116, 386.3], [1166, 397.2], [1216, 408.2], [1267, 420.1], [1316, 432.5], [1335, 438.4]],
  // the upper edge of the bundle, from the lamp
  [[323, 567], [359, 529.7], [403, 504.1], [453, 489.9], [501, 478.7], [552, 472.2], [600, 469], [648, 466.1], [699, 460.2], [747, 448.6], [795, 434], [844, 428.9], [894, 428.7], [943, 431.1], [993, 437.3], [1044, 441.9], [1095, 444.7], [1148, 446.5], [1204, 449.1], [1237, 451.6]],
  // down to the vent
  [[640, 467], [695, 461], [746, 458.4], [798, 451.8], [848, 446.6], [897, 443.9], [945, 457.4], [982, 461.4]],
  // the long one, lamp to smoke
  [[344, 551.2], [387, 522.9], [435, 504.8], [487, 491.9], [543, 485.5], [599, 481.2], [649, 480.1], [702, 479.1], [750, 475.1], [800, 463.5], [851, 456.9], [901, 451.4], [948, 434.4], [995, 418], [1044, 413.9], [1096, 413.2], [1147, 410.3], [1198, 403.6], [1246, 393.5], [1297, 385.8], [1348, 380.4], [1380, 376.2]],
  [[420, 515.2], [473, 499.6], [527, 497.9], [581, 497.5], [634, 502.8], [686, 497.3], [736, 484.2], [787, 473], [841, 464.4], [893, 460.3], [938, 438.6], [986, 425], [1034, 413.3], [1084, 406.3], [1136, 400.3]],
  [[335, 562.2], [380, 537.7], [432, 523.7], [485, 520.3], [538, 517.8], [590, 516.9], [640, 515.5], [689, 509.7], [737, 491.3], [786, 475.3], [835, 465], [874, 461.5]],
  // the thin ones behind the roof
  [[800, 443.4], [851, 425.1], [900, 413.1], [949, 406.2], [1000, 401.2], [1051, 399.3], [1101, 408.2], [1153, 414.3], [1204, 425.7], [1255, 439.5], [1289, 446.8]],
  [[1020, 440.2], [1072, 437.4], [1120, 435.3], [1168, 429.8], [1216, 420.8], [1264, 411], [1313, 401.8], [1345, 397]],
  [[900, 427.9], [953, 419.5], [1005, 416.8], [1056, 414.6], [1106, 422.1], [1155, 431.5], [1207, 440.9], [1240, 446]],
  // two short strokes over the tail
  [[1105, 467], [1155, 454], [1204, 438.2], [1235, 430.1]],
  [[1207, 480.8], [1252, 454.2], [1286, 434.3]],
];

/** The car and its wheels: nothing in here moves, no flame of ours lies on it. */
export const CAR: readonly Shape[] = [
  [
    [276, 600], [284, 575], [318, 556], [350, 552], [395, 546], [450, 546], [510, 538], [560, 531], [640, 524], [690, 518], [722, 497], [780, 477], [830, 466], [900, 462],
    [960, 465], [983, 458], [974, 444], [1035, 440], [1034, 470], [1070, 474], [1095, 462], [1106, 476], [1140, 480], [1162, 472], [1200, 476], [1214, 487], [1262, 480],
    [1284, 452], [1314, 446], [1326, 480], [1322, 520], [1330, 574], [1332, 606], [1322, 622], [1350, 642], [1346, 654], [1330, 668], [1310, 682], [1284, 684], [1264, 668], [1256, 652], [1230, 648], [1196, 640], [1180, 668], [1160, 700],
    [1138, 716], [1100, 721], [1056, 712], [1022, 692], [900, 690], [650, 692], [630, 708], [596, 711], [566, 702], [540, 716], [506, 721], [468, 713], [440, 692], [424, 662],
    [360, 654], [312, 640], [286, 620],
  ],
];

/** Vertices of one point of a lane's ribbon: x, y, side (-1 or 1), arc, lane, fade. */
export const VERTEX = 6;
/** Half the width of a ribbon: the curve and the glow round it. */
export const RIBBON = 26;

export interface LaneEnd {
  x: number;
  y: number;
  /** Unit direction the light leaves in. */
  dx: number;
  dy: number;
  /** Arc where it leaves. */
  arc: number;
}

export interface Ribbons {
  vertices: Float32Array;
  count: number;
  /** Where each lane begins and ends, both looking outward. */
  starts: LaneEnd[];
  ends: LaneEnd[];
  /** A point of the lane at an arc (clamped to it). */
  at: (lane: number, arc: number) => { x: number; y: number };
}

/** Arcs are counted from the lamp, so light sent into all lanes at once runs as one front. */
export const arcOf = (x: number): number => (x - LAMP.x) * 1.03;

function catmull(p: readonly (readonly [number, number])[], i: number, f: number): [number, number] {
  const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
  const of = (k: 0 | 1) =>
    0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f);
  return [of(0), of(1)];
}

/** One triangle strip for all lanes (joined by empty triangles). */
export function buildRibbons(lanes = LANES, perSpan = 4): Ribbons {
  const out: number[] = [];
  const starts: LaneEnd[] = [];
  const ends: LaneEnd[] = [];
  const paths = lanes.map((lane) => {
    const pts: [number, number, number][] = [];
    let arc = arcOf(lane[0][0]);
    for (let i = 0; i < (lane.length - 1) * perSpan + 1; i++) {
      const k = Math.min(lane.length - 2, Math.floor(i / perSpan));
      const [x, y] = catmull(lane, k, i / perSpan - k);
      const before = pts[pts.length - 1];
      if (before) arc += Math.hypot(x - before[0], y - before[1]);
      pts.push([x, y, arc]);
    }
    return pts;
  });
  paths.forEach((pts, lane) => {
    const [from, to] = [pts[0][2], pts[pts.length - 1][2]];
    pts.forEach(([x, y, arc], i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [tx, ty] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const fade = Math.min(1, (arc - from) / 70) * Math.min(1, (to - arc) / 75);
      const pair = [-1, 1].map((side) => [x - ty * side * RIBBON, y + tx * side * RIBBON, side, arc, lane, Math.max(0, fade)]);
      if (i === 0 && out.length) out.push(...out.slice(-VERTEX), ...pair[0]);
      out.push(...pair[0], ...pair[1]);
      if (i === 0) starts.push({ x, y, dx: -tx, dy: -ty, arc });
      if (i === pts.length - 1) ends.push({ x, y, dx: tx, dy: ty, arc });
    });
  });
  const at = (lane: number, arc: number) => {
    const pts = paths[lane];
    let i = 0;
    while (i < pts.length - 2 && pts[i + 1][2] < arc) i++;
    const [p, q] = [pts[i], pts[i + 1]];
    const f = Math.min(1, Math.max(0, (arc - p[2]) / (q[2] - p[2] || 1)));
    return { x: p[0] + (q[0] - p[0]) * f, y: p[1] + (q[1] - p[1]) * f };
  };
  return { vertices: Float32Array.from(out), count: out.length / VERTEX, starts, ends, at };
}
