/** The snow the hilt stands in, shaded once from a height field: by the cold night (one canvas) and by the red blade (another). */

function noise(x: number, y: number): number {
  const h = (i: number, j: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - i, y - j];
  const [u, v] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)];
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}
/** Height of the snow, in the same units as the ground (one unit = the hilt's height), heaped round the hilt at 0, 0. */
function height(x: number, z: number): number {
  const lumps = 0.2 * noise(x * 1.5 + 3, z * 1.1) + 0.06 * noise(x * 3.7 + 9, z * 2.3) + 0.014 * noise(x * 9 + 2, z * 6) + 0.004 * noise(x * 24, z * 17);
  const d = Math.hypot(x * 1.1, z);
  return lumps + 0.15 * Math.exp(-((d / 0.42) ** 2)) - 0.10 * Math.exp(-((d / 0.15) ** 2));
}

export interface SnowSpec {
  /** CSS px of the patch, the hilt's foot in it, and px of one unit. */
  width: number;
  height: number;
  footX: number;
  footY: number;
  unit: number;
}
/** The crest line above the foot at `x` units, in units: where the patch's upper edge is. */
export const crest = (x: number): number => 0.1 * Math.exp(-((x / 0.42) ** 2)) + 0.05 * Math.exp(-(((x - 1.1) / 0.6) ** 2)) + 0.035 * Math.exp(-(((x + 0.95) / 0.5) ** 2)) + 0.02 * noise(x * 4, 2) + 0.01 * noise(x * 11, 7) - 0.03;
/** How deep the drift is below its crest: heaped at the hilt, thinning to a dusting at the sides. */
const depth = (x: number): number => 0.1 + 0.42 * Math.exp(-((x / 1.05) ** 2));

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function paintSnow(cold: CanvasRenderingContext2D, red: CanvasRenderingContext2D, w: number, h: number, s: SnowSpec): void {
  const k = w / s.width;
  const a = cold.createImageData(w, h);
  const b = red.createImageData(w, h);
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const x = (px / k - s.footX) / s.unit;
      const down = (py / k - s.footY) / s.unit + crest(x);
      const edge = clamp01((down * s.unit * k) / 2.2 + 0.3);
      if (edge === 0) continue;
      const half = x < 0 ? s.footX / s.unit : (s.width - s.footX) / s.unit;
      const u = Math.abs(x) / half;
      // It thins out into the dark with a ragged edge, sideways and downward.
      const side = clamp01((1 - u - 0.3 * noise(x * 4, down * 7)) * 1.25);
      const deep = clamp01((1 - down / depth(x) - 0.12 * noise(x * 3 + 40, down * 5)) * 1.25);
      const fade = side * side * (3 - 2 * side) * deep * deep * (3 - 2 * deep);
      if (fade <= 0) continue;
      const z = (down - 0.1) * 3.1;
      const e = 0.018;
      const c = height(x, z);
      const [gx, gz] = [(height(x + e, z) - c) / e, (height(x, z + e) - c) / e];
      const len = Math.hypot(gx, 1, gz);
      const [nx, ny, nz] = [-gx / len, 1 / len, -gz / len];
      const grain = 0.92 + 0.16 * noise(px * 0.83 + 5, py * 0.83);
      const night = (0.2 + 0.62 * Math.max(0, nx * 0.9 + ny * 0.36 - nz * 0.15)) * grain;
      const i = (py * w + px) * 4;
      a.data[i] = 96 * night;
      a.data[i + 1] = 168 * night;
      a.data[i + 2] = 255 * night;
      a.data[i + 3] = 255 * edge * fade;
      // Red: from the length of the blade above, and close in from the vents.
      let glow = 0;
      for (const [lx, ly, p] of [[0, 1.5, 0.5], [0, 2.6, 0.42], [-0.6, 0.62, 0.2], [0.6, 0.62, 0.2]]) {
        const [dx, dy, dz] = [lx - x, ly - c, 0.12 - z];
        const d2 = dx * dx + dy * dy + dz * dz;
        glow += (p * Math.max(0, (nx * dx + ny * dy + nz * dz) / Math.sqrt(d2) - 0.25)) / (0.16 + d2);
      }
      const g = clamp01(glow * grain);
      // Added to the cold picture (see the css), as light is.
      b.data[i] = 255;
      b.data[i + 1] = 14 + 60 * g * g;
      b.data[i + 2] = 18 + 30 * g * g;
      b.data[i + 3] = 255 * edge * fade * g;
    }
  cold.putImageData(a, 0, 0);
  red.putImageData(b, 0, 0);
}

/** The blade's glow in the falling snow round it: one soft picture, dimmed and brightened as a whole. */
export function paintAura(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(w / h, 1);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, h / 2);
  g.addColorStop(0, "rgba(255,34,30,0.26)");
  g.addColorStop(0.3, "rgba(224,22,26,0.13)");
  g.addColorStop(0.65, "rgba(170,12,24,0.04)");
  g.addColorStop(1, "rgba(120,6,20,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-h / 2, -h / 2, h, h);
  ctx.restore();
}
