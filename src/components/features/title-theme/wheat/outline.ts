/** Gladiator's still, traced: the top of its wheat, the man, how tall an ear is at every depth. All in picture pixels (1280 x 720). */
import type { PictureSize, Shape } from "../kit";

export const PICTURE = "hND7xAaxxBgaIspp9iMsaEXOSTz";
export const SIZE: PictureSize = { width: 1280, height: 720 };

/** Where the wheat ends against the hills. Left of the picture (x < 0) the same slope goes on, `drop` lower (it stays under the tagline). */
export function ridge(x: number, drop = 0): number {
  const q = Math.max(0, x);
  const t = Math.min(1, Math.max(0, 1 + x / 260));
  return 478 - 0.0976 * x + 2.38e-5 * q * q + drop * (1 - t * t * (3 - 2 * t));
}

/** Length of an ear with its beard `d` pixels below the ridge: measured on the still's own strokes (13 at the ridge, about 75 at the foot). */
export const earAt = (d: number): number => 13 + 0.25 * Math.max(0, d);

/** The man, traced closely (head and body, his left arm in the picture, his right one): no light of ours falls on him. */
export const BODY: readonly Shape[] = [
  [
    [964, 194], [975, 196], [984, 204], [991, 216], [993, 228], [990, 242], [985, 250], [986, 262], [988, 270], [996, 280], [1006, 277], [1032, 277], [1040, 284],
    [1048, 288], [1050, 301], [1059, 304], [1065, 320], [1059, 331], [1050, 340], [1036, 367], [1034, 375], [1032, 395], [1037, 412], [1030, 425], [1040, 446], [1043, 464],
    [1035, 474], [1010, 472], [985, 474], [958, 474], [945, 466], [922, 460], [902, 458], [909, 446], [917, 430], [918, 402], [915, 385], [913, 377], [900, 350], [888, 343],
    [878, 335], [881, 318], [888, 303], [900, 292], [918, 286], [926, 282], [940, 278], [944, 274], [943, 264], [940, 250], [934, 238], [931, 222], [933, 208], [940, 200], [950, 195],
  ],
  [[888, 343], [915, 352], [913, 377], [905, 392], [895, 410], [888, 430], [880, 445], [868, 458], [850, 468], [824, 470], [838, 455], [845, 436], [850, 424], [858, 404], [866, 386], [877, 366]],
  [[1036, 340], [1059, 331], [1067, 350], [1075, 370], [1081, 390], [1084, 410], [1081, 428], [1074, 448], [1062, 460], [1050, 463], [1044, 450], [1047, 425], [1052, 396], [1049, 388], [1036, 367]],
];

/** The man down to where the wheat closes in front of him, and the dark gap his legs leave in it. */
export const MAN: Shape = [
  [928, 200], [955, 190], [985, 200], [996, 235], [1012, 270], [1050, 290], [1066, 330], [1084, 400], [1080, 450], [1056, 482], [1040, 505], [1010, 522],
  [985, 560], [972, 575], [955, 520], [915, 510], [880, 482], [845, 486], [812, 492], [815, 470], [850, 430], [880, 345], [885, 300], [925, 272], [932, 240],
];

/** The same two curves for the shaders. `uField.w` is the drop. */
export const OUTLINE_GLSL = `
float ridge(float x){float q=max(x,0.);return 478.-.0976*x+2.38e-5*q*q+uField.w*(1.-smoothstep(-260.,0.,x));}
float earAt(float d){return 13.+.25*max(d,0.);}`;
