/** Leaf spiral: where the ball of wind hangs, the way of the wind and the outline of the runner. Pure. */
import { clamp, type Point, type Rect } from "../kit/geometry";

export const PICTURE = "768tmD6TajPbT1Ggn0AdAWfJVZH";

/** His outline, traced on a 1300 x 1406 crop that starts at 44 % of the picture's width and is 52 % wide. */
const CROP = { x: 0.44, w: 0.52 / 1300, h: 1 / 1406 };
const TRACE: readonly (readonly number[][])[] = [
  [
    [163, 200], [176, 172], [206, 164], [275, 158], [312, 155], [342, 164], [356, 134], [385, 186], [430, 119], [443, 181], [503, 127], [502, 203], [555, 181], [524, 231], [583, 254], [544, 277], [574, 297], [610, 335], [655, 382], [695, 410],
    [748, 424], [768, 360], [774, 310], [788, 291], [812, 287], [836, 300], [840, 330], [836, 450], [870, 449], [905, 462], [920, 490], [946, 494], [1028, 424], [1060, 415], [1086, 440], [1080, 480], [1008, 552], [1057, 572], [1074, 668],
    [1122, 663], [1150, 688], [1140, 712], [1076, 738], [1062, 790], [1040, 812], [1112, 866], [1119, 892], [1102, 918], [1062, 908], [1005, 850], [918, 876], [906, 935], [922, 1050], [941, 1255], [924, 1306], [930, 1406], [858, 1406], [862, 1328], [848, 1333],
    [828, 1250], [768, 1040], [706, 888], [640, 912], [690, 912], [708, 945], [702, 1086], [674, 1119], [608, 1112], [598, 1060], [602, 1006], [560, 1012], [528, 1010], [492, 1052], [430, 1040], [355, 1012], [309, 935], [350, 862], [443, 803], [447, 783], [508, 768], [512, 742],
    [566, 734], [500, 722], [479, 690], [497, 662], [535, 658], [545, 640], [448, 537], [392, 510], [348, 440], [331, 408], [302, 392], [298, 355], [275, 368], [282, 346], [236, 331], [288, 304], [236, 252], [284, 268], [270, 215], [236, 237], [218, 253], [172, 238],
  ],
  [[566, 285], [650, 281], [688, 234], [701, 190], [625, 104], [691, 50], [689, 112], [708, 183], [735, 98], [822, 55], [889, 80], [800, 113], [742, 152], [725, 205], [744, 253], [737, 305], [700, 342], [640, 344], [588, 326]],
];
/** The same in shares of the picture. */
export const RUNNER: readonly (readonly Point[])[] = TRACE.map((shape) => shape.map(([x, y]) => ({ x: CROP.x + x * CROP.w, y: y * CROP.h })));

/** The picture on the layer: its left, top and css width and height. */
export type Picture = Rect;

export interface WindScene {
  width: number;
  height: number;
  /** Where the ball hangs at rest and how big it is. */
  home: Point;
  r: number;
  /** The way of the wind: two bends, end to end (x, y of seven points). */
  way: readonly Point[];
  leaves: number;
  /** Where leaves are kept darker: the title and the lines of text. */
  calm: readonly Rect[];
  picture: Picture;
}

/** The clear sky left of the runner; where the title stands on it, a small ball over the title instead. */
export function placeWind(width: number, height: number, logo: Rect, picture: Picture, texts: readonly Rect[]): WindScene {
  const phone = width < 768;
  const sky = { x: picture.left + 0.3 * picture.width, y: picture.top + 0.215 * picture.height };
  let r = clamp(picture.height * 0.185, 30, 150);
  let home = sky;
  if (phone) home = { x: picture.left + 0.2 * picture.width, y: picture.top + 0.28 * picture.height };
  else if (sky.x - r < logo.left + logo.width) {
    r = clamp(logo.top * 0.42, 26, 52);
    home = { x: logo.left + logo.width * 0.6, y: Math.max(r + 6, logo.top * 0.5) };
  }
  const top = home.y - r * 0.92;
  const rest = width - home.x;
  const way = [
    { x: -60, y: top + r * (phone ? 2.2 : 0.75) },
    { x: home.x * 0.3, y: top - r * 0.1 },
    { x: home.x * 0.68, y: top + r * 0.62 },
    { x: home.x, y: top },
    { x: home.x + rest * 0.3, y: top + r * 0.1 },
    { x: home.x + rest * 0.5, y: home.y + r * 2.4 },
    { x: width + 70, y: home.y + r * 0.6 },
  ];
  return { width, height, home, r, way, leaves: phone ? 130 : 256, calm: [logo, ...texts], picture };
}

/** A point `s` (0..1) of the way, and which way the wind goes there. */
export function onWay(way: readonly Point[], s: number): Point & { dx: number; dy: number } {
  const k = clamp(s, 0, 1) * 2;
  const i = k < 1 ? 0 : 3;
  const t = k < 1 ? k : k - 1;
  const [a, b, c, d] = [way[i], way[i + 1], way[i + 2], way[i + 3]];
  const u = 1 - t;
  const at = (p: "x" | "y") => u * u * u * a[p] + 3 * u * u * t * b[p] + 3 * u * t * t * c[p] + t * t * t * d[p];
  const to = (p: "x" | "y") => u * u * (b[p] - a[p]) + 2 * u * t * (c[p] - b[p]) + t * t * (d[p] - c[p]);
  const [dx, dy] = [to("x"), to("y")];
  const l = Math.hypot(dx, dy) || 1;
  return { x: at("x"), y: at("y"), dx: dx / l, dy: dy / l };
}
