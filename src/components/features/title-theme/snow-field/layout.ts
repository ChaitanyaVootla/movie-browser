/**
 * Where everything is, in the layer's css pixels. Pure. Shares of the still were measured on it: a new image needs
 * new ones.
 *
 * The snow is a height field on a grid of `x` (screen column) and `w` (how far away, in px of the near edge). What is
 * further away is smaller by `exp(-w / d0)`, so a cell is as wide as it is deep everywhere and the snow can slide on
 * it as on a flat table; the ground's own line on the screen is `yh + hc * exp(-w / d0)`.
 */
import { clamp, type Rect } from "../kit";

/** The still these numbers belong to: two men in cold blue light, a red and a white blade crossed between them. */
export const PICTURE = { name: "2XL7mAs5hwQ7xynoKqrnRvaSNYo", width: 1920, height: 1080 } as const;

type Shape = readonly (readonly [number, number])[];
/** The two men, in the still's pixels at 1920: nothing is ever drawn on them, and they throw the shadows on the snow. */
export const MEN: readonly Shape[] = [
  [[565, 330], [578, 270], [620, 235], [680, 226], [735, 250], [758, 295], [740, 340], [738, 400], [715, 432], [670, 436], [685, 500], [690, 560], [700, 625], [760, 675], [790, 680], [795, 660], [850, 645], [845, 720], [800, 770], [755, 806], [700, 800], [620, 785], [560, 740], [510, 735], [480, 790], [540, 900], [580, 1000], [580, 1080], [245, 1080], [300, 960], [290, 860], [275, 740], [300, 650], [350, 590], [400, 480], [470, 410], [540, 380]],
  [[1355, 335], [1357, 250], [1372, 170], [1402, 130], [1455, 114], [1508, 130], [1535, 180], [1560, 250], [1597, 303], [1650, 315], [1712, 355], [1745, 410], [1757, 500], [1765, 620], [1800, 800], [1835, 960], [1865, 1080], [1232, 1080], [1250, 870], [1280, 640], [1268, 634], [1245, 575], [1205, 545], [1203, 505], [1245, 493], [1275, 520], [1310, 540], [1325, 470], [1360, 395], [1420, 355]],
];
/** The left man's back and boots, the lowest middle of the light between the two, both blades (from, to). */
const BACK = 0.142;
const GLOW = { x: 0.545, y: 0.64 };
export const RED = [0.42, -0.02, 0.635, 0.455] as const;
export const WHITE = [0.443, 0.6, 0.667, 0.12] as const;

/** How much smaller the far edge is, and where on that way the title stands on a wide screen. */
const FAR = 0.34;
const STAND = 0.82;
/** How steeply we look down: a hollow is this much flatter than wide at the near edge. */
const TILT = 0.42;
const MAX_CELLS = 62_000;

export interface Hero {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect;
  /** The lines of text and the buttons under the title. */
  rows: readonly Rect[];
  /** The still's own box, before we move it. */
  photo: Rect;
}

export interface Ground {
  /** Horizon, camera height, its distance: see the top of this file. */
  yh: number;
  hc: number;
  d0: number;
  /** Cells and their size; column 0 is at `x0`, row 0 is the nearest. */
  cols: number;
  rows: number;
  cell: number;
  x0: number;
}

export interface Scene {
  width: number;
  height: number;
  phone: boolean;
  /** 1 on a hero 540 px high. */
  s: number;
  ink: Rect;
  rows: readonly Rect[];
  photo: Rect;
  /** What the still is moved and scaled by, so that the left man is clear of the title. */
  shift: number;
  scale: number;
  ground: Ground;
  /** Where the far edge of the snow is on the right, and the crest at the title's foot. */
  low: number;
  crest: number;
  /** How far away the title stands in the snow. */
  stand: number;
  /** How much larger the shapes of the snow are where much of it is in sight; 1 on a wide screen. */
  swell: number;
  /** The slope beside the title: from the crest at `slope[0]` down to the men at `slope[1]`. */
  slope: readonly [number, number];
  /** The light between the men. */
  light: { x: number; y: number };
}

/** The men stay whole and clear of the title: on narrow screens the still shrinks towards the upper right corner. */
export function asideOf(h: Pick<Hero, "width" | "phone" | "ink" | "photo">): { shift: number; scale: number } {
  const { photo, ink, width } = h;
  if (h.phone || photo.width < 2) return { shift: 0, scale: 1 };
  const right = photo.left + photo.width;
  const room = ink.top > 0.42 * photo.height;
  // Room above the title: both men stand over it. Else the left one's back is beside it.
  const want = room ? width / 0.93 : (width - (ink.left + ink.width + 8)) / (1 - BACK);
  const scale = clamp(want / photo.width, 0.6, 1);
  return { shift: Math.round(Math.min(right, width) - photo.width * scale - photo.left), scale };
}

const FULL = { shift: 0, scale: 1 };

export function sceneOf(h: Hero): Scene | null {
  const { width: W, height: H, phone, ink } = h;
  if (ink.width < 80 || h.photo.width < 100) return null;
  const aside = asideOf(h);
  const { shift, scale } = aside.scale > 0.995 ? FULL : aside;
  const photo = { left: h.photo.left + shift, top: h.photo.top, width: h.photo.width * scale, height: h.photo.height * scale };
  const s = clamp(Math.min(H / 540, W / 900), 0.62, 1.25);
  const foot = ink.top + ink.height;
  const low = Math.round(Math.min(H * 0.81, photo.top + photo.height * (phone ? 0.93 : 0.805)));
  const crest = Math.min(foot + 1, low);
  const hc = (H + 16 - low) / (1 - FAR);
  const d0 = hc / TILT;
  const deep = d0 * Math.log(1 / FAR);
  const cell = Math.max(3, Math.sqrt((W * deep) / MAX_CELLS));
  const men = photo.left + 0.2 * photo.width;
  const from = ink.left + ink.width - 6 * s;
  const yh = low - FAR * hc;
  const scene: Scene = {
    width: W, height: H, phone, s, ink, rows: h.rows, photo, shift, scale, low, crest, swell: clamp((hc / (182 * s)) ** 0.8, 1, 2.6),
    stand: STAND * deep,
    slope: [from, Math.max(from + 120 * s, men)],
    ground: { yh, hc, d0, cell, cols: Math.ceil(W / cell) + 6, rows: Math.ceil(deep / cell) + 1, x0: -2.5 * cell },
    light: { x: photo.left + GLOW.x * photo.width, y: photo.top + GLOW.y * photo.height },
  };
  // In the middle of the snow it stands where the ground is as low as its foot.
  if (foot > low) {
    const middle = ink.left + ink.width / 2;
    while (scene.stand > cell && groundY(scene.ground, scene.stand) - driftHeight(scene, middle, scene.stand) < foot - 1) scene.stand -= cell / 2;
  }
  return scene;
}

/** The ground's line on the screen at a distance `w`, without any snow on it. */
export const groundY = (g: Ground, w: number): number => g.yh + g.hc * Math.exp(-w / g.d0);

/** The big shape: a drift that carries the title and runs down to the men. In px at the size of that place. */
export function driftHeight(l: Scene, x: number, w: number): number {
  const g = l.ground;
  const t = w / (g.d0 * Math.log(1 / FAR));
  const rise = groundY(g, STAND * g.d0 * Math.log(1 / FAR)) - l.crest;
  if (rise <= 0) return 0;
  const k = clamp((x - l.slope[0]) / (l.slope[1] - l.slope[0]), 0, 1);
  const side = 1 - k * k * (3 - 2 * k);
  const face = t < STAND ? Math.sin((Math.PI / 2) * (t / STAND)) ** 1.1 : 1 - 0.5 * (t - STAND);
  return rise * side * face;
}
