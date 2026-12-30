/** The cocoon it came out of: rough silk, thread by thread round an egg, spun fast to a letter's edge, torn open below. Painted once, in slices. */
import { clamp, createRng, PAINTED_ONCE } from "../kit";
import { norm, TAU, dot, type V3 } from "./vec";

/** Its box and the point it hangs from, in moth lengths; the letter is on its left. */
export const COCOON = { width: 0.86, height: 1.06, hang: { x: 0.21, y: 0.12 } } as const;
const MID = { x: 0.44, y: 0.5 };
const HALF = { x: 0.185, y: 0.335 };
const LAMP = norm([0.62, 0.55, 0.56]);

export function* paintCocoon(canvas: HTMLCanvasElement, size: number, dpr: number, side: 1 | -1): Generator<void, void, void> {
  canvas.width = Math.ceil(COCOON.width * size * dpr);
  canvas.height = Math.ceil(COCOON.height * size * dpr);
  const g = canvas.getContext("2d", PAINTED_ONCE);
  if (!g) return;
  const rng = createRng(1991);
  const k = size * dpr;
  // Mirrored for the other side of the title; the lamp stays where it is.
  if (side < 0) g.setTransform(-k, 0, 0, k, canvas.width, 0);
  else g.setTransform(k, 0, 0, k, 0, 0);
  const lamp: V3 = [LAMP[0] * side, LAMP[1], LAMP[2]];
  g.lineCap = "round";
  const thin = 1 / k;
  /** On the egg: `a` round it (0 = to the viewer), `b` from its top (0) to its end (1). A little narrower above. */
  const at = (a: number, b: number, out = 1) => {
    const lat = b * Math.PI;
    const r = Math.sin(lat) ** 0.8 * (0.86 + 0.2 * b);
    const n: V3 = [Math.sin(a) * r, Math.cos(lat), Math.cos(a) * r];
    // It leans to the letter above.
    return { x: MID.x + n[0] * HALF.x * out - (0.5 - b) * 0.09, y: MID.y - n[1] * HALF.y * out, n: norm([n[0] / HALF.x, n[1] / HALF.y, n[2] / HALF.x]) };
  };
  const shade = (n: V3, warm: number, light: number) => {
    const l = clamp(dot(n, lamp) * 0.8 + 0.26, 0.05, 1) * light;
    return [l * (212 + 26 * warm), l * (190 + 6 * warm), l * (158 - 26 * warm)].map(Math.round).join(",");
  };
  // Its body: dark felt.
  for (let j = 0; j < 44; j++) for (let i = 0; i < 22; i++) {
    const p = at(-Math.PI / 2 + (Math.PI * (i + 0.5)) / 22, (j + 0.5) / 44, 0.95);
    g.fillStyle = `rgb(${shade(p.n, 0.4, 0.4 + 0.12 * rng())})`;
    g.beginPath();
    g.ellipse(p.x, p.y, 0.021, 0.026, 0, 0, TAU);
    g.fill();
  }
  yield;
  /** One thread round the egg from (a, b), wandering. */
  const thread = (a0: number, b0: number, long: number, slope: number, out: number, width: number, warm: number, light: number, alpha: number) => {
    const n = 9;
    let from = at(a0, b0, out);
    const wave = rng() * TAU;
    for (let i = 1; i <= n; i++) {
      const s = i / n;
      const a = a0 + long * s;
      const b = clamp(b0 + slope * s + 0.03 * Math.sin(s * 5 + wave), 0.015, 0.985);
      const to = at(a, b, out);
      if (Math.cos(a) > -0.12) {
        g.strokeStyle = `rgba(${shade(to.n, warm, light)},${alpha})`;
        g.lineWidth = width;
        g.beginPath();
        g.moveTo(from.x, from.y);
        g.lineTo(to.x, to.y);
        g.stroke();
      }
      from = to;
    }
  };
  for (let i = 0; i < 720; i++) {
    const deep = i / 720;
    thread(-1.7 + 3.4 * rng(), rng(), (rng() < 0.5 ? -1 : 1) * (0.7 + 1.5 * rng()), (rng() - 0.5) * 0.55, 0.97 + 0.07 * deep + 0.03 * rng(), thin * (0.8 + 0.7 * rng()), rng(), 0.5 + 0.5 * deep * (0.6 + 0.6 * rng()), 0.5);
    if (i % 24 === 23) yield;
  }
  // The torn end: a dark mouth, and the silk frayed round it.
  const mouth = at(0.25, 0.9);
  g.save();
  g.translate(mouth.x + 0.012, mouth.y - 0.012);
  g.rotate(-0.2);
  g.fillStyle = "rgba(9,7,6,0.96)";
  g.beginPath();
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * TAU;
    const r = 0.88 + 0.24 * rng();
    g.lineTo(Math.cos(a) * 0.092 * r, Math.sin(a) * 0.05 * r);
  }
  g.fill();
  for (let i = 0; i < 90; i++) {
    const a = rng() * TAU;
    const [x, y] = [Math.cos(a) * 0.094, Math.sin(a) * 0.05];
    const l = 0.022 + 0.055 * rng() * rng() * (Math.sin(a) > 0 ? 1.5 : 0.7);
    const lit = clamp(0.36 + 0.5 * Math.cos(a) * side + 0.2 * rng(), 0.12, 0.95);
    g.strokeStyle = `rgba(${Math.round(222 * lit)},${Math.round(196 * lit)},${Math.round(158 * lit)},0.75)`;
    g.lineWidth = thin * (0.7 + 0.5 * rng());
    g.beginPath();
    g.moveTo(x * 1.02, y * 1.02);
    g.quadraticCurveTo(x * (1.05 + l * 3), y * 1.1 + l * 0.7, x * (1 + l * 5) + (rng() - 0.5) * 0.03, y + l * (Math.sin(a) > -0.2 ? 1.3 : -0.5));
    g.stroke();
  }
  g.restore();
  yield;
  // Spun fast to the letter: a mat of threads over its edge.
  for (let i = 0; i < 70; i++) {
    const b = 0.06 + 0.4 * rng() ** 1.4;
    const p = at(-1.2 + 0.9 * rng(), b, 1.01);
    const x = 0.2 - 0.09 * rng() ** 1.6;
    const y = COCOON.hang.y + 0.02 + 0.34 * rng() ** 1.3;
    const lit = 0.34 + 0.5 * rng();
    g.strokeStyle = `rgba(${Math.round(218 * lit)},${Math.round(194 * lit)},${Math.round(158 * lit)},${0.45 + 0.35 * rng()})`;
    g.lineWidth = thin * (0.75 + 0.5 * rng());
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.quadraticCurveTo((p.x + x) / 2, (p.y + y) / 2 + 0.03 * (rng() - 0.3), x, y);
    g.stroke();
  }
  // A few loose ones that hang out into the light.
  for (let i = 0; i < 9; i++) {
    const p = at(-1.4 + 2.9 * rng(), 0.12 + 0.75 * rng(), 1.02);
    const out = p.x > MID.x ? 1 : -1;
    const l = 0.06 + 0.1 * rng();
    const lit = out > 0 ? 0.85 : 0.5;
    g.strokeStyle = `rgba(${Math.round(226 * lit)},${Math.round(202 * lit)},${Math.round(164 * lit)},0.6)`;
    g.lineWidth = thin * 0.9;
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.bezierCurveTo(p.x + out * l * (0.5 + rng()), p.y - l * 0.4 * rng(), p.x + out * l * (0.3 + 0.6 * rng()), p.y + l * 0.9, p.x + out * l * (0.7 + 0.9 * rng()), p.y + l * (1.1 + 0.7 * rng()));
    g.stroke();
  }
}
