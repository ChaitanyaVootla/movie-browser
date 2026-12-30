/** What is painted once per visit, in small bites between other work: the noise the mud is folded from, the duckweed, the drowned leaves, the dragonflies' wings. */
import { between, createRng, PAINTED_ONCE, type Rng } from "../kit";

export const NOISE = 256;
export const WEED = 512;
/** Wings: fore wing in the upper half, hind wing in the lower. */
export const WING = { width: 512, height: 256 } as const;
export const LEAF = 128;

export interface Paintings {
  /** Value, its two slopes (per tile), a finer value. */
  noise: Float32Array;
  weed: HTMLCanvasElement;
  leaves: HTMLCanvasElement;
  wings: HTMLCanvasElement;
}
const BITE_MS = 5;

/** A tiling value noise with smooth slopes. */
export function tileNoise(rng: Rng, cells: number): (x: number, y: number) => number {
  const g = Float32Array.from({ length: cells * cells }, () => rng());
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y) => {
    const [px, py] = [x * cells, y * cells];
    const [i, j] = [Math.floor(px), Math.floor(py)];
    const [u, v] = [fade(px - i), fade(py - j)];
    const at = (a: number, b: number) => g[(((b % cells) + cells) % cells) * cells + (((a % cells) + cells) % cells)];
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement("canvas");
  [c.width, c.height] = [w, h];
  return [c, c.getContext("2d", PAINTED_ONCE)];
}

/**
 * One frond of duckweed: two or three little lobes. Red = its light, green = the order in which fronds
 * appear when a clump gets denser, blue = its hue.
 */
function frond(g: CanvasRenderingContext2D, rng: Rng, x: number, y: number): void {
  const r = between(rng, 5.4, 9.6);
  const turn = rng() * 6.28;
  const order = Math.floor(rng() * 255);
  const hue = Math.floor(rng() * 255);
  const lobes = rng() < 0.55 ? 3 : 2;
  for (const [ox, oy] of [[0, 0], [WEED, 0], [-WEED, 0], [0, WEED], [0, -WEED]]) {
    if (x + ox < -12 || x + ox > WEED + 12 || y + oy < -12 || y + oy > WEED + 12) continue;
    for (let i = 0; i < lobes; i++) {
      const a = turn + (i * 6.28) / lobes;
      const [cx, cy] = [x + ox + Math.cos(a) * r * 0.62, y + oy + Math.sin(a) * r * 0.62];
      g.save();
      g.translate(cx, cy);
      g.rotate(a);
      const s = r * (i === 0 ? 0.86 : 0.7);
      const light = g.createRadialGradient(-s * 0.25, -s * 0.3, 0, 0, 0, s * 1.1);
      light.addColorStop(0, `rgb(255,${order},${hue})`);
      light.addColorStop(0.55, `rgb(190,${order},${hue})`);
      light.addColorStop(1, `rgb(70,${order},${hue})`);
      g.fillStyle = light;
      g.beginPath();
      g.ellipse(0, 0, s, s * 0.78, 0, 0, 7);
      g.fill();
      g.strokeStyle = `rgba(120,${order},${hue},.8)`;
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(-s * 0.7, 0);
      g.lineTo(s * 0.6, 0);
      g.stroke();
      g.restore();
    }
  }
}

/** Two drowned leaves side by side: brown, ribbed, eaten at the edge. */
function leaf(g: CanvasRenderingContext2D, rng: Rng, left: number): void {
  const c = LEAF / 2;
  g.save();
  g.translate(left + c, c);
  const edge = (t: number, side: number) => side * Math.sin(Math.PI * t ** 0.8) ** 0.9 * c * 0.52 * (1 + 0.1 * Math.sin(t * 41 + side) + 0.06 * Math.sin(t * 97));
  g.beginPath();
  for (let i = 0; i <= 40; i++) g.lineTo((i / 20 - 1) * c * 0.88, edge(i / 40, 1));
  for (let i = 40; i >= 0; i--) g.lineTo((i / 20 - 1) * c * 0.88, edge(i / 40, -1));
  g.closePath();
  const fill = g.createLinearGradient(-c, -c * 0.5, c, c * 0.5);
  fill.addColorStop(0, "#6a4a20");
  fill.addColorStop(0.5, "#8d6a2c");
  fill.addColorStop(1, "#4b3517");
  g.fillStyle = fill;
  g.fill();
  g.clip();
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(${rng() < 0.5 ? "30,18,8" : "170,130,60"},${0.1 + rng() * 0.2})`;
    g.beginPath();
    g.ellipse(between(rng, -c, c), between(rng, -c * 0.6, c * 0.6), between(rng, 2, 9), between(rng, 2, 6), rng() * 3, 0, 7);
    g.fill();
  }
  g.strokeStyle = "rgba(214,176,98,.75)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(-c, 0);
  g.quadraticCurveTo(0, 5, c, 0);
  g.stroke();
  g.lineWidth = 0.9;
  for (let i = 1; i < 9; i++) {
    const x = -c * 0.8 + (i / 9) * c * 1.5;
    for (const s of [1, -1]) {
      g.beginPath();
      g.moveTo(x, 2);
      g.quadraticCurveTo(x + 10, s * 10, x + 20, s * 32);
      g.stroke();
    }
  }
  g.restore();
}

/** The outline of a wing from its root (t = 0) to its tip: how far the front and the back edge are from the axis, in shares of the length. */
function wingEdge(t: number, hind: boolean): [number, number] {
  const root = Math.min(1, t * 9) ** 0.6;
  const tip = Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2 * (t > 0.8 ? 1 : 0)));
  const front = 0.055 + 0.018 * Math.sin(t * 3.1);
  const back = hind ? 0.17 * Math.exp(-(((t - 0.3) / 0.36) ** 2)) + 0.1 : 0.075 + 0.055 * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 1.2;
  return [front * root * tip, back * root * tip];
}

function wing(g: CanvasRenderingContext2D, rng: Rng, top: number, hind: boolean): void {
  const L = WING.width - 16;
  g.save();
  g.translate(8, top + 44);
  const at = (t: number, s: number): [number, number] => {
    const [f, b] = wingEdge(t, hind);
    return [t * L, (s < 0 ? s * f : s * b) * L];
  };
  const outline = () => {
    g.beginPath();
    for (let i = 0; i <= 60; i++) g.lineTo(...at(i / 60, -1));
    for (let i = 60; i >= 0; i--) g.lineTo(...at(i / 60, 1));
    g.closePath();
  };
  outline();
  // The skin: hardly there, a little brown near the root.
  const skin = g.createLinearGradient(0, 0, L, 0);
  skin.addColorStop(0, "rgba(214,170,84,.5)");
  skin.addColorStop(0.12, "rgba(224,214,176,.2)");
  skin.addColorStop(1, "rgba(226,234,220,.17)");
  g.fillStyle = skin;
  g.fill();
  g.save();
  outline();
  g.clip();
  const line = (a: [number, number], b: [number, number], w: number, k = 0.85) => {
    g.strokeStyle = `rgba(42,28,14,${k})`;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(...a);
    g.lineTo(...b);
    g.stroke();
  };
  // Long veins fanning out from the root, cross veins between them, finer cells towards the back edge.
  const long = [-0.45, 0, 0.3, 0.55, 0.78];
  long.forEach((s, i) => {
    for (let k = 1; k <= 40; k++) {
      const bow = (t: number) => s * (0.55 + 0.45 * Math.sin(Math.PI * t * 0.9));
      line(at((k - 1) / 40, bow((k - 1) / 40)), at(k / 40, bow(k / 40)), i < 2 ? 2.2 : 1.4);
    }
  });
  for (let i = 0; i < 34; i++) line(at(0.04 + i / 36, -1), at(0.043 + i / 36, 0), 1.1, 0.75);
  for (let row = 0; row < 4; row++) {
    const n = 26 + row * 8;
    for (let i = 0; i < n; i++) {
      const t = 0.08 + (i + rng() * 0.6) * (0.9 / n);
      line(at(t, long[row + 1]), at(t + 0.008, long[row + 2] ?? 1), 0.95, 0.62);
    }
  }
  g.restore();
  outline();
  g.strokeStyle = "rgba(44,28,12,.9)";
  g.lineWidth = 1.5;
  g.stroke();
  g.beginPath();
  for (let i = 0; i <= 50; i++) g.lineTo(...at(i / 50, -0.96));
  g.lineWidth = 3.4;
  g.stroke();
  // The dark cell near the tip every dragonfly has.
  const [a, b] = [at(0.83, -0.95), at(0.9, -0.95)];
  g.lineWidth = 6.5;
  g.strokeStyle = "rgba(70,34,10,.95)";
  g.beginPath();
  g.moveTo(a[0], a[1] + 2);
  g.lineTo(b[0], b[1] + 2);
  g.stroke();
  g.restore();
}

/** Calls `done` when all is there. Returns the way to stop it. */
export function paintAll(done: (p: Paintings) => void): () => void {
  const rng = createRng(4242);
  const noise = new Float32Array(NOISE * NOISE * 4);
  const [big, mid, small, fine] = [tileNoise(rng, 5), tileNoise(rng, 11), tileNoise(rng, 23), tileNoise(rng, 47)];
  const value = (x: number, y: number) => big(x, y) * 0.8 + mid(x, y) * 0.2;
  const [weed, wg] = canvas(WEED, WEED);
  const [leaves, lg] = canvas(LEAF * 2, LEAF);
  const [wings, ng] = canvas(WING.width, WING.height);
  let row = 0;
  let fronds = 0;
  let last = 0;
  let timer = 0;
  const e = 0.35 / NOISE;
  const work = (): boolean => {
    if (row < NOISE) {
      for (let i = 0; i < NOISE; i++) {
        const [x, y, o] = [i / NOISE, row / NOISE, (row * NOISE + i) * 4];
        const v = value(x, y);
        noise[o] = v;
        noise[o + 1] = (value(x + e, y) - v) / e;
        noise[o + 2] = (value(x, y + e) - v) / e;
        noise[o + 3] = fine(x, y) * 0.65 + small(y, x) * 0.35;
      }
      row++;
      return true;
    }
    if (fronds < 1500) {
      if (wg) for (let i = 0; i < 30; i++) frond(wg, rng, rng() * WEED, rng() * WEED);
      fronds += 30;
      return true;
    }
    if (last === 0 && lg) for (const left of [0, LEAF]) leaf(lg, rng, left);
    if (last === 1 && ng) wing(ng, rng, 0, false);
    if (last === 2 && ng) wing(ng, rng, WING.height / 2, true);
    return ++last < 4;
  };
  const bite = () => {
    const t0 = performance.now();
    let more = true;
    while (more && performance.now() - t0 < BITE_MS) more = work();
    if (more) timer = window.setTimeout(bite, 0);
    else done({ noise, weed, leaves, wings });
  };
  timer = window.setTimeout(bite, 0);
  return () => window.clearTimeout(timer);
}
