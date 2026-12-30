/**
 * The clear ice on the title, as after freezing rain: a height over every point, swollen into lobes along the
 * edges the rain came from, thick at one end of the title and almost nothing at the other. Baked once. Pure.
 */
import { clamp, lerp, smoothstep } from "../kit/geometry";
import { toLetters } from "./crystals";
import { along, alongAt, clearance, type Room } from "./layout";
import { EDGE, type Outline } from "./letters";
import { createRidges, type Ridges } from "./segments";

/** Samples per px. */
export const GRAIN = 1.5;

export interface Crust {
  /** Height in px over the stage from (left, top), `w` x `h` samples. */
  height: Float32Array;
  w: number;
  h: number;
  left: number;
  top: number;
  /** Old breaks inside it: thin planes seen almost from the side. */
  craze: Ridges;
  at: (x: number, y: number) => number;
}

/** How much ice there is at `share` of the way to the heavy end: little at first, one lump on the way, most at the end. */
export function load(share: number): number {
  const hump = (at: number, wide: number) => Math.exp(-(((share - at) / wide) ** 2));
  return clamp(0.06 + 0.94 * Math.pow(smoothstep(0.44, 0.96, share), 1.15) + 0.6 * hump(0.3, 0.06) + 0.16 * hump(0.03, 0.03), 0, 1);
}

/** Smooth noise, 0 to 1, about one hill every `size` px. */
function hills(rng: () => number): (x: number, y: number, size: number) => number {
  const N = 64;
  const v = Float32Array.from({ length: N * N }, () => rng());
  const get = (x: number, y: number) => v[(((y % N) + N) % N) * N + (((x % N) + N) % N)];
  return (x, y, size) => {
    const [fx, fy] = [x / size, y / size];
    const [ix, iy] = [Math.floor(fx), Math.floor(fy)];
    const [u, w] = [smoothstep(0, 1, fx - ix), smoothstep(0, 1, fy - iy)];
    return lerp(lerp(get(ix, iy), get(ix + 1, iy), u), lerp(get(ix, iy + 1), get(ix + 1, iy + 1), u), w);
  };
}

export function* growCrust(o: Outline, room: Room, chill: number, rng: () => number): Generator<void, Crust, void> {
  const { ink, k, heavy } = room;
  const left = Math.max(0, Math.floor(ink.left - (heavy > 0 ? 26 : 72) * k));
  const top = Math.max(0, Math.floor(ink.top - 62 * k));
  const right = Math.min(room.stage.width, ink.left + ink.width + 72 * k);
  const bottom = Math.min(room.floor + 2, ink.top + ink.height + 22 * k);
  const [w, h] = [Math.ceil((right - left) * GRAIN), Math.ceil((bottom - top) * GRAIN)];
  let height = new Float32Array(w * h);
  const noise = hills(rng);
  /** A round lump of ice, its middle at (x, y); `flat` squashes it. */
  const lump = (x: number, y: number, r: number, flat = 1) => {
    // Never into the words or the man.
    r = Math.min(r, Math.max(1.4, clearance(room, x, y)));
    const [cx, cy, cr] = [(x - left) * GRAIN, (y - top) * GRAIN, r * GRAIN];
    for (let j = Math.max(1, Math.ceil(cy - cr)); j <= Math.min(h - 2, cy + cr); j++) {
      const in_ = cr * cr - (j - cy) ** 2;
      const half = Math.sqrt(Math.max(0, in_));
      for (let i = Math.max(1, Math.ceil(cx - half)); i <= Math.min(w - 2, cx + half); i++) {
        const z = (Math.sqrt(Math.max(0, in_ - (i - cx) ** 2)) / GRAIN) * flat;
        if (z > height[j * w + i]) height[j * w + i] = z;
      }
    }
  };
  let [crown, foot] = [Infinity, -Infinity];
  for (let i = 0; i < o.edge.length; i += EDGE) if (o.edge[i + 4] === 0) [crown, foot] = [Math.min(crown, o.edge[i + 1]), Math.max(foot, o.edge[i + 1])];
  const tall = foot - crown;
  let done = 0;
  for (let i = 0; i < o.edge.length; i += EDGE) {
    const [ex, ey, nx, ny, line] = [o.edge[i], o.edge[i + 1], o.edge[i + 2], o.edge[i + 3], o.edge[i + 4]];
    const [x, y, share] = [ink.left + ex, ink.top + ey, along(room, ink.left + ex)];
    const much = load(share) * chill;
    // Rain from the upper right: it stays on what faces up, and on the outermost sides.
    const high = line === 0 && ey < crown + tall * 0.24;
    const side = share > 0.955 && line === 0;
    const facing = Math.max(0, -ny) * (high ? 1 : line ? 0.1 : 0.12) + Math.max(0, nx * heavy) * (side ? 0.85 : 0.06) + Math.max(0, ny) * 0.06;
    const lobes = Math.pow(noise(x, y * 0.5, 17 * k), 1.4) * 1.15 + 0.22 * noise(x + 300, y, 6 * k);
    const r = (1.5 + 24 * much * lobes * facing) * k;
    // On the outermost side it swells away from the letter and only laps over its rim: the letter must be read.
    const off = side && nx * heavy > 0.4 ? 0.8 : 0.18;
    lump(x + nx * r * off, y + ny * r * 0.18 - r * (high ? 0.3 : 0.05), r, 0.92);
    // Heavy lobes, one now and then.
    if ((high || side) && much > 0.45 && -ny + nx * heavy > 0.5 && rng() < 0.13 * much) {
      const big = (5 + 17 * much * (0.3 + 0.7 * rng())) * k;
      const [bx, by] = [x + nx * big * (side ? 1.15 : 0.5) + 2 * k * heavy, y - big * (0.3 + 0.5 * rng())];
      // Longer than high: water ran along it.
      for (const a of [-0.5, 0, 0.45]) lump(bx + a * big, by + Math.abs(a) * big * 0.35, big * (1 - Math.abs(a) * 0.35), 0.9);
    }
    // Where water ran down over the face and froze on its way.
    if (high && ny < -0.6 && rng() < 0.05 * smoothstep(0.2, 0.9, much)) {
      const long = tall * (0.35 + 0.75 * rng());
      let sway = 0;
      for (let d = 0, q = 0; d < long; d += 1.4, q = d / long) {
        sway += (rng() - 0.5) * 0.5;
        lump(x + sway, y + d, (4.4 - 1.7 * q + 1.9 * smoothstep(0.75, 1, q)) * k * (0.75 + 0.35 * much), 0.8);
      }
    }
    if (++done % 260 === 0) yield;
  }
  // At the heavy end it hangs over, and has begun to run down.
  for (const [dx, from, long, wide] of [[10, 0.3, 26, 10], [21, 0.05, 30, 12], [33, -0.1, 22, 9]] as const) {
    let sway = 0;
    for (let d = 0; d < long * k * chill; d += 1.2) {
      const q = d / (long * k * chill);
      sway += (rng() - 0.52) * 0.22;
      const knot = 1 + 0.16 * Math.sin(d * 0.55 / k + dx);
      lump(alongAt(room, 1) + heavy * dx * k + sway, ink.top + tall * from + d, (wide * Math.pow(1 - q * q, 0.6) * knot + 2) * k);
    }
  }
  yield;
  // Over the faces lies a glaze, hardly thicker than a coat of paint on the left.
  for (let j = 1; j < h - 1; j++) {
    for (let i = 1; i < w - 1; i++) {
      const [x, y] = [left + i / GRAIN, top + j / GRAIN];
      const d = toLetters(o, room, x, y);
      const share = along(room, x);
      const deep = (y - ink.top - crown) / tall;
      // Heavy on the left it hangs on the title's first letter: that one stays open, also between its arms.
      const first = heavy < 0 && share > 0.9 && share < 1 && deep < 1.02;
      if (first && d > 1.6 && deep > 0.1) height[j * w + i] = Math.min(height[j * w + i], 1.6 * k);
      if (d > 1.6) continue;
      const film = (0.7 + 2.6 * load(share) * (0.3 + noise(x, y, 13 * k))) * k * smoothstep(1.6, -3, d);
      // Thick ice hides what lies under it: over a face, below its crown, it stays shallow enough to read through.
      const most = ((first ? 2 : 5) + (first ? 0.5 : 2.4) * Math.max(0, d + 4) + 40 * smoothstep(first ? 0.14 : 0.42, first ? 0 : 0.16, deep)) * k;
      height[j * w + i] = Math.min(most, Math.max(film, height[j * w + i]));
    }
    if (j % 40 === 0) yield;
  }
  // Water rounds off every seam between two lobes.
  const rounds = Math.max(2, Math.round(2.4 * k));
  for (let n = 0; n < rounds; n++) {
    for (const [a, b] of [[1, 0], [0, 1]] as const) {
      const next = new Float32Array(w * h);
      const s = a + b * w;
      for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) next[j * w + i] = height[j * w + i] * 0.5 + (height[j * w + i - s] + height[j * w + i + s]) * 0.25;
      height = next;
      yield;
    }
  }
  const at = (x: number, y: number) => {
    const [i, j] = [Math.round((x - left) * GRAIN), Math.round((y - top) * GRAIN)];
    return i < 0 || j < 0 || i >= w || j >= h ? 0 : height[j * w + i];
  };
  return { height, w, h, left, top, at, craze: crazeIn({ w, h, left, top, at }, k, rng) };
}

/** Bundles of short straight breaks where the ice is thick, most of them leaving one another at a sharp angle. */
function crazeIn(c: Pick<Crust, "w" | "h" | "left" | "top" | "at">, k: number, rng: () => number): Ridges {
  const out = createRidges(512);
  for (let i = 0, left = 46; i < 6000 && left > 0; i++) {
    let [x, y] = [c.left + (rng() * c.w) / GRAIN, c.top + (rng() * c.h) / GRAIN];
    if (c.at(x, y) < (5 + 7 * rng()) * k) continue;
    left--;
    let a = rng() * 6.283;
    for (let n = 1 + Math.floor(rng() * 4); n > 0; n--) {
      const long = (3.5 + rng() * 9) * k;
      const [x1, y1] = [x + Math.cos(a) * long, y + Math.sin(a) * long];
      const wide = (1.1 + rng() * 2.6) * k;
      out.add(x - c.left, y - c.top, x1 - c.left, y1 - c.top, wide, wide * (0.5 + rng()), 0.35 + rng() * 0.65, 0.2 + rng() * 0.5);
      if (rng() < 0.6) [x, y] = [lerp(x, x1, 0.3 + rng() * 0.7), lerp(y, y1, 0.3 + rng() * 0.7)];
      a += (rng() < 0.5 ? -1 : 1) * (0.5 + rng() * 0.9);
    }
  }
  return out;
}
