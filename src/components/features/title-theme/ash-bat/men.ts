/** The two men of the still, in its own pixels (1920 x 1080): what flies far off goes behind them. */
import type { PictureSize, Shape } from "../kit";

export const STILL = "1Jpkm9qZcsT0mSyVXgs4VlGjPNI";
export const SIZE: PictureSize = { width: 1920, height: 1080 };

const LEFT: Shape = [
  [628, 292], [636, 228], [664, 190], [712, 168], [772, 160], [832, 172], [884, 212], [912, 258], [920, 312], [908, 356], [884, 380], [876, 424], [852, 446], [836, 452], [812, 500], [792, 536], [818, 572],
  [848, 604], [858, 660], [846, 716], [814, 760], [800, 826], [858, 822], [916, 848], [958, 896], [976, 960], [976, 1080], [130, 1080], [138, 1020], [196, 962], [188, 880], [208, 800], [262, 724], [310, 640],
  [352, 560], [420, 500], [500, 464], [590, 438], [648, 430], [640, 372],
];
const RIGHT: Shape = [
  [1066, 96], [1084, 50], [1128, 22], [1190, 10], [1262, 28], [1322, 22], [1352, 44], [1370, 100], [1376, 148], [1404, 160], [1410, 196], [1392, 236], [1412, 262], [1470, 244], [1510, 266], [1566, 280],
  [1626, 214], [1700, 176], [1784, 160], [1860, 168], [1920, 192], [1920, 1080], [1262, 1080], [1244, 980], [1228, 890], [1262, 850], [1240, 800], [1196, 742], [1190, 690], [1222, 600], [1246, 520], [1246, 440],
  [1284, 396], [1220, 372], [1176, 322], [1150, 268], [1112, 226], [1082, 180],
];
const BLADE: Shape = [[1084, 384], [1130, 392], [1186, 430], [1236, 510], [1290, 640], [1334, 778], [1376, 800], [1374, 826], [1244, 862], [1262, 826], [1216, 726], [1150, 590], [1108, 470]];
export const MEN: readonly Shape[] = [LEFT, RIGHT, BLADE];

/** Their faces: middle and radius in shares of the picture's width / height / width. Nothing rests there. */
export const FACES: readonly (readonly [number, number, number])[] = [
  [0.401, 0.31, 0.088],
  [0.645, 0.2, 0.1],
];
/** Where a long ball goes down: the light between their heads, and the crowns on the left. */
export const GAPS: readonly (readonly [number, number])[] = [
  [0.52, 0.34],
  [0.265, 0.25],
];
/** Trees left of both, for a picture that fills the width. */
export const BESIDE: readonly [number, number] = [0.09, 0.26];
/** Tree tops a hit can shake something out of. */
export const CROWNS: readonly (readonly [number, number])[] = [
  [0.27, 0.22],
  [0.33, 0.1],
  [0.5, 0.3],
  [0.52, 0.12],
  [0.18, 0.3],
  [0.76, 0.08],
];
