/**
 * Painting the golden idol and its stone pedestal. Our own drawing: a squat
 * hammered-gold figure in an old American style (a big head under a flat cap,
 * ear spools, heavy brow, a bared-teeth mouth, hands on its knees), dented and
 * dark in its hollows; a round stone drum, cracked and mossy, with a loose
 * plate set in its top.
 *
 * Idol space: x -0.5..0.5, y 0 (top of the cap) .. 1 (what it sits on), scaled by its height H px.
 * Pedestal space: x in drum half-widths (-1..1), y from the top face's centre down, scaled by its half-width W px.
 */

import { createRng } from "../kit/rng";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** The idol's width over its height (the canvas it needs). */
export const IDOL_ASPECT = 0.86;
/** The pedestal: the top face's height over its width, the plate's share of the top, the drum's height in half-widths. */
export const TOP_RY = 0.3;
export const PLATE = 0.62;
export const DRUM_H = 1.5;

// Old cast gold: ochre going to bronze, nothing bright.
const GOLD = { light: "#e9cf8a", high: "#cfa448", mid: "#a57a24", low: "#6a4710", dark: "#3d2406", pit: "#1c0f02" };

function goldFill(ctx: Ctx, x: number, y: number, r: number): CanvasGradient {
  // Lit from the upper left; the far side falls off to a deep bronze.
  const g = ctx.createRadialGradient(x - r * 0.45, y - r * 0.5, r * 0.05, x, y, r * 1.25);
  g.addColorStop(0, GOLD.light);
  g.addColorStop(0.25, GOLD.high);
  g.addColorStop(0.62, GOLD.mid);
  g.addColorStop(1, GOLD.low);
  return g;
}

/** A filled mass with a dark seam round it and a thin light on its upper-left edge. */
function mass(ctx: Ctx, H: number, path: () => void, cx: number, cy: number, r: number): void {
  path();
  ctx.fillStyle = goldFill(ctx, cx * H, cy * H, r * H);
  ctx.fill();
  path();
  // The seam between two masses: a soft dark fold, not a drawn line.
  ctx.save();
  ctx.shadowColor = "rgba(30, 16, 2, 0.9)";
  ctx.shadowBlur = H * 0.03;
  ctx.strokeStyle = "rgba(46, 26, 4, 0.5)";
  ctx.lineWidth = Math.max(0.6, H * 0.008);
  ctx.stroke();
  ctx.restore();
}

/**
 * Grit: every painted pixel of the canvas gets coarse and fine noise in its brightness, and
 * its edge is nibbled, so nothing reads as a clean vector shape. `amount` 0..1.
 */
export function weather(ctx: Ctx, seed: number, amount: number): void {
  const { width, height } = ctx.canvas;
  if (width < 2 || height < 2) return;
  let image: ImageData;
  try {
    image = ctx.getImageData(0, 0, width, height);
  } catch (error: unknown) {
    void error;
    return;
  }
  const rand = createRng(seed + 4049);
  const d = image.data;
  // Coarse blotches on a grid a few pixels wide, smoothed between its points.
  const cell = Math.max(3, Math.round(Math.min(width, height) / 26));
  const gw = Math.ceil(width / cell) + 2;
  const gh = Math.ceil(height / cell) + 2;
  const grid = new Float32Array(gw * gh);
  for (let i = 0; i < grid.length; i++) grid[i] = rand() * 2 - 1;
  for (let y = 0; y < height; y++) {
    const gy = y / cell;
    const y0 = Math.floor(gy);
    const fy = gy - y0;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a = d[i + 3];
      if (a === 0) continue;
      const gx = x / cell;
      const x0 = Math.floor(gx);
      const fx = gx - x0;
      const top = grid[y0 * gw + x0] * (1 - fx) + grid[y0 * gw + x0 + 1] * fx;
      const bottom = grid[(y0 + 1) * gw + x0] * (1 - fx) + grid[(y0 + 1) * gw + x0 + 1] * fx;
      const coarse = top * (1 - fy) + bottom * fy;
      const fine = rand() * 2 - 1;
      const k = 1 + (coarse * 0.2 + fine * 0.13) * amount;
      d[i] = Math.min(255, d[i] * k);
      d[i + 1] = Math.min(255, d[i + 1] * k);
      d[i + 2] = Math.min(255, d[i + 2] * k * (1 - 0.04 * amount));
      // The edge: part-covered pixels come and go.
      if (a < 250) d[i + 3] = a * (0.55 + rand() * 0.45);
    }
  }
  ctx.putImageData(image, 0, 0);
}

/** The idol, sitting with its base at y = H. Context origin: the idol's top centre. */
export function paintIdol(ctx: Ctx, H: number, seed: number): void {
  const rand = createRng(seed);
  const p = (x: number, y: number): [number, number] => [x * H, y * H];
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  for (const s of [-1, 1]) {
    // Feet, then the folded legs with the knees out.
    mass(ctx, H, () => { ctx.beginPath(); ctx.ellipse(s * 0.13 * H, 0.962 * H, 0.105 * H, 0.036 * H, 0, 0, TAU); }, s * 0.13, 0.95, 0.1);
    mass(ctx, H, () => { ctx.beginPath(); ctx.ellipse(s * 0.25 * H, 0.87 * H, 0.155 * H, 0.095 * H, s * 0.25, 0, TAU); }, s * 0.25, 0.86, 0.15);
  }
  // The body: narrow shoulders, a round belly.
  mass(
    ctx,
    H,
    () => {
      ctx.beginPath();
      ctx.moveTo(...p(-0.24, 0.56));
      ctx.bezierCurveTo(...p(-0.3, 0.66), ...p(-0.27, 0.88), ...p(-0.16, 0.94));
      ctx.lineTo(...p(0.16, 0.94));
      ctx.bezierCurveTo(...p(0.27, 0.88), ...p(0.3, 0.66), ...p(0.24, 0.56));
      ctx.closePath();
    },
    0,
    0.74,
    0.26
  );
  // The belly, and the navel.
  ctx.beginPath();
  ctx.ellipse(0, 0.77 * H, 0.15 * H, 0.12 * H, 0, 0, TAU);
  ctx.fillStyle = goldFill(ctx, 0, 0.76 * H, 0.15 * H);
  ctx.fill();
  ctx.fillStyle = GOLD.dark;
  ctx.beginPath();
  ctx.arc(0, 0.8 * H, 0.014 * H, 0, TAU);
  ctx.fill();
  for (const s of [-1, 1]) {
    // Arms: down from the shoulder, elbow out, the hand flat on the knee.
    const arm = () => {
      ctx.beginPath();
      ctx.moveTo(...p(s * 0.25, 0.6));
      ctx.bezierCurveTo(...p(s * 0.42, 0.64), ...p(s * 0.42, 0.78), ...p(s * 0.27, 0.835));
    };
    arm();
    ctx.strokeStyle = "rgba(60, 32, 4, 0.8)";
    ctx.lineWidth = 0.105 * H;
    ctx.stroke();
    arm();
    const ag = ctx.createLinearGradient(s * 0.2 * H, 0.58 * H, s * 0.42 * H, 0.85 * H);
    ag.addColorStop(0, s < 0 ? GOLD.light : GOLD.high);
    ag.addColorStop(0.5, GOLD.mid);
    ag.addColorStop(1, s < 0 ? GOLD.mid : GOLD.low);
    ctx.strokeStyle = ag;
    ctx.lineWidth = 0.082 * H;
    ctx.stroke();
    mass(ctx, H, () => { ctx.beginPath(); ctx.ellipse(s * 0.245 * H, 0.845 * H, 0.062 * H, 0.04 * H, s * 0.3, 0, TAU); }, s * 0.245, 0.84, 0.06);
    // Fingers.
    ctx.strokeStyle = "rgba(60, 32, 4, 0.7)";
    ctx.lineWidth = Math.max(0.5, H * 0.008);
    for (const k of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.moveTo(...p(s * (0.245 + k * 0.022), 0.835));
      ctx.lineTo(...p(s * (0.24 + k * 0.026), 0.875));
      ctx.stroke();
    }
  }
  // A collar of beads under the chin.
  for (let i = -3; i <= 3; i++) {
    const bx = i * 0.058;
    const by = 0.585 + (1 - (i * i) / 9) * 0.03;
    mass(ctx, H, () => { ctx.beginPath(); ctx.arc(bx * H, by * H, 0.03 * H, 0, TAU); }, bx, by, 0.03);
  }

  for (const s of [-1, 1]) {
    // Ears and their spools.
    mass(ctx, H, () => { ctx.beginPath(); ctx.ellipse(s * 0.345 * H, 0.3 * H, 0.06 * H, 0.105 * H, s * 0.12, 0, TAU); }, s * 0.345, 0.3, 0.08);
    mass(ctx, H, () => { ctx.beginPath(); ctx.arc(s * 0.36 * H, 0.42 * H, 0.05 * H, 0, TAU); }, s * 0.36, 0.42, 0.05);
    ctx.fillStyle = GOLD.dark;
    ctx.beginPath();
    ctx.arc(s * 0.36 * H, 0.42 * H, 0.018 * H, 0, TAU);
    ctx.fill();
  }
  // The head: broad at the cheeks, a heavy jaw.
  const head = () => {
    ctx.beginPath();
    ctx.moveTo(...p(-0.25, 0.1));
    ctx.bezierCurveTo(...p(-0.33, 0.18), ...p(-0.35, 0.4), ...p(-0.25, 0.51));
    ctx.quadraticCurveTo(...p(-0.14, 0.585), ...p(0, 0.585));
    ctx.quadraticCurveTo(...p(0.14, 0.585), ...p(0.25, 0.51));
    ctx.bezierCurveTo(...p(0.35, 0.4), ...p(0.33, 0.18), ...p(0.25, 0.1));
    ctx.closePath();
  };
  mass(ctx, H, head, -0.02, 0.33, 0.33);
  ctx.save();
  head();
  ctx.clip();
  // Cheeks: two soft swellings, and the shadow under the brow.
  for (const s of [-1, 1]) {
    const c = ctx.createRadialGradient(s * 0.19 * H - 0.03 * H, 0.38 * H, 0, s * 0.19 * H, 0.4 * H, 0.1 * H);
    c.addColorStop(0, "rgba(240, 220, 160, 0.3)");
    c.addColorStop(1, "rgba(255, 236, 170, 0)");
    ctx.fillStyle = c;
    ctx.fillRect(-0.5 * H, 0.25 * H, H, 0.3 * H);
  }
  const under = ctx.createLinearGradient(0, 0.22 * H, 0, 0.33 * H);
  under.addColorStop(0, "rgba(50, 26, 3, 0.55)");
  under.addColorStop(1, "rgba(50, 26, 3, 0)");
  ctx.fillStyle = under;
  ctx.fillRect(-0.3 * H, 0.22 * H, 0.6 * H, 0.11 * H);
  ctx.restore();
  // The cap: a flat band with a notched edge.
  mass(
    ctx,
    H,
    () => {
      ctx.beginPath();
      ctx.moveTo(...p(-0.29, 0.135));
      ctx.lineTo(...p(-0.27, 0.02));
      ctx.quadraticCurveTo(...p(0, -0.012), ...p(0.27, 0.02));
      ctx.lineTo(...p(0.29, 0.135));
      ctx.quadraticCurveTo(...p(0, 0.1), ...p(-0.29, 0.135));
      ctx.closePath();
    },
    -0.05,
    0.06,
    0.3
  );
  ctx.strokeStyle = "rgba(60, 32, 4, 0.6)";
  ctx.lineWidth = Math.max(0.6, H * 0.01);
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(...p(i * 0.048, 0.035 - Math.abs(i) * 0.001));
    ctx.lineTo(...p(i * 0.05, 0.1 + (i * i) / 25 * 0.02));
    ctx.stroke();
  }
  // The brow: one heavy ridge, and the nose coming down from it.
  ctx.beginPath();
  ctx.moveTo(...p(-0.26, 0.215));
  ctx.quadraticCurveTo(...p(-0.13, 0.17), ...p(0, 0.215));
  ctx.quadraticCurveTo(...p(0.13, 0.17), ...p(0.26, 0.215));
  ctx.quadraticCurveTo(...p(0.13, 0.215), ...p(0, 0.255));
  ctx.quadraticCurveTo(...p(-0.13, 0.215), ...p(-0.26, 0.215));
  ctx.closePath();
  ctx.fillStyle = goldFill(ctx, -0.03 * H, 0.2 * H, 0.26 * H);
  ctx.fill();
  ctx.strokeStyle = "rgba(60, 32, 4, 0.5)";
  ctx.lineWidth = Math.max(0.6, H * 0.008);
  ctx.stroke();
  mass(
    ctx,
    H,
    () => {
      ctx.beginPath();
      ctx.moveTo(...p(-0.028, 0.23));
      ctx.lineTo(...p(0.028, 0.23));
      ctx.quadraticCurveTo(...p(0.05, 0.34), ...p(0.085, 0.375));
      ctx.quadraticCurveTo(...p(0, 0.41), ...p(-0.085, 0.375));
      ctx.quadraticCurveTo(...p(-0.05, 0.34), ...p(-0.028, 0.23));
      ctx.closePath();
    },
    -0.02,
    0.31,
    0.1
  );
  for (const s of [-1, 1]) {
    // Eyes: almond hollows with a heavy lid and a bead in each.
    ctx.beginPath();
    ctx.moveTo(...p(s * 0.065, 0.29));
    ctx.quadraticCurveTo(...p(s * 0.15, 0.245), ...p(s * 0.235, 0.285));
    ctx.quadraticCurveTo(...p(s * 0.15, 0.335), ...p(s * 0.065, 0.29));
    ctx.closePath();
    ctx.fillStyle = GOLD.pit;
    ctx.fill();
    ctx.strokeStyle = GOLD.high;
    ctx.lineWidth = Math.max(0.6, H * 0.01);
    ctx.beginPath();
    ctx.moveTo(...p(s * 0.065, 0.29));
    ctx.quadraticCurveTo(...p(s * 0.15, 0.24), ...p(s * 0.235, 0.283));
    ctx.stroke();
    mass(ctx, H, () => { ctx.beginPath(); ctx.arc(s * 0.15 * H, 0.29 * H, 0.02 * H, 0, TAU); }, s * 0.15, 0.29, 0.022);
    // Nostrils.
    ctx.fillStyle = GOLD.pit;
    ctx.beginPath();
    ctx.ellipse(s * 0.038 * H, 0.375 * H, 0.016 * H, 0.011 * H, 0, 0, TAU);
    ctx.fill();
  }
  // The mouth: open, square, teeth bared.
  ctx.beginPath();
  ctx.roundRect(-0.155 * H, 0.43 * H, 0.31 * H, 0.095 * H, 0.03 * H);
  ctx.fillStyle = GOLD.pit;
  ctx.fill();
  ctx.strokeStyle = GOLD.high;
  ctx.lineWidth = Math.max(0.7, H * 0.012);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const tx = (-0.132 + i * 0.045) * H;
    ctx.fillStyle = i % 2 ? GOLD.mid : GOLD.high;
    ctx.fillRect(tx, 0.44 * H, 0.036 * H, 0.03 * H);
    ctx.fillStyle = i % 2 ? GOLD.low : GOLD.mid;
    ctx.fillRect(tx, 0.488 * H, 0.036 * H, 0.028 * H);
  }

  // Everything below works on the gold only.
  ctx.globalCompositeOperation = "source-atop";
  // Hammer marks: small flats, light and dark.
  for (let i = 0; i < Math.round(H * 2.2); i++) {
    const x = (rand() - 0.5) * 0.84 * H;
    const y = rand() * H;
    const r = H * (0.008 + rand() * 0.016);
    ctx.fillStyle = rand() < 0.5 ? `rgba(255, 240, 185, ${0.05 + rand() * 0.14})` : `rgba(70, 38, 4, ${0.05 + rand() * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.5 + rand() * 0.5), rand() * 3, 0, TAU);
    ctx.fill();
  }
  // Grime: it has sat in a wet cave for centuries. Dark in the folds and low down.
  const low = ctx.createLinearGradient(0, 0.5 * H, 0, H);
  low.addColorStop(0, "rgba(40, 22, 4, 0)");
  low.addColorStop(1, "rgba(40, 22, 4, 0.5)");
  ctx.fillStyle = low;
  ctx.fillRect(-0.5 * H, 0, H, H);
  const side = ctx.createLinearGradient(-0.4 * H, 0, 0.45 * H, 0);
  side.addColorStop(0, "rgba(255, 236, 170, 0.1)");
  side.addColorStop(0.45, "rgba(30, 16, 2, 0)");
  side.addColorStop(0.75, "rgba(30, 16, 2, 0.38)");
  side.addColorStop(1, "rgba(30, 16, 2, 0.72)");
  ctx.fillStyle = side;
  ctx.fillRect(-0.5 * H, 0, H, H);
  for (let i = 0; i < 26; i++) {
    const x = (rand() - 0.5) * 0.8 * H;
    const y = rand() * H;
    const r = H * (0.02 + rand() * 0.06);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(46, 34, 14, ${0.1 + rand() * 0.2})`);
    g.addColorStop(1, "rgba(46, 34, 14, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // Dents and a few scratches catching the light.
  for (let i = 0; i < 9; i++) {
    const x = (rand() - 0.5) * 0.6 * H;
    const y = (0.08 + rand() * 0.84) * H;
    const len = H * (0.03 + rand() * 0.07);
    const a = rand() * 3;
    ctx.strokeStyle = `rgba(255, 244, 200, ${0.25 + rand() * 0.3})`;
    ctx.lineWidth = Math.max(0.5, H * 0.006);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  // Casting pits: small dark holes with a lighter lip under them.
  for (let i = 0; i < Math.round(H * 1.5); i++) {
    const x = (rand() - 0.5) * 0.86 * H;
    const y = rand() * H;
    const r = Math.max(0.45, H * (0.003 + rand() * rand() * rand() * 0.012));
    ctx.fillStyle = `rgba(28, 15, 2, ${0.25 + rand() * 0.4})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = `rgba(236, 214, 150, ${0.12 + rand() * 0.16})`;
    ctx.beginPath();
    ctx.arc(x + r * 0.5, y + r * 0.7, r * 0.6, 0, TAU);
    ctx.fill();
  }
  // Grime packed into every fold: under the cap, round the eyes and mouth, the neck, between arm and body, the lap.
  for (const [gx, gy, rx, ry, a] of [
    [0, 0.125, 0.3, 0.03, 0.75],
    [-0.15, 0.3, 0.11, 0.05, 0.6],
    [0.15, 0.3, 0.11, 0.05, 0.6],
    [0, 0.48, 0.19, 0.07, 0.6],
    [0, 0.585, 0.28, 0.04, 0.8],
    [-0.27, 0.7, 0.05, 0.13, 0.7],
    [0.27, 0.7, 0.05, 0.13, 0.7],
    [0, 0.92, 0.2, 0.05, 0.8],
    [-0.3, 0.36, 0.04, 0.1, 0.6],
    [0.3, 0.36, 0.04, 0.1, 0.6],
    [0.06, 0.33, 0.035, 0.06, 0.5],
  ] as const) {
    ctx.save();
    ctx.translate(gx * H, gy * H);
    ctx.scale(rx * H, ry * H);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(22, 14, 4, ${a})`);
    g.addColorStop(0.55, `rgba(30, 22, 8, ${a * 0.45})`);
    g.addColorStop(1, "rgba(30, 22, 8, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  // Tarnish and earth: dull brown-green blooms, uneven, heavier on one side.
  for (let i = 0; i < 46; i++) {
    const x = (rand() - 0.35) * 0.8 * H;
    const y = rand() * H;
    const r = H * (0.025 + rand() * 0.08);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const green = rand() < 0.4;
    g.addColorStop(0, green ? `rgba(58, 70, 40, ${0.16 + rand() * 0.2})` : `rgba(52, 32, 10, ${0.18 + rand() * 0.26})`);
    g.addColorStop(1, "rgba(52, 32, 10, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // Runs of dirt where water has come down it.
  for (let i = 0; i < 7; i++) {
    const x = (rand() - 0.5) * 0.6 * H;
    const y = (0.1 + rand() * 0.5) * H;
    const len = H * (0.1 + rand() * 0.22);
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, "rgba(26, 16, 4, 0.34)");
    g.addColorStop(1, "rgba(26, 16, 4, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, Math.max(1, H * (0.008 + rand() * 0.014)), len);
  }
  // Where hands have rubbed it bright: the brow, a cheek, the belly, a knee, the cap's corner.
  for (const [hx, hy, hr] of [
    [-0.13, 0.19, 0.07],
    [-0.2, 0.39, 0.06],
    [-0.06, 0.72, 0.075],
    [-0.3, 0.85, 0.055],
    [-0.2, 0.05, 0.06],
    [-0.015, 0.3, 0.03],
    [-0.33, 0.68, 0.035],
  ] as const) {
    const g = ctx.createRadialGradient(hx * H, hy * H, 0, hx * H, hy * H, hr * H);
    g.addColorStop(0, "rgba(246, 230, 180, 0.36)");
    g.addColorStop(0.4, "rgba(240, 220, 160, 0.14)");
    g.addColorStop(1, "rgba(255, 240, 180, 0)");
    ctx.fillStyle = g;
    ctx.fillRect((hx - hr) * H, (hy - hr) * H, 2 * hr * H, 2 * hr * H);
  }
  // A warm light on its far side, from deeper in the cave.
  const rim = ctx.createLinearGradient(0.2 * H, 0, 0.42 * H, 0);
  rim.addColorStop(0, "rgba(255, 170, 80, 0)");
  rim.addColorStop(1, "rgba(255, 170, 80, 0.22)");
  ctx.fillStyle = rim;
  ctx.fillRect(0.2 * H, 0, 0.3 * H, H);
  ctx.globalCompositeOperation = "source-over";
  weather(ctx, seed, 1);
}

/** The moving light on the gold: drawn over the idol's own pixels at (x, y) idol px, strength 0..1. */
export function drawGlint(ctx: Ctx, H: number, x: number, y: number, strength: number): void {
  if (strength <= 0.01) return;
  ctx.globalCompositeOperation = "source-atop";
  const g = ctx.createRadialGradient(x, y, 0, x, y, H * 0.3);
  g.addColorStop(0, `rgba(250, 232, 180, ${0.34 * strength})`);
  g.addColorStop(0.3, `rgba(244, 220, 150, ${0.16 * strength})`);
  g.addColorStop(1, "rgba(255, 238, 170, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - H * 0.3, y - H * 0.3, H * 0.6, H * 0.6);
  ctx.globalCompositeOperation = "source-over";
}

const STONE = { light: "#7f786a", mid: "#5d574c", dark: "#3d382f", pit: "#100e0b" };

function stoneNoise(ctx: Ctx, rand: () => number, x0: number, y0: number, w: number, h: number, n: number, size: number): void {
  for (let i = 0; i < n; i++) {
    const x = x0 + rand() * w;
    const y = y0 + rand() * h;
    ctx.fillStyle = rand() < 0.5 ? `rgba(215, 205, 180, ${0.03 + rand() * 0.09})` : `rgba(10, 8, 5, ${0.05 + rand() * 0.16})`;
    ctx.beginPath();
    ctx.ellipse(x, y, size * (0.4 + rand()), size * (0.3 + rand() * 0.6), rand() * 3, 0, TAU);
    ctx.fill();
  }
}

/**
 * Under the plate: the drum's top face (the far half of its rim) and the dark socket the plate sits in.
 * Context origin: the centre of the top face.
 */
export function paintPedestalBack(ctx: Ctx, W: number, seed: number): void {
  const rand = createRng(seed);
  const ry = W * TOP_RY;
  ctx.beginPath();
  ctx.ellipse(0, 0, W, ry, 0, 0, TAU);
  const g = ctx.createLinearGradient(-W, -ry, W, ry);
  g.addColorStop(0, STONE.light);
  g.addColorStop(1, STONE.mid);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  stoneNoise(ctx, rand, -W, -ry, 2 * W, 2 * ry, 120, W * 0.03);
  ctx.restore();
  // The socket.
  ctx.beginPath();
  ctx.ellipse(0, 0, W * (PLATE + 0.03), ry * (PLATE + 0.03), 0, 0, TAU);
  ctx.fillStyle = STONE.pit;
  ctx.fill();
  weather(ctx, seed + 1, 1);
}

/** The loose plate the idol sits on: its top face and a little of its side. Origin: the centre of its top face. */
export function paintPlate(ctx: Ctx, W: number, seed: number): void {
  const rand = createRng(seed + 5);
  const rx = W * PLATE;
  const ry = W * TOP_RY * PLATE;
  const thick = W * 0.34;
  // The side, going down into the socket.
  const sg = ctx.createLinearGradient(-rx, 0, rx, 0);
  sg.addColorStop(0, "#5d574b");
  sg.addColorStop(0.35, "#756e60");
  sg.addColorStop(1, "#2d2922");
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(0, thick, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(-rx, 0);
  ctx.ellipse(0, 0, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  const g = ctx.createLinearGradient(-rx, -ry, rx, ry);
  g.addColorStop(0, "#8c8473");
  g.addColorStop(1, "#655e52");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  stoneNoise(ctx, rand, -rx, -ry, 2 * rx, 2 * ry, 70, W * 0.025);
  // Where the idol has sat: a darker ring, and its shadow.
  const sh = ctx.createRadialGradient(W * 0.04, 0, 0, W * 0.04, 0, rx * 0.8);
  sh.addColorStop(0, "rgba(0,0,0,0.6)");
  sh.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.scale(1, TOP_RY);
  ctx.fillStyle = sh;
  ctx.fillRect(-rx, -rx / TOP_RY, 2 * rx, (2 * rx) / TOP_RY);
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = "rgba(225, 215, 190, 0.35)";
  ctx.lineWidth = Math.max(0.6, W * 0.012);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.6);
  ctx.stroke();
  dust(ctx, rand, rx, ry, 60);
  weather(ctx, seed + 2, 1);
}

/**
 * Over the plate: the near half of the rim and the drum's side, fading into the dark below.
 * Origin: the centre of the top face.
 */
export function paintPedestalFront(ctx: Ctx, W: number, seed: number): void {
  const rand = createRng(seed + 11);
  const ry = W * TOP_RY;
  const h = W * DRUM_H;
  const side = () => {
    ctx.beginPath();
    ctx.moveTo(-W, 0);
    ctx.ellipse(0, 0, W, ry, 0, Math.PI, 0, true);
    ctx.lineTo(W * 1.04, h);
    ctx.ellipse(0, h, W * 1.04, ry * 1.04, 0, 0, Math.PI);
    ctx.closePath();
  };
  side();
  const g = ctx.createLinearGradient(-W, 0, W, 0);
  g.addColorStop(0, "#5a5448");
  g.addColorStop(0.28, "#7d7667");
  g.addColorStop(0.6, "#5b5549");
  g.addColorStop(1, "#231f19");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  side();
  ctx.clip();
  stoneNoise(ctx, rand, -W, 0, 2 * W, h + ry, 420, W * 0.04);
  // Water stains down from the rim.
  for (let i = 0; i < 12; i++) {
    const x = (rand() - 0.5) * 1.9 * W;
    const len = h * (0.2 + rand() * 0.6);
    const g2 = ctx.createLinearGradient(0, ry * 0.5, 0, ry * 0.5 + len);
    g2.addColorStop(0, `rgba(12, 10, 7, ${0.25 + rand() * 0.3})`);
    g2.addColorStop(1, "rgba(12, 10, 7, 0)");
    ctx.fillStyle = g2;
    ctx.fillRect(x, ry * 0.3, W * (0.03 + rand() * 0.09), len);
  }
  // Courses: the drum is two blocks.
  ctx.strokeStyle = "rgba(8, 6, 4, 0.6)";
  ctx.lineWidth = Math.max(1, W * 0.022);
  ctx.beginPath();
  ctx.ellipse(0, h * 0.5, W * 1.02, ry * 1.02, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = "rgba(220, 210, 185, 0.16)";
  ctx.lineWidth = Math.max(0.6, W * 0.01);
  ctx.beginPath();
  ctx.ellipse(0, h * 0.5 + W * 0.025, W * 1.02, ry * 1.02, 0, 0, Math.PI);
  ctx.stroke();
  // Cracks.
  for (let i = 0; i < 9; i++) {
    let x = (rand() - 0.5) * 1.8 * W;
    let y = ry * 0.6 + rand() * h * 0.5;
    ctx.strokeStyle = "rgba(6, 5, 3, 0.7)";
    ctx.lineWidth = Math.max(0.6, W * 0.012);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      x += (rand() - 0.5) * W * 0.16;
      y += W * (0.06 + rand() * 0.12);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Moss and damp, heavier low down and on the shadow side.
  for (let i = 0; i < 60; i++) {
    const x = (rand() - 0.5) * 2 * W;
    const y = ry + rand() * rand() * h * 0.9 + h * 0.08;
    const r = W * (0.03 + rand() * 0.09);
    const m = ctx.createRadialGradient(x, y, 0, x, y, r);
    m.addColorStop(0, `rgba(${52 + Math.round(rand() * 30)}, ${74 + Math.round(rand() * 30)}, 34, ${0.25 + rand() * 0.35})`);
    m.addColorStop(1, "rgba(52, 74, 34, 0)");
    ctx.fillStyle = m;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // It stands in the dark: the lower block is lost in it.
  const fade = ctx.createLinearGradient(0, h * 0.25, 0, h + ry);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = fade;
  ctx.fillRect(-W * 1.1, 0, W * 2.2, h + ry * 1.2);
  ctx.globalCompositeOperation = "source-over";
  ctx.restore();
  // The near rim of the top face: a ring round the socket, chipped.
  ctx.beginPath();
  ctx.ellipse(0, 0, W, ry, 0, 0, Math.PI);
  ctx.ellipse(0, 0, W * (PLATE + 0.03), ry * (PLATE + 0.03), 0, Math.PI, 0, true);
  ctx.closePath();
  const tg = ctx.createLinearGradient(-W, 0, W, ry);
  tg.addColorStop(0, "#827b6c");
  tg.addColorStop(1, "#59534a");
  ctx.fillStyle = tg;
  ctx.fill();
  ctx.save();
  ctx.clip();
  stoneNoise(ctx, rand, -W, 0, 2 * W, ry, 70, W * 0.03);
  ctx.restore();
  // The rim's worn edge catching the light.
  ctx.strokeStyle = "rgba(230, 220, 195, 0.4)";
  ctx.lineWidth = Math.max(0.8, W * 0.016);
  ctx.beginPath();
  ctx.ellipse(0, 0, W, ry, 0, Math.PI * 0.55, Math.PI * 0.98);
  ctx.stroke();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
  ctx.lineWidth = Math.max(0.8, W * 0.014);
  ctx.beginPath();
  ctx.ellipse(0, 0, W * (PLATE + 0.03), ry * (PLATE + 0.03), 0, 0, Math.PI);
  ctx.stroke();
  // Dust lying on the rim, and run down the side from it.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, W, ry, 0, 0, Math.PI);
  ctx.ellipse(0, 0, W * (PLATE + 0.03), ry * (PLATE + 0.03), 0, Math.PI, 0, true);
  ctx.clip();
  dust(ctx, rand, W, ry, 150);
  ctx.restore();
  for (let i = 0; i < 16; i++) {
    const a = Math.PI * (0.08 + rand() * 0.84);
    const x = Math.cos(a) * W;
    const y = Math.sin(a) * ry;
    const len = W * (0.1 + rand() * 0.45);
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, `rgba(200, 184, 150, ${0.2 + rand() * 0.2})`);
    g.addColorStop(1, "rgba(200, 184, 150, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - W * 0.012, y, W * (0.015 + rand() * 0.03), len);
  }
  // Chips: bites out of the rim's edge and the drum's sides, each with a dark broken face under it.
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * (0.02 + rand() * 0.96);
    const x = Math.cos(a) * W;
    const y = Math.sin(a) * ry;
    const r = W * (0.018 + rand() * rand() * 0.06);
    ctx.fillStyle = "rgba(34, 30, 24, 0.8)";
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.5, r * 1.15, r * 0.9, rand() * 3, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const t = (k / 6) * TAU;
      const rr = r * (0.6 + rand() * 0.6);
      ctx.lineTo(x + Math.cos(a) * r * 0.5 + Math.cos(t) * rr, y - r * 0.2 + Math.sin(t) * rr * 0.8);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const y = ry + rand() * W * DRUM_H * 0.7;
      const r = W * (0.02 + rand() * 0.05);
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      ctx.ellipse(sx * W * (1.01 + (y / (W * DRUM_H)) * 0.03), y, r, r * (1 + rand() * 1.4), 0, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    }
  }
  weather(ctx, seed + 3, 1);
}

/** Pale dust and grit lying on a level face of half-widths rx, ry. */
function dust(ctx: Ctx, rand: () => number, rx: number, ry: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = rand() * TAU;
    const r = Math.sqrt(rand());
    const x = Math.cos(a) * r * rx;
    const y = Math.sin(a) * r * ry;
    const big = rand() < 0.12;
    ctx.fillStyle = big ? `rgba(70, 64, 54, ${0.7 + rand() * 0.3})` : `rgba(206, 190, 156, ${0.18 + rand() * 0.34})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx * (big ? 0.018 + rand() * 0.02 : 0.008 + rand() * 0.03), ry * (big ? 0.05 : 0.03 + rand() * 0.07), 0, 0, TAU);
    ctx.fill();
  }
}
