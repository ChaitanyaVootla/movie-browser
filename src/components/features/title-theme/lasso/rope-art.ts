/** Paints the golden cord: its braid and wear once, then lit for every direction it can run in. */
import { PAINTED_ONCE, clamp, createRng, lerp, smoothstep } from "../kit";

type Rgb = readonly [number, number, number];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** Value noise; `wrap` makes it repeat along x. */
function noise(x: number, y: number, wrap = 1e6): number {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [smoothstep(0, 1, x - ix), smoothstep(0, 1, y - iy)];
  const at = (i: number, j: number) => hash(((i % wrap) + wrap) % wrap, j);
  return lerp(lerp(at(ix, iy), at(ix + 1, iy), fx), lerp(at(ix, iy + 1), at(ix + 1, iy + 1), fx), fy);
}

/** The flare on the right of the still, and the cold sky all round. */
const KEY: Rgb = [0.66, -0.5, 0.56];
const KEY_COLOR: Rgb = [1.28, 1.08, 0.78];
const SKY: Rgb = [0.13, 0.16, 0.17];
const GOLD: Rgb = [0.6, 0.29, 0.03];
const PALE: Rgb = [0.92, 0.6, 0.15];
const WORN: Rgb = [0.24, 0.115, 0.022];
const DARK: Rgb = [0.055, 0.022, 0.006];
/** Its own light, strongest between the strands. */
const INNER: Rgb = [0.42, 0.17, 0.018];

export const TURNS = 32;
/** Crossings of the braid per tile (even: the pattern closes on itself), their length in radii, and how many show across. */
const CROSSINGS = 16;
const PITCH = 1.9;
const ACROSS = 2.1;
/** Half height of the sheet's rows in cord radii (room for loose fibres). */
const ROOM = 1.75;
export interface RopeArt {
  /** Cord radius, px. */
  r: number;
  dpr: number;
  /** One row per direction, then one row of light for the flare. */
  sheet: HTMLCanvasElement;
  tile: number;
  row: number;
  end: HTMLCanvasElement;
  halo: HTMLCanvasElement;
}
/** Height of the braid at `s` (0..1 along the tile), `v` (-1..1 across), and where that is on its strand. */
function braid(s: number, v: number): { h: number; k: number; along: number; side: number } {
  const around = (Math.asin(clamp(v, -1, 1)) / Math.PI) * ACROSS;
  const [a, b] = [s * CROSSINGS + around, s * CROSSINGS - around];
  const [ia, ib] = [Math.floor(a), Math.floor(b)];
  // Over, under, over: the strand on top changes with every crossing.
  const over = ((ia + ib) & 1) === 0;
  const [k, along] = over ? [a - ia, b - ib] : [b - ib, a - ia];
  const h = Math.sqrt(Math.max(0, 1 - (2 * k - 1) ** 2)) * (1 - 0.55 * (2 * along - 1) ** 2);
  return { h, k: k + (over ? ia : ib) * 7, along, side: over ? 1 : -1 };
}

export function createRopeArt(r: number, dpr: number): RopeArt {
  const w = Math.round(r * PITCH * CROSSINGS * dpr);
  const row = Math.ceil(r * ROOM * 2 * dpr);
  const sheet = document.createElement("canvas");
  sheet.width = w;
  sheet.height = row * (TURNS + 1);
  const ctx = sheet.getContext("2d", PAINTED_ONCE);
  const art: RopeArt = { r, dpr, sheet, tile: w / dpr, row, end: sheet, halo: paintHalo(r * 13, dpr) };
  if (!ctx) return art;
  const map = relief(w, row, r * dpr);
  const img = ctx.createImageData(w, sheet.height);
  for (let t = 0; t <= TURNS; t++) {
    const a = (t / TURNS) * Math.PI * 2;
    // The light as the cord sees it: along, across, towards us.
    const [lx, ly] = [KEY[0] * Math.cos(a) + KEY[1] * Math.sin(a), -KEY[0] * Math.sin(a) + KEY[1] * Math.cos(a)];
    const [ux, uy] = [-Math.sin(a), -Math.cos(a)];
    for (let i = 0; i < w * row; i++) {
      const m = map[i];
      if (!m) continue;
      const o = (t * w * row + i) * 4;
      const [nx, ny, nz] = m.n;
      if (t === TURNS) {
        const glow = 0.45 + 0.55 * m.h;
        img.data.set([255, 178 + 62 * glow * nz, 74 + 130 * glow * nz * nz, 255 * m.cover * glow], o);
        continue;
      }
      const nl = Math.max(0, nx * lx + ny * ly + nz * KEY[2]);
      const [hx, hy, hz] = [lx, ly, KEY[2] + 1];
      const nh = Math.max(0, nx * hx + ny * hy + nz * hz) / Math.hypot(hx, hy, hz);
      const sky = 0.55 + 0.45 * (nx * ux + ny * uy);
      const shine = (nh ** 12 * 0.6 + nh ** 60 * 1.1) * m.gloss;
      for (let c = 0; c < 3; c++) {
        // Metal thread: its highlight has the metal's colour.
        const v = (m.color[c] * (KEY_COLOR[c] * nl * 0.8 + SKY[c] * sky * 1.2) + shine * KEY_COLOR[c] * (0.14 + 0.86 * PALE[c])) * m.shade + INNER[c] * m.inner;
        img.data[o + c] = 255 * clamp(v / (1 + v * 0.22), 0, 1) ** (1 / 2.2);
      }
      img.data[o + 3] = 255 * m.cover;
    }
  }
  ctx.putImageData(img, 0, 0);
  for (let t = 0; t < TURNS; t++) fuzz(ctx, t, art);
  art.end = paintEnd(art);
  return art;
}

interface Texel {
  n: Rgb;
  color: Rgb;
  cover: number;
  shade: number;
  gloss: number;
  inner: number;
  h: number;
}
function relief(w: number, row: number, r: number): (Texel | null)[] {
  const out: (Texel | null)[] = new Array(w * row).fill(null);
  const e = 0.5 / r;
  for (let y = 0; y < row; y++)
    for (let x = 0; x < w; x++) {
      const s = (x + 0.5) / w;
      const v0 = (y + 0.5 - row / 2) / r;
      // The outline bulges with each strand.
      const width = 0.86 + 0.14 * braid(s, Math.sign(v0) * 0.97).h;
      const cover = clamp((width - Math.abs(v0)) * r + 0.5, 0, 1);
      if (cover <= 0) continue;
      const v = clamp(v0 / width, -0.995, 0.995);
      const { h, k, along, side } = braid(s, v);
      const ds = e / (PITCH * CROSSINGS);
      const slopeS = (braid(s + ds, v).h - braid(s - ds, v).h) / (2 * e);
      const slopeV = (braid(s, v + e).h - braid(s, v - e).h) / (2 * e);
      const z = Math.sqrt(1 - v * v);
      // Fine threads run along each strand.
      const thread = noise(k * 5.5, along * 1.3 + side * 3);
      const n: [number, number, number] = [-slopeS * 0.34 + side * (thread - 0.5) * 0.4, v - slopeV * 0.26 + (thread - 0.5) * 0.5, z + 0.14];
      const l = Math.hypot(...n);
      const wear = 0.6 * noise(s * 6, 3, 6) + 0.4 * noise(s * 17, v * 1.4 + 9, 17);
      let color = mix(GOLD, PALE, smoothstep(0.55, 0.9, thread) * 0.6 * h);
      color = mix(color, WORN, smoothstep(0.5, 0.74, wear) * 0.75);
      color = mix(color, DARK, smoothstep(0.66, 0.14, h) * 0.9);
      const dull = smoothstep(0.45, 0.72, wear);
      out[y * w + x] = {
        n: [n[0] / l, n[1] / l, n[2] / l],
        color,
        cover,
        shade: (0.42 + 0.58 * z) * (0.3 + 0.7 * h ** 0.7),
        gloss: (0.35 + 0.65 * thread) * (1 - 0.7 * dull) * h * 0.95,
        inner: (0.16 + 0.5 * smoothstep(0.75, 0.25, h) * z) * (1 - 0.35 * dull),
        h,
      };
    }
  return out;
}

/** Loose threads standing off the cord. */
function fuzz(ctx: CanvasRenderingContext2D, turn: number, art: RopeArt): void {
  const rng = createRng(297);
  const { r, dpr, tile, row } = art;
  const a = (turn / TURNS) * Math.PI * 2;
  const lightSide = -KEY[0] * Math.sin(a) + KEY[1] * Math.cos(a);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, turn * row, art.sheet.width, row);
  ctx.clip();
  ctx.setTransform(dpr, 0, 0, dpr, 0, (turn + 0.5) * row);
  ctx.lineCap = "round";
  for (let i = 0; i < 46; i++) {
    const side = rng() > 0.5 ? 1 : -1;
    const x = rng() * tile;
    const len = r * (0.35 + rng() ** 2 * 1.6);
    const lean = (rng() - 0.35) * 1.4;
    const out = r * (0.8 + (0.1 + rng() * 0.75) * Math.min(1, len / r));
    const lit = clamp(0.5 + side * lightSide * 0.6, 0.15, 1);
    ctx.strokeStyle = `rgba(${Math.round(lerp(120, 255, lit))},${Math.round(lerp(74, 214, lit))},${Math.round(lerp(22, 118, lit))},${(0.25 + rng() * 0.45).toFixed(2)})`;
    ctx.lineWidth = 0.32 + rng() * 0.28;
    for (const wrap of [-tile, 0, tile]) {
      ctx.beginPath();
      ctx.moveTo(x + wrap, side * r * 0.62);
      ctx.quadraticCurveTo(x + wrap + lean * len * 0.4, side * out, x + wrap + lean * len, side * (out - r * 0.1 * rng()));
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The short end: bound with darker wire, then frayed by use. +x = down the cord. */
const END = { length: 5.6, half: 2.6 };
function paintEnd(art: RopeArt): HTMLCanvasElement {
  const { r, dpr } = art;
  const c = document.createElement("canvas");
  c.width = Math.ceil(r * END.length * dpr);
  c.height = Math.ceil(r * END.half * 2 * dpr);
  const ctx = c.getContext("2d", PAINTED_ONCE);
  if (!ctx) return c;
  const rng = createRng(12);
  ctx.setTransform(dpr, 0, 0, dpr, 0, c.height / 2);
  ctx.lineCap = "round";
  for (let i = 0; i < 110; i++) {
    const v = rng() * 2 - 1;
    const len = r * (1.6 + rng() * 2.3);
    const spread = v * r * (1 + rng() * 0.95);
    const front = i / 110;
    // Hanging down, the light comes at its -v side.
    const lit = clamp(0.36 - v * 0.42 + (front - 0.5) * 0.5 + (rng() - 0.5) * 0.4, 0, 1);
    ctx.strokeStyle = `rgba(${Math.round(lerp(84, 250, lit))},${Math.round(lerp(44, 196, lit))},${Math.round(lerp(10, 92, lit))},${(0.55 + 0.4 * front).toFixed(2)})`;
    ctx.lineWidth = 0.4 + rng() * 0.45;
    ctx.beginPath();
    ctx.moveTo(r * 1.4, v * r * 0.75);
    ctx.quadraticCurveTo(r * 1.4 + len * 0.5, v * r * 0.9, r * 1.4 + len, spread + (rng() - 0.5) * r * 0.5);
    ctx.stroke();
  }
  // The binding: eight tight turns of wire, one slipped.
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, "rgb(196,136,58)");
  g.addColorStop(0.28, "rgb(132,80,26)");
  g.addColorStop(1, "rgb(28,14,6)");
  ctx.strokeStyle = g;
  ctx.lineWidth = r * 0.16;
  for (let i = 0; i < 8; i++) {
    const x = r * (0.12 + i * 0.185) + (i === 5 ? r * 0.05 : 0);
    ctx.beginPath();
    ctx.moveTo(x, -r * 0.9);
    ctx.quadraticCurveTo(x + r * 0.1, 0, x - r * 0.02, r * 0.9);
    ctx.stroke();
  }
  return c;
}
function paintHalo(size: number, dpr: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = Math.ceil(size * dpr);
  const g = c.getContext("2d", PAINTED_ONCE);
  if (!g) return c;
  const h = c.width / 2;
  const f = g.createRadialGradient(h, h, 0, h, h, h);
  f.addColorStop(0, "rgba(255,226,160,0.8)");
  f.addColorStop(0.1, "rgba(255,200,108,0.42)");
  f.addColorStop(0.28, "rgba(255,172,66,0.15)");
  f.addColorStop(0.55, "rgba(255,150,46,0.04)");
  f.addColorStop(1, "rgba(255,140,40,0)");
  g.fillStyle = f;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}
