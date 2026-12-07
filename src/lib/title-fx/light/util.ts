/**
 * Small helpers shared by the light renderers: color strings, 1D value noise,
 * a tileable 2D noise texture (for carving haze out of beams), and a soft
 * glint sprite. All framework-free; everything that touches the DOM is
 * created lazily and cached per module.
 */

export type Rgb3 = [number, number, number];

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (e0: number, e1: number, x: number) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
let current: () => number = Math.random;

/**
 * The lights' random source: Math.random, or a seeded generator while a
 * seeded light is being created or drawn (see `withRandom`), so a title's
 * `seed` gives the same strikes, specks and motes on every visit.
 */
export const random = () => current();
export const rand = (a: number, b: number) => a + random() * (b - a);

/** Run `fn` with `rng` as the random source (null = Math.random). */
export function withRandom<T>(rng: (() => number) | null, fn: () => T): T {
  if (!rng) return fn();
  const prev = current;
  current = rng;
  try {
    return fn();
  } finally {
    current = prev;
  }
}

/** A small seeded PRNG (mulberry32, public domain). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rgba = ([r, g, b]: Rgb3, a: number) => `rgba(${r | 0},${g | 0},${b | 0},${a < 0 ? 0 : a > 1 ? 1 : a})`;
export const mix = (a: Rgb3, b: Rgb3, t: number): Rgb3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function hash(i: number, seed: number): number {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Smooth 1D value noise in [0, 1]. */
export function vnoise(x: number, seed = 0): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash(i, seed), hash(i + 1, seed), u);
}

/** Fractal 1D noise in [0, 1]. */
export function fbm(x: number, seed = 0, octaves = 3): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += vnoise(x * f, seed + o * 17) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}

let tile: HTMLCanvasElement | null = null;

/**
 * A 128px tileable fractal value-noise texture, white with the noise in alpha.
 * Used with `destination-out` to carve slow, uneven haze out of light shafts.
 */
export function noiseTile(): HTMLCanvasElement {
  if (tile) return tile;
  const N = 128;
  const [c, g] = canvas(N, N);
  tile = c;
  if (!g) return c;
  const img = g.createImageData(N, N);
  const lattice = (p: number, x: number, y: number, s: number) => hash(((x % p) + p) % p + (((y % p) + p) % p) * 131, s);
  const octave = (px: number, py: number, p: number, s: number) => {
    const x = (px / N) * p;
    const y = (py / N) * p;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = lerp(lattice(p, xi, yi, s), lattice(p, xi + 1, yi, s), ux);
    const b = lerp(lattice(p, xi, yi + 1, s), lattice(p, xi + 1, yi + 1, s), ux);
    return lerp(a, b, uy);
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const n = octave(x, y, 4, 3) * 0.55 + octave(x, y, 8, 5) * 0.3 + octave(x, y, 16, 9) * 0.15;
      const v = smooth(0.25, 0.85, n);
      const k = (y * N + x) * 4;
      img.data[k] = 255;
      img.data[k + 1] = 255;
      img.data[k + 2] = 255;
      img.data[k + 3] = Math.round(v * 255);
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/**
 * Carve drifting haze out of whatever is drawn: removes up to `amount` of the
 * alpha, following the noise texture. `scale` is the noise feature size in px.
 */
export function carveHaze(g: CanvasRenderingContext2D, w: number, h: number, t: number, amount: number, scale: number, vx = 4, vy = -1.5) {
  // Never draw the tile shrunk (a minified pattern aliases into a grid):
  // pick the mip whose texels land at >= 1 device px.
  const device = scale * Math.abs(g.getTransform().a);
  const size = device >= 128 ? 128 : device >= 64 ? 64 : device >= 32 ? 32 : 16;
  const pat = g.createPattern(noiseMip(size), "repeat");
  if (!pat) return;
  const sc = scale / size;
  pat.setTransform(new DOMMatrix().translateSelf(t * vx, t * vy).scaleSelf(sc, sc));
  g.save();
  g.globalCompositeOperation = "destination-out";
  g.globalAlpha = amount;
  g.fillStyle = pat;
  g.fillRect(0, 0, w, h);
  g.restore();
}

/**
 * An offscreen layer at a fraction of the main canvas. Draw in main-canvas
 * coordinates between `begin` and `end`; `end` upscales it with smoothing,
 * which turns hard wedge and polygon edges into soft volumetric falloff for
 * the price of a tiny canvas (no blur filter).
 */
export class SoftLayer {
  private c: HTMLCanvasElement | null = null;
  private g: CanvasRenderingContext2D | null = null;
  constructor(private f: number) {}
  begin(w: number, h: number): CanvasRenderingContext2D | null {
    if (!this.c) {
      this.c = document.createElement("canvas");
      this.g = this.c.getContext("2d");
    }
    const c = this.c;
    const g = this.g;
    if (!g) return null;
    const cw = Math.max(1, Math.ceil(w * this.f));
    const ch = Math.max(1, Math.ceil(h * this.f));
    if (c.width !== cw) c.width = cw;
    if (c.height !== ch) c.height = ch;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, cw, ch);
    g.setTransform(this.f, 0, 0, this.f, 0, 0);
    return g;
  }
  end(dst: CanvasRenderingContext2D, alpha = 1) {
    if (!this.c) return;
    dst.save();
    dst.globalAlpha = alpha;
    dst.imageSmoothingEnabled = true;
    dst.imageSmoothingQuality = "high";
    dst.drawImage(this.c, 0, 0, this.c.width / this.f, this.c.height / this.f);
    dst.restore();
  }
}

const mips = new Map<number, HTMLCanvasElement>();

/** The noise tile, filtered down to `size` px (64, 32, 16) once. */
function noiseMip(size: number): HTMLCanvasElement {
  if (size >= 128) return noiseTile();
  const hit = mips.get(size);
  if (hit) return hit;
  const src = noiseMip(size * 2);
  const [c, g] = canvas(size, size);
  if (g) {
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(src, 0, 0, size, size);
  }
  mips.set(size, c);
  return c;
}

/**
 * A shape drawn ONCE into an offscreen canvas, then only composited
 * (drawImage with a transform and an alpha) every frame. Once the browser
 * has converted it, the source is an ImageBitmap, which stays on the GPU
 * instead of being re-uploaded on every draw.
 */
export class Plate {
  src: CanvasImageSource;
  readonly w: number;
  readonly h: number;
  private bmp: ImageBitmap | null = null;
  private dead = false;
  constructor(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
    this.w = Math.max(1, Math.ceil(w));
    this.h = Math.max(1, Math.ceil(h));
    const [c, g] = canvas(this.w, this.h);
    if (g) draw(g, this.w, this.h);
    this.src = c;
    if (typeof createImageBitmap === "function") {
      createImageBitmap(c)
        .then((b) => {
          if (this.dead) b.close();
          else {
            this.bmp = b;
            this.src = b;
          }
        })
        .catch((error: unknown) => {
          void error; // keep drawing from the canvas
        });
    }
  }
  /** Draw centred on (x, y), scaled. */
  draw(g: CanvasRenderingContext2D, x: number, y: number, sx = 1, sy = sx) {
    g.drawImage(this.src, x - (this.w * sx) / 2, y - (this.h * sy) / 2, this.w * sx, this.h * sy);
  }
  dispose() {
    this.dead = true;
    this.bmp?.close();
    this.bmp = null;
  }
}

/**
 * Rebuilds a set of plates only when the scene's size or layout changes.
 * `usesHot`: also rebuild when the backdrop's bright spot arrives (only for
 * lights whose plates are placed by it), so others never rebuild mid-scroll.
 */
export function plateCache<T extends { dispose(): void }>(build: (s: SceneLike) => T, usesHot = false): (s: SceneLike) => T {
  let key = "";
  let cur: T | null = null;
  return (s) => {
    const hot = usesHot && s.hot ? `${Math.round(s.hot.x)},${Math.round(s.hot.y)}` : "-";
    const k = `${s.w}x${s.h}:${s.mobile ? 1 : 0}:${hot}`;
    if (!cur || k !== key) {
      cur?.dispose();
      cur = build(s);
      key = k;
    }
    return cur;
  };
}

/** The parts of a Scene the plate cache keys on (avoids a circular import). */
export interface SceneLike {
  w: number;
  h: number;
  mobile: boolean;
  hot: { x: number; y: number } | null;
}

let glintPlate: Plate | null = null;

/** A 32px soft white dot, for dust motes caught in a beam. */
export function glint(): CanvasImageSource {
  if (!glintPlate) {
    glintPlate = new Plate(32, 32, (g) => {
      const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.25, "rgba(255,255,255,0.55)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 32, 32);
    });
  }
  return glintPlate.src;
}

/** A soft radial sprite (stops as in `radial`), for glows composited per frame. */
export function glowPlate(size: number, stops: [number, Rgb3, number][]): Plate {
  return new Plate(size, size, (g, w) => radial(g, w / 2, w / 2, w / 2, stops));
}

/** Fill a radial glow: `stops` are [offset, color, alpha]. */
export function radial(g: CanvasRenderingContext2D, x: number, y: number, r: number, stops: [number, Rgb3, number][]) {
  if (r <= 0) return;
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, c, a] of stops) grad.addColorStop(o, rgba(c, a));
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** An elliptical glow (radial gradient squashed vertically, optionally rotated). */
export function ellipse(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  stops: [number, Rgb3, number][],
  rot = 0,
) {
  if (rx <= 0 || ry <= 0) return;
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  g.scale(1, ry / rx);
  radial(g, 0, 0, rx, stops);
  g.restore();
}

/** A drifting mote: position in [0,1] scene units, depth, phase. */
export interface Mote {
  x: number;
  y: number;
  z: number;
  ph: number;
}

export function motes(n: number): Mote[] {
  return Array.from({ length: n }, () => ({ x: random(), y: random(), z: random(), ph: random() * 100 }));
}

/** Brownian-ish drift with wrap-around. Units are scene fractions per second. */
export function driftMote(m: Mote, dt: number, t: number, vx: number, vy: number) {
  const s = 0.4 + 0.6 * m.z;
  m.x += (vx + (vnoise(t * 0.3 + m.ph, 1) - 0.5) * 0.02) * dt * s;
  m.y += (vy + (vnoise(t * 0.3 + m.ph, 2) - 0.5) * 0.02) * dt * s;
  if (m.x < -0.05) m.x += 1.1;
  else if (m.x > 1.05) m.x -= 1.1;
  if (m.y < -0.05) m.y += 1.1;
  else if (m.y > 1.05) m.y -= 1.1;
}
