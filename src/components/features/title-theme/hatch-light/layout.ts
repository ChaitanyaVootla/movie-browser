/**
 * Hatch light: where the lid lies and what lies round it. The ground is a real plane seen from standing height, in metres round the
 * middle of the lid: x to the right, z away from us, h up. Pure.
 */
import { clamp, lerp } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import type { SurfaceScene } from "../kit/surface/measure";

export const PICTURE = "3XbRBvOuQdToIKhTQ0j91iSL3pE";
/** All of them, from the woman with the child to the man at the right. */
export const PEOPLE: readonly (readonly [number, number])[] = [
  [0.066, 0.34], [0.074, 0.24], [0.09, 0.19], [0.125, 0.2], [0.158, 0.183], [0.178, 0.21], [0.205, 0.17], [0.226, 0.148], [0.252, 0.17], [0.264, 0.24],
  [0.286, 0.192], [0.312, 0.21], [0.336, 0.18], [0.357, 0.163], [0.376, 0.2], [0.402, 0.16], [0.42, 0.148], [0.446, 0.185], [0.469, 0.168], [0.494, 0.2],
  [0.51, 0.14], [0.53, 0.128], [0.556, 0.165], [0.585, 0.172], [0.607, 0.21], [0.628, 0.197], [0.655, 0.18], [0.677, 0.162], [0.697, 0.19], [0.716, 0.163],
  [0.746, 0.2], [0.779, 0.16], [0.817, 0.17], [0.836, 0.185], [0.857, 0.146], [0.878, 0.19], [0.9, 0.27], [0.912, 0.4], [0.89, 0.49], [0.84, 0.5],
  [0.78, 0.5], [0.735, 0.555], [0.68, 0.53], [0.6, 0.51], [0.556, 0.565], [0.47, 0.565], [0.43, 0.59], [0.37, 0.55], [0.31, 0.53], [0.22, 0.5],
  [0.155, 0.5], [0.13, 0.44], [0.07, 0.42],
];

/** The lid's radius, the height of its rim, m; the pane's share of the radius. */
export const [LID, RIM, PANE] = [0.62, 0.075, 0.66];
export const LENS = 640;
/** The earth on the lid, cells a side, over 1.15 radii each way. */
export const [COVER, REACH] = [48, 1.15];

export interface HatchScene extends SurfaceScene {
  /** Middle of the lid and half its width, css px. */
  lid: { x: number; y: number; r: number };
  /** Horizon (css px), eye height (m), distance of the lid (m). */
  horizon: number;
  eye: number;
  far: number;
  /** Down from here there is ground, css px. */
  ground: number;
}

export function placeHatch(s: SurfaceScene): HatchScene {
  const right = s.texts.reduce((m, t) => Math.max(m, t.left + t.width), s.ink.left + s.ink.width);
  const r = s.phone ? Math.min(186, s.width * 0.46) : clamp(s.width * 0.118, 118, 176);
  const flat = s.phone ? 0.56 : 0.42;
  const foot = s.ink.top + s.ink.height;
  // On phones the texts lie on the dark pane; elsewhere the lid is right of them, at their feet.
  const lid = s.phone ? { x: s.width / 2, y: Math.min(s.height - r * flat - 2, foot + r * flat + 4), r } : { x: Math.min(right + r * 1.02, s.width - r * 0.95), y: s.height - r * flat - 38, r };
  const k = r / LID;
  const far = LENS / k;
  const eye = flat * far;
  return { ...s, lid, eye, far, horizon: lid.y - eye * k, ground: s.phone ? foot - 40 : Math.max(s.still.top + 0.5 * s.still.height, foot - 60) };
}

export const toScreen = (s: HatchScene, x: number, z: number, h = 0) => {
  const k = LENS / (s.far + z);
  return { x: s.lid.x + x * k, y: s.horizon + (s.eye - h) * k, k };
};
/** The spot on the ground under a point of the screen; far away above the horizon. */
export const toGround = (s: HatchScene, x: number, y: number) => {
  const k = Math.max(40, (y - s.horizon) / s.eye);
  return { x: (x - s.lid.x) / k, z: LENS / k - s.far };
};

export interface Leaf {
  x: number;
  z: number;
  h: number;
  size: number;
  yaw: number;
  pitch: number;
  roll: number;
  tone: number;
  vx: number;
  vz: number;
  vh: number;
  spin: number;
  /** In the air. */
  free: boolean;
  home: { x: number; z: number; yaw: number };
}
export interface Frond {
  x: number;
  y: number;
  long: number;
  angle: number;
  curl: number;
  seed: number;
  /** 0 = lit, 1 = only an outline before the mist. */
  dark: number;
}
export interface Root {
  line: { x: number; y: number; z: number; r: number; tie: number }[];
}

/** On the lid a leaf lies higher. */
export const floorAt = (x: number, z: number): number => (Math.hypot(x, z) < LID * 1.05 ? RIM : 0);

export function scatterLeaves(s: HatchScene, rng: Rng): Leaf[] {
  const out: Leaf[] = [];
  const near = LENS / ((s.height + 26 - s.horizon) / s.eye);
  const back = LENS / Math.max(60, (s.ground + 8 - s.horizon) / s.eye);
  const add = (x: number, z: number, size: number) => {
    const yaw = rng() * 6.28;
    out.push({ x, z, h: floorAt(x, z) + 0.004, size, yaw, pitch: between(rng, -0.3, 0.3), roll: between(rng, -0.35, 0.35), tone: rng(), vx: 0, vz: 0, vh: 0, spin: 0, free: false, home: { x, z, yaw } });
  };
  const area = ((s.width / LENS) * (back * back - near * near)) / 2;
  const many = Math.min(640, Math.round(area * (s.phone ? 26 : 17)));
  for (let i = 0; i < many; i++) {
    const d = Math.sqrt(lerp(near * near, back * back, rng()));
    const x = (between(rng, -20, s.width + 20) - s.lid.x) * (d / LENS);
    const z = d - s.far;
    // Few on the lid by chance: those are laid by hand below.
    if (Math.hypot(x, z) < LID * 1.02) continue;
    add(x, z, between(rng, 0.055, 0.125) * (rng() < 0.12 ? 1.5 : 1));
  }
  // The wind has left them at its left and far side.
  for (let i = 0; i < 44; i++) {
    const a = between(rng, 1.3, 4.3);
    const r = LID * between(rng, 0.45, 1.12);
    add(Math.cos(a) * r, Math.sin(a) * r, between(rng, 0.06, 0.13));
  }
  for (let i = 0; i < 5; i++) add(LID * between(rng, -0.4, 0.6), LID * between(rng, -0.55, 0.3), between(rng, 0.06, 0.1));
  return out;
}

/** The earth on the lid: thick at the left and far side, thin in the middle. */
export function layEarth(rng: Rng): Float32Array<ArrayBuffer> {
  const out = new Float32Array(COVER * COVER);
  const [p1, p2] = [rng() * 6, rng() * 6];
  for (let j = 0; j < COVER; j++) for (let i = 0; i < COVER; i++) {
    const [x, z] = [((i + 0.5) / COVER) * 2 * REACH - REACH, ((j + 0.5) / COVER) * 2 * REACH - REACH];
    const wave = 0.16 * Math.sin(x * 4.1 + p1) + 0.12 * Math.sin(z * 5.3 + p2) + 0.08 * Math.sin((x + z) * 9);
    out[j * COVER + i] = clamp(0.3 - 0.72 * x + 0.5 * z + wave, 0, 1);
  }
  return out;
}

export function growPlants(s: HatchScene, rng: Rng): { fronds: Frond[]; roots: Root[] } {
  const fronds: Frond[] = [];
  const bush = (x: number, y: number, n: number, long: number, dark: number, lean = 0) => {
    for (let i = 0; i < n; i++) fronds.push({ x: x + between(rng, -10, 10), y: y + between(rng, -6, 6), long: long * between(rng, 0.72, 1.14), angle: lerp(-1.3, 1.3, (i + 0.5) / n) + lean + between(rng, -0.14, 0.14), curl: between(rng, 0.45, 1), seed: rng(), dark });
  };
  const roots: Root[] = [];
  const root = (points: [number, number, number][]) => {
    const line: Root["line"] = [];
    for (let i = 0; i + 1 < points.length; i++) for (let j = 0; j < 9; j++) {
      const t = j / 9;
      const e = t * t * (3 - 2 * t);
      const [a, b] = [points[i], points[i + 1]];
      const at = toScreen(s, lerp(a[0], b[0], t) + 0.03 * Math.sin((i + t) * 5), lerp(a[1], b[1], e));
      line.push({ x: at.x, y: at.y - lerp(a[2], b[2], t) * at.k * 0.5, z: at.k * 0.6, r: lerp(a[2], b[2], t) * at.k, tie: 0 });
    }
    roots.push({ line });
  };
  const l = LID;
  if (s.phone) {
    bush(4, s.height - 26, 4, 84, 0, 0.5);
    bush(s.width - 4, s.height - 30, 4, 84, 0, -0.5);
    bush(-6, s.ink.top + 40, 3, 96, 1, 0.8);
    bush(s.width + 6, s.ink.top + 40, 3, 96, 1, -0.8);
    root([[-l * 1.7, 0.5, 0.05], [-l * 1.15, 0.52, 0.042], [-l * 0.5, l * 1.22, 0.03], [l * 0.3, l * 1.3, 0.014]]);
    return { fronds, roots };
  }
  const { lid } = s;
  const room = s.width - lid.x - lid.r;
  if (room > 200) bush(lid.x + lid.r * 1.42, lid.y + 26, 6, 104, 0, 0.2);
  bush(lid.x - lid.r * 0.5, s.ground + 44, 5, 62, 0.35);
  bush(s.ink.left - 44, s.height - 34, 4, 96, 0.15, 0.55);
  if (room > 200) bush(s.width * 0.93, s.height - 26, 6, 118, 0.1, -0.2);
  else bush(s.width - 6, lid.y - lid.r * 0.62, 4, 66, 0.2, -0.5);
  // Outlines behind the title, seen when it gets light.
  bush(s.ink.left - 60, s.ink.top + s.ink.height * 0.7, 6, 240, 1, 0.55);
  bush(s.ink.left + s.ink.width * 0.42, s.ink.top + s.ink.height + 6, 7, 250, 1);
  bush(s.ink.left + s.ink.width * 0.9, s.ink.top + s.ink.height + 20, 6, 180, 1, 0.1);
  root([[-3.1, 0.2, 0.075], [-2.0, 0.42, 0.062], [-l * 1.28, 0.3, 0.05], [-l * 0.75, l * 0.98, 0.036], [l * 0.1, l * 1.3, 0.022], [l * 0.9, l * 1.5, 0.008]]);
  root([[3.4, 0.75, 0.06], [2.2, 0.5, 0.05], [l * 1.7, 0.34, 0.034], [l * 1.25, 0.42, 0.018], [l * 0.95, 0.52, 0.006]]);
  return { fronds, roots };
}
