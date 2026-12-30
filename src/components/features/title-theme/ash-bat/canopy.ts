/** What a hit shakes out of the tree tops: leaves, bits of wood and a broken spray, near and far, each with its own way to fall. */
import { clamp, lerp, smoothstep, type Circle, type Rect, type Rng } from "../kit";
import { basis } from "./bodies";
import type { Boards } from "./boards";
import { leaf } from "./debris";
import { behind, project, type Camera, type V3 } from "./layout";
import { SPRAY, TWIGS } from "./sprites";

interface Falling {
  what: "leaf" | "twig" | "spray";
  kind: number;
  /** A leaf rocks from side to side, or rolls about its long axis and slides off sideways. */
  rolls: boolean;
  p: [number, number, number];
  v: [number, number, number];
  size: number;
  /** Speed at which the air holds it. */
  speed: number;
  drift: number;
  beat: number;
  phase: number;
  lean: number;
  age: number;
  life: number;
  shade: number;
}
export type { Falling };

export interface Wood {
  camera: Camera;
  hero: readonly [number, number];
  /** Tree tops on screen: x, y, spread. */
  crowns: readonly V3[];
  /** The hit. */
  from: V3;
  /** Half the length of a leaf on the plane of the title. */
  leaf: number;
  faces: readonly Circle[];
  /** Title and text: nothing falls over them. */
  words: Rect;
  few: boolean;
}

function one(w: Wood, what: Falling["what"], at: V3, s: number, late: number, burst: number, rng: Rng): Falling {
  const p = behind(w.camera, at[0] + (rng() - 0.5) * at[2] * 2, at[1] + (rng() - 0.6) * at[2] * 1.5, s);
  const a = rng() * Math.PI * 2;
  const heavy = what !== "leaf";
  const out = burst * (0.35 + 0.65 * rng());
  return {
    what, kind: Math.floor(rng() * 6), rolls: rng() < 0.45, p: [p[0], p[1], p[2]], v: [Math.cos(a) * out, Math.sin(a) * out * 0.6 - out * 0.25, rng() * out * 0.5],
    size: w.leaf * (what === "spray" ? 5.2 : what === "twig" ? 1.5 + 1.2 * rng() : 0.85 + 0.75 * rng()),
    speed: heavy ? 1500 + 500 * rng() : 380 + 300 * rng(), drift: (rng() - 0.5) * (heavy ? 60 : 300), beat: heavy ? (rng() - 0.5) * 7 : 5 + 4 * rng(), phase: rng() * 6.3, lean: (rng() - 0.5) * 1.1,
    age: -late, life: heavy ? 1.3 : 1.7 + 0.6 * rng(), shade: 0.75 + 0.35 * rng(),
  };
}

/** The hit runs through the wood: first where it struck, then the crowns next to it, then what was still hanging. */
export function shake(w: Wood, rng: Rng): Falling[] {
  const out: Falling[] = [];
  const reach = w.hero[0] * 1.5;
  for (const k of w.crowns) {
    const away = Math.hypot(k[0] - w.from[0], k[1] - w.from[1]) / reach;
    const n = Math.round((w.few ? 11 : 17) * lerp(1.7, 0.75, clamp(away * 3, 0, 1)));
    for (let i = 0; i < n; i++) {
      // Far ones are many and small, some come down close behind the two.
      const s = lerp(0.2, 0.68, rng() ** 2.4);
      out.push(one(w, "leaf", k, s, away + (i < n * 0.45 ? 0.08 * rng() : 0.1 + 0.6 * rng()), i < n * 0.45 ? 900 : 120, rng));
    }
  }
  for (let i = 0; i < (w.few ? 4 : 7); i++) out.push(one(w, "twig", w.from, lerp(0.3, 0.6, rng()), 0.12 * rng(), 700, rng));
  out.push({ ...one(w, "spray", w.from, 0.46, 0.05, 160, rng), beat: 1.6, phase: 0.5 });
  // A few pass close to us, where there is neither a face nor a word.
  const right = w.words.left + w.words.width;
  const lanes = [[right + 50, Math.min(w.hero[0], ...w.faces.map((f) => f.x - f.r)) - 24], [Math.max(...w.faces.map((f) => f.x + f.r)) + 40, w.hero[0] - 30]];
  for (const [a, b] of lanes) {
    for (let i = 0; b - a > 50 && i < 3; i++) {
      const f = one(w, "leaf", [lerp(a, b, (i + 0.2 + 0.6 * rng()) / 3), -30, 6], 0.95 + 0.35 * rng(), 0.25 + 0.75 * rng(), 0, rng);
      out.push({ ...f, drift: clamp(f.drift, -40, 40), v: [0, f.speed, 0], life: 1.8 });
    }
  }
  return out;
}

export function stepCanopy(list: Falling[], dt: number, hero: readonly [number, number], c: Camera): Falling[] {
  for (const f of list) {
    f.age += dt;
    if (f.age < 0) continue;
    const u = f.beat * f.age + f.phase;
    const slide = f.what === "leaf" && !f.rolls ? Math.cos(u) * 210 : f.drift;
    // At the end of each swing a rocking leaf nearly stands still in the air.
    const fall = f.what === "leaf" && !f.rolls ? f.speed * (0.45 + 0.95 * Math.cos(u) ** 2) : f.speed;
    const hold = Math.min(1, dt * (f.what === "leaf" ? 4.2 : 1.9));
    f.v[0] += (slide - f.v[0]) * hold;
    f.v[1] += (fall - f.v[1]) * hold;
    f.v[2] += -f.v[2] * hold;
    for (let k = 0; k < 3; k++) f.p[k] += f.v[k] * dt;
  }
  return list.filter((f) => f.age < f.life && project(c, f.p)[1] < hero[1] + 30);
}

/** How it is turned: rocking, flat side down, or rolling with its long axis across. */
function turnOf(f: Falling, t: number): V3 {
  const u = f.beat * t + f.phase;
  if (f.what !== "leaf") return [0.5 * Math.sin(u * 1.3), 0.6 * Math.sin(u * 0.9 + 1), u];
  if (f.rolls) return [u * 2.1, f.lean * 0.6, 1.57 + f.lean];
  return [1.05 + 0.6 * Math.sin(u), 0.75 * Math.sin(u), f.phase + 0.3 * Math.sin(u)];
}

/** `where`: what is behind the bat, or in front of it. */
export function drawCanopy(list: readonly Falling[], boards: Boards, c: Camera, words: Rect, dusk: (x: number) => number, where: "back" | "front"): void {
  if (!list.length) return;
  boards.use("sprites");
  for (const f of list) {
    if (f.age < 0) continue;
    const [x, y, s] = project(c, f.p);
    if (s < 0.86 !== (where === "back")) continue;
    const [dx, dy] = [Math.max(words.left - x, x - words.left - words.width, 0), Math.max(words.top - y, 0)];
    const alpha = smoothstep(0, 0.07, f.age) * smoothstep(f.life, f.life - 0.4, f.age) * smoothstep(4, 40, Math.hypot(dx, dy));
    if (alpha < 0.02) continue;
    // What moves fast is a streak, as in the photo's own shutter.
    const gap = Math.hypot(f.v[0], f.v[1]) * s * 0.013;
    const n = clamp(Math.ceil(gap / 1.1), 1, Math.ceil(clamp(f.size * s * 0.6, 1, 10)));
    const a = n === 1 ? alpha : alpha * (1 - 0.12 ** (1.6 / n));
    const far = where === "back" ? 1 : 0;
    const shade = f.shade * dusk(x) * (far ? lerp(0.62, 0.95, smoothstep(0.25, 0.75, s)) : 1);
    const back = 0.013 / Math.max(1, n - 1);
    const turn = turnOf(f, f.age);
    if (f.what === "leaf") {
      leaf(boards, f.p, turn, f.size, f.kind, 0.38, shade, a, far, n, [f.v[0] * back, f.v[1] * back, 0]);
      continue;
    }
    const [r, d] = basis(turn);
    const [l, h] = f.what === "spray" ? [f.size, f.size / 2] : [f.size, f.size];
    const [x1, y1]: [V3, V3] = [[r[0] * l, r[1] * l, r[2] * l], [d[0] * h, d[1] * h, d[2] * h]];
    const cell = f.what === "spray" ? SPRAY : TWIGS[f.kind % TWIGS.length];
    for (let i = 0; i < n; i++) boards.flat([f.p[0] - f.v[0] * back * i, f.p[1] - f.v[1] * back * i, f.p[2]], x1, y1, cell, [shade, shade, shade * 0.96, a], far);
  }
}
