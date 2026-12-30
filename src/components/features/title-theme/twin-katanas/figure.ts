/**
 * The pinned still (/y0GYq81TuwY0IFgopWvGOdANxOB.jpg), traced by hand in its own pixels at 1280 x 720: him, the two grips
 * on his back, the neon sign and the dark windows the shots come from. Another still needs another trace.
 */
import type { Shape } from "../kit";

export const PICTURE = "y0GYq81TuwY0IFgopWvGOdANxOB";
export const SIZE = { width: 1280, height: 720 };

const HEAD: Shape = [
  [576, 340], [573, 300], [573, 240], [573, 180], [577, 140], [582, 115], [589, 98], [600, 84], [620, 72], [640, 58], [660, 43], [680, 32],
  [700, 25], [730, 21], [760, 23], [780, 28], [800, 36], [820, 44], [836, 46], [850, 52], [862, 66], [880, 88], [891, 108], [900, 132],
  [908, 160], [913, 190], [915, 220], [913, 250], [908, 278], [904, 300], [901, 320], [891, 340], [884, 352], [879, 368], [875, 384], [871, 404],
  [870, 430], [869, 446], [864, 462], [840, 520], [700, 540], [600, 420],
];
const BODY: Shape = [
  [560, 246], [574, 244], [600, 330], [640, 400], [700, 470], [866, 450], [872, 432], [890, 428], [896, 444], [905, 458], [908, 470], [914, 480], [934, 484],
  [972, 496], [1004, 508], [1050, 528], [1082, 552], [1112, 580], [1142, 610], [1166, 640], [1186, 674], [1202, 720], [240, 720], [262, 682],
  [290, 622], [330, 578], [372, 556], [388, 546], [405, 530], [420, 512], [428, 503], [433, 489], [440, 474], [437, 460], [434, 430], [438, 402],
  [444, 382], [450, 364], [460, 351], [470, 346], [490, 334], [500, 329], [508, 319], [520, 311], [540, 310], [545, 296], [553, 291], [561, 298],
];
/** Him without the grips. */
export const HIM: readonly Shape[] = [HEAD, BODY];
export const HOOD: readonly Shape[] = [HEAD];

interface Grip {
  /** Where it disappears behind him, on its middle line. */
  base: readonly [number, number];
  /** Out of the scabbard, unit. */
  out: readonly [number, number];
  half: number;
  length: number;
}
/** Left one in front of the sign, right one in front of the windows. */
export const GRIPS: readonly [Grip, Grip] = [
  { base: [463, 381], out: [-0.5868, -0.8098], half: 25.5, length: 190 },
  { base: [862, 423], out: [0.4457, -0.8952], half: 28.5, length: 280 },
];

/** The sign: left, top, right, bottom. */
export const SIGN = [0, 150, 632, 520] as const;

/** Dark windows of the towers behind him, where a barrel can flash. The last two lie outside the picture. */
export const WINDOWS: readonly (readonly [number, number])[] = [
  [520, 96], [398, 60], [300, 118], [196, 78], [566, 128], [1075, 196], [1168, 120], [1236, 212], [1020, 86], [1118, 330], [2900, 540], [-1700, 60],
];
/** His depth in the air in front of the photo: what is farther passes behind him. */
export const HIM_Z = -900;
export const SLUG_NAME = "twin-katanas";
