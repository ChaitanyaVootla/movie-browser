/** What is painted once per note: the blue paper, the ink, and when each bit of ink was written. */
import { createRng } from "../kit";
import type { Script } from "./hand";

const canvasOf = (size: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] => {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return [c, c.getContext("2d")];
};

/** Cheap blue office paper that spent a shift in a pocket: fibres, a thumb mark, a soft crease, dirtier edges. */
export function paintPaper(size: number, seed: number): HTMLCanvasElement {
  const [c, g] = canvasOf(size);
  if (!g) return c;
  const rng = createRng(seed);
  g.fillStyle = "rgb(126,158,216)";
  g.fillRect(0, 0, size, size);
  const blot = (x: number, y: number, r: number, rgb: string, a: number) => {
    const f = g.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, `rgba(${rgb},${a})`);
    f.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = f;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  for (let i = 0; i < 46; i++) blot(rng() * size, rng() * size, size * (0.08 + rng() * 0.2), rng() < 0.5 ? "98,126,188" : "150,178,226", 0.1);
  g.lineCap = "round";
  for (let i = 0; i < 5200; i++) {
    const [x, y, a, l] = [rng() * size, rng() * size, rng() * 6.3, size * (0.004 + rng() * 0.016)];
    g.strokeStyle = rng() < 0.55 ? `rgba(196,220,242,${0.05 + rng() * 0.13})` : `rgba(52,88,138,${0.04 + rng() * 0.12})`;
    g.lineWidth = size * (0.0008 + rng() * 0.0014);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (rng() - 0.5) * l, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  // A thumb, low on the right: loops of a print, hardly there.
  g.save();
  g.translate(size * 0.86, size * 0.7);
  g.rotate(-0.5);
  g.lineWidth = size * 0.0032;
  for (let i = 1; i < 13; i++) {
    g.strokeStyle = `rgba(58,74,104,${0.13 * (1 - i / 16) * (0.6 + rng() * 0.6)})`;
    g.beginPath();
    g.ellipse(0, i * size * 0.0016, i * size * 0.0064, i * size * 0.0092, 0, rng() * 1.2, 5 + rng() * 1.2);
    g.stroke();
  }
  g.restore();
  // The pocket's crease: a light ridge with its shadow.
  for (const [dx, col, w] of [[0, "214,232,248", 0.0034], [size * 0.0036, "44,72,116", 0.004]] as const) {
    g.strokeStyle = `rgba(${col},0.26)`;
    g.lineWidth = size * w;
    g.beginPath();
    g.moveTo(size * 0.7 + dx, size + dx);
    g.bezierCurveTo(size * 0.78 + dx, size * 0.93, size * 0.9, size * 0.86 + dx, size, size * 0.83 + dx);
    g.stroke();
  }
  const edge = g.createLinearGradient(0, 0, 0, size);
  edge.addColorStop(0, "rgba(40,62,104,0.2)");
  edge.addColorStop(0.03, "rgba(40,62,104,0)");
  edge.addColorStop(0.94, "rgba(50,58,82,0)");
  edge.addColorStop(1, "rgba(50,52,66,0.3)");
  g.fillStyle = edge;
  g.fillRect(0, 0, size, size);
  return c;
}

/** The ink (red = how dark) and its clock (red, green = the 16 bits of `t`), both `size` square. */
export function paintInk(script: Script, size: number, seed: number): { ink: HTMLCanvasElement; clock: HTMLCanvasElement } {
  const [ink, g] = canvasOf(size);
  const [clock, k] = canvasOf(size);
  if (!g || !k) return { ink, clock };
  const rng = createRng(seed);
  g.fillStyle = "#000";
  g.fillRect(0, 0, size, size);
  // No ink, no hour: "never", so a shrunk picture of the ink shows no edge before its time.
  k.fillStyle = "rgb(255,255,0)";
  k.fillRect(0, 0, size, size);
  g.lineCap = k.lineCap = "round";
  g.strokeStyle = "#fff";
  const { path } = script;
  let press = 1;
  for (let i = path.length - 1; i > 0; i--) {
    const [a, b] = [path[i - 1], path[i]];
    if (!b.down) continue;
    press = press * 0.86 + (0.66 + rng() * 0.68) * 0.14;
    const downward = b.v > a.v ? 1 : 0;
    const starts = !a.down ? 0.8 : 1;
    const w = size * 0.0091 * press * (0.7 + 0.46 * downward) * starts;
    const line = (c: CanvasRenderingContext2D, width: number) => {
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(a.u * size, a.v * size);
      c.lineTo(b.u * size, b.v * size);
      c.stroke();
    };
    g.globalAlpha = Math.min(1, 0.8 + 0.2 * downward);
    line(g, w);
    // Drawn from the last stroke to the first, so where two cross the older one keeps its place.
    const n = Math.round(b.t * 65535);
    k.strokeStyle = `rgb(${n >> 8},${n & 255},0)`;
    line(k, w + 13);
  }
  // A ballpoint skips now and then.
  g.globalAlpha = 1;
  g.globalCompositeOperation = "multiply";
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(0,0,0,${0.12 + rng() * 0.3})`;
    g.fillRect(rng() * size, rng() * size, size * 0.003, size * (0.002 + rng() * 0.004));
  }
  return { ink, clock };
}
