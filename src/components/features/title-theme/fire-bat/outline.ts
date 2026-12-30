/** What is where in the still, traced on its 1280 x 720 copy. */
import type { Shape } from "../kit";

export const PICTURE = "c3OHQncTAnKFhdOTX7D3LTW6son";
export const SIZE = { width: 1280, height: 720 } as const;

/** Batman, clockwise from the tip of his left ear in the picture. Fire goes behind him. */
export const MAN: Shape = [
  [560, 245], [571, 262], [582, 282], [596, 277], [612, 271], [630, 268], [631, 262], [625, 247], [619, 231], [640, 249], [655, 271], [668, 299],
  [680, 324], [688, 345], [689, 370], [693, 395], [701, 412], [715, 418], [735, 423], [760, 422], [780, 425], [800, 437], [818, 455], [828, 480],
  [838, 510], [848, 545], [856, 580], [866, 620], [878, 660], [890, 695], [899, 721], [484, 721], [492, 700], [505, 688], [512, 650], [519, 610],
  [524, 585], [526, 550], [530, 520], [537, 500], [550, 487], [575, 475], [600, 462], [616, 450], [625, 447], [612, 437], [600, 420], [588, 398],
  [577, 372], [568, 340], [563, 310], [561, 285],
];

/** The hole between the towers: the left wing from its tip along the top, his ears, the right wing, and the tail behind him. */
export const BAT: Shape = [
  [133, 489], [165, 465], [196, 449], [230, 439], [262, 418], [286, 401], [310, 394], [330, 375], [352, 364], [375, 351], [400, 339], [430, 329],
  [470, 329], [510, 327], [545, 319], [566, 311], [580, 296], [590, 262], [606, 288], [630, 288], [648, 250], [660, 268], [690, 258], [706, 243],
  [716, 214], [731, 194], [746, 164], [751, 134], [766, 111], [796, 99], [806, 79], [821, 58], [851, 39], [880, 34], [906, 29], [930, 13], [946, -4],
  [986, -4], [990, 14], [966, 48], [951, 70], [946, 95], [962, 112], [982, 126], [991, 150], [1002, 166], [1002, 186], [986, 206], [966, 216],
  [951, 235], [956, 256], [946, 271], [910, 277], [870, 291], [850, 302], [831, 316], [816, 336], [801, 351], [796, 376], [790, 398], [770, 430],
  [742, 470], [716, 510], [692, 552], [672, 606], [650, 556], [620, 520], [586, 502], [545, 496], [520, 498], [492, 506], [470, 520], [446, 534],
  [420, 545], [394, 552], [372, 532], [355, 519], [330, 500], [310, 489], [294, 477], [270, 469], [240, 467], [200, 475], [170, 481],
];

/** Points of the outline that hide behind him: fire cannot come in there. */
const BEHIND: readonly (readonly [number, number, number, number])[] = [[545, 230, 700, 330], [528, 400, 905, 720]];

/** Where a fuse can reach the bat: points along its open edges, about every `step` px. */
export function doors(step = 12): [number, number][] {
  const out: [number, number][] = [];
  BAT.forEach(([x0, y0], i) => {
    const [x1, y1] = BAT[(i + 1) % BAT.length];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 0; k < n; k++) {
      const [x, y] = [x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n];
      if (y > 4 && !BEHIND.some(([l, t, r, b]) => x > l && x < r && y > t && y < b)) out.push([x, y]);
    }
  });
  return out;
}

/** How far left he reaches at a height of the picture; Infinity above and below him. */
export function manLeft(y0: number, y1: number): number {
  let left = Infinity;
  for (const [x, y] of MAN) if (y >= y0 - 14 && y <= y1 + 14) left = Math.min(left, x);
  return left;
}
