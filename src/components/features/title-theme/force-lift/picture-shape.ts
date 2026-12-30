/** The still in its own pixels: where the flat begins, and what stands in front of anything that flies over it. */
import type { Shape } from "../kit";

export const PICTURE = "mleEJUPlGvckJWHMNZVjpPGMSL8";
export const SIZE = { width: 1280, height: 720 } as const;
/** Where the mirror begins, and the line on it where things that hang over it are reflected (a little behind the two). */
export const HORIZON = 555;
export const FOOT = 606;

// Traced on a crop at twice the size with its corner at (720, 40).
const trace = (...p: number[]): Shape => Array.from({ length: p.length / 2 }, (_, i) => [720 + p[i * 2] / 2, 40 + p[i * 2 + 1] / 2] as const);

/** The two who stand on the flat: a hole for everything drawn behind them. */
export const FIGURES: readonly Shape[] = [
  trace(400, 26, 440, 45, 470, 90, 483, 150, 480, 178, 520, 190, 590, 205, 620, 235, 638, 280, 638, 350, 650, 440, 662, 480, 664, 540, 700, 580, 740, 640, 770, 700, 820, 770, 870, 815, 937, 855, 915, 885, 905, 930, 907, 970, 880, 965, 862, 935, 800, 945, 765, 985, 690, 990, 610, 970, 600, 930, 590, 880, 570, 820, 575, 880, 580, 930, 578, 990, 555, 1000, 545, 1080, 530, 1130, 535, 1190, 480, 1195, 470, 1205, 395, 1215, 392, 1180, 405, 1130, 395, 1060, 370, 1010, 345, 1000, 347, 965, 360, 940, 350, 925, 330, 920, 335, 800, 320, 730, 305, 700, 310, 640, 290, 690, 240, 660, 235, 600, 232, 480, 265, 470, 270, 380, 250, 330, 250, 280, 290, 230, 340, 210, 365, 235, 320, 150, 320, 90, 350, 45),
  trace(600, 215, 640, 140, 655, 50, 668, 55, 675, 120, 690, 135, 728, 130, 700, 160, 660, 185, 625, 232),
  trace(103, 1003, 160, 990, 190, 962, 225, 953, 258, 968, 285, 968, 275, 995, 262, 1005, 275, 1020, 290, 1040, 320, 1090, 325, 1110, 310, 1140, 325, 1165, 328, 1188, 165, 1190, 163, 1140, 145, 1138, 138, 1110, 130, 1090, 160, 1045, 165, 1020, 120, 1020),
  trace(190, 955, 240, 850, 290, 780, 318, 735, 318, 780, 275, 850, 235, 950),
];
/** The left edge of whoever stands furthest left. */
export const FIGURES_LEFT = 720 + 103 / 2;
