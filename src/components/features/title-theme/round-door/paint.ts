/** Small pictures made in code: seamless noise, and the coats, hoods and hats on their pegs. */
import { createRng, lerp } from "../kit";

/** Seamless: r soft clouds, g finer ones, b grain, a dust. */
export function noiseBytes(size: number, seed: number): Uint8ClampedArray {
  const rng = createRng(seed);
  const out = new Uint8ClampedArray(size * size * 4);
  const layer = (period: number) => {
    const grid = Float32Array.from({ length: period * period }, () => rng());
    return (x: number, y: number) => {
      const [u, v] = [(x / size) * period, (y / size) * period];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [f, g] = [u - i, v - j].map((t) => t * t * (3 - 2 * t));
      const at = (a: number, b: number) => grid[(b % period) * period + (a % period)];
      return lerp(lerp(at(i, j), at(i + 1, j), f), lerp(at(i, j + 1), at(i + 1, j + 1), f), g);
    };
  };
  const stack = (from: number, octaves: number) => {
    const parts = Array.from({ length: octaves }, (_, i) => layer(Math.min(size / 2, from << i)));
    const sum = 2 - 2 ** (1 - octaves);
    return (x: number, y: number) => parts.reduce((s, p, i) => s + p(x, y) * 0.5 ** i, 0) / sum;
  };
  const channels = [stack(4, 5), stack(11, 4), stack(40, 2), stack(128, 1)];
  const spread = [1.7, 1.6, 1.25, 1];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) channels.forEach((c, k) => (out[(y * size + x) * 4 + k] = ((c(x, y) - 0.5) * spread[k] + 0.5) * 255));
  return out;
}

type Ctx = CanvasRenderingContext2D;
const cloth = (c: Ctx, x: number, y: number, w: number, h: number, tone: string, seed: number) => {
  const r = createRng(seed);
  c.beginPath();
  c.moveTo(x - w * 0.1, y);
  c.quadraticCurveTo(x - w * 0.5, y + h * 0.08, x - w * 0.46, y + h * 0.5);
  c.quadraticCurveTo(x - w * 0.62, y + h * 0.9, x - w * 0.5, y + h * (0.95 + r() * 0.05));
  for (let i = 1; i <= 4; i++) c.quadraticCurveTo(x + w * (-0.62 + i * 0.25), y + h * (1.02 - (i % 2) * 0.05), x + w * (-0.5 + i * 0.25), y + h * (0.95 + r() * 0.05));
  c.quadraticCurveTo(x + w * 0.6, y + h * 0.8, x + w * 0.44, y + h * 0.46);
  c.quadraticCurveTo(x + w * 0.46, y + h * 0.06, x + w * 0.08, y);
  c.closePath();
  c.fillStyle = tone;
  c.fill();
  c.save();
  c.clip();
  for (let i = 0; i < 9; i++) {
    const fx = x + w * (-0.45 + i * 0.115 + (r() - 0.5) * 0.05);
    const g = c.createLinearGradient(fx - w * 0.06, 0, fx + w * 0.06, 0);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.45, i % 2 ? "rgba(0,0,0,.42)" : "rgba(255,225,180,.17)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x + (fx - x) * 0.2 - w * 0.04, y);
    c.lineTo(x + (fx - x) * 0.2 + w * 0.05, y);
    c.lineTo(fx + w * 0.09, y + h * 1.05);
    c.lineTo(fx - w * 0.07, y + h * 1.05);
    c.fill();
  }
  c.restore();
};
const hat = (c: Ctx, x: number, y: number, w: number, tone: string, band: string) => {
  c.fillStyle = tone;
  c.beginPath();
  c.ellipse(x, y, w * 0.52, w * 0.13, -0.08, 0, 7);
  c.fill();
  c.beginPath();
  c.moveTo(x - w * 0.29, y);
  c.bezierCurveTo(x - w * 0.3, y - w * 0.5, x + w * 0.26, y - w * 0.52, x + w * 0.28, y - w * 0.02);
  c.fill();
  c.fillStyle = band;
  c.fillRect(x - w * 0.29, y - w * 0.13, w * 0.57, w * 0.08);
};

/** 1024 x 400: along the left wall, nearest first. */
export function coats(): HTMLCanvasElement {
  const el = document.createElement("canvas");
  el.width = 1024;
  el.height = 400;
  const c = el.getContext("2d");
  if (!c) return el;
  // The rail and its pegs.
  c.fillStyle = "rgb(112,74,40)";
  c.fillRect(8, 48, 1008, 26);
  c.fillStyle = "rgba(0,0,0,.45)";
  c.fillRect(8, 70, 1008, 5);
  const at = [92, 236, 388, 520, 668, 806, 936];
  const tones = ["rgb(92,38,26)", "rgb(62,74,48)", "rgb(126,92,44)", "rgb(48,58,82)", "rgb(104,56,30)", "rgb(70,66,58)", "rgb(120,40,34)"];
  at.forEach((x, i) => {
    c.fillStyle = "rgb(150,104,58)";
    c.fillRect(x - 6, 50, 12, 24);
    if (i !== 2) cloth(c, x, 66, 118 + (i % 3) * 14, 210 + ((i * 47) % 90), tones[i], 7 + i);
  });
  hat(c, 92, 58, 104, "rgb(74,52,34)", "rgb(120,84,38)");
  hat(c, 388, 72, 112, "rgb(98,76,44)", "rgb(44,50,30)");
  hat(c, 668, 56, 98, "rgb(52,56,44)", "rgb(120,92,50)");
  // A scarf and a walking stick.
  c.strokeStyle = "rgb(150,112,48)";
  c.lineWidth = 15;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(384, 82);
  c.bezierCurveTo(352, 160, 410, 200, 372, 292);
  c.stroke();
  c.strokeStyle = "rgb(120,78,40)";
  c.lineWidth = 9;
  c.beginPath();
  c.moveTo(452, 392);
  c.lineTo(446, 128);
  c.bezierCurveTo(444, 84, 478, 84, 474, 122);
  c.stroke();
  return el;
}
