import { createRng } from "../kit";

type Ctx = CanvasRenderingContext2D;
/** The counter canvas in glass heights round the foot: half width, up, down. */
export const COUNTER = { half: 0.54, up: 0.13, down: 0.2 } as const;
const EDGE = 0.055;
const BACK = -0.075;

/** Lets everything run out into the dark at both ends. */
function fade(c: Ctx, h: number): void {
  c.globalCompositeOperation = "destination-in";
  const g = c.createLinearGradient(-COUNTER.half * h, 0, COUNTER.half * h, 0);
  for (const [o, a] of [[0, 0], [0.16, 0.35], [0.36, 1], [0.64, 1], [0.84, 0.35], [1, 0]] as const) g.addColorStop(o, `rgba(0,0,0,${a})`);
  c.fillStyle = g;
  c.fillRect(-COUNTER.half * h, -COUNTER.up * h, 2 * COUNTER.half * h, (COUNTER.up + COUNTER.down) * h);
  // Its front goes down into the dark; its far edge is soft.
  const v = c.createLinearGradient(0, -COUNTER.up * h, 0, COUNTER.down * h);
  for (const [o, a] of [[0.155, 0], [0.21, 1], [0.7, 1], [1, 0]] as const) v.addColorStop(o, `rgba(0,0,0,${a})`);
  c.fillStyle = v;
  c.fillRect(-COUNTER.half * h, -COUNTER.up * h, 2 * COUNTER.half * h, (COUNTER.up + COUNTER.down) * h);
  c.globalCompositeOperation = "source-over";
}
function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

/** The counter with the neon off: dark laminate, chrome ribs along its edge, the ring the glass left before. */
export function paintCounter(c: Ctx, h: number): void {
  const rng = createRng(1941);
  const w = COUNTER.half * h;
  const top = c.createLinearGradient(0, BACK * h, 0, EDGE * h);
  top.addColorStop(0, "#0b0710");
  top.addColorStop(1, "#1d121f");
  c.fillStyle = top;
  c.fillRect(-w, BACK * h, 2 * w, (EDGE - BACK) * h);
  for (let i = 0; i < 260; i++) {
    c.fillStyle = `rgba(214,190,220,${0.03 + 0.07 * rng()})`;
    c.fillRect(-w + 2 * w * rng(), h * (BACK + (EDGE - BACK) * rng()), 1 + rng() * 1.6, 0.7);
  }
  c.fillStyle = "#08050c";
  c.fillRect(-w, EDGE * h, 2 * w, (COUNTER.down - EDGE) * h);
  // Chrome: three ribs.
  for (let i = 0; i < 3; i++) {
    const y = h * (EDGE + i * 0.03);
    const g = c.createLinearGradient(0, y, 0, y + h * 0.03);
    g.addColorStop(0, "#07050a");
    g.addColorStop(0.2, "#5b5562");
    g.addColorStop(0.42, "#25202b");
    g.addColorStop(0.8, "#0d0a11");
    g.addColorStop(1, "#040307");
    c.fillStyle = g;
    c.fillRect(-w, y, 2 * w, h * 0.03);
  }
  // Shadow of the foot.
  for (const k of [1, 1.18, 1.4]) {
    c.fillStyle = "rgba(2,1,4,0.42)";
    ellipse(c, 0, h * 0.006, h * 0.145 * k, h * 0.026 * k);
    c.fill();
  }
  fade(c, h);
}

/** What one tube lays on the counter: `side` -1 = the red one on the left, 1 = the blue one on the right. */
export function paintNeon(c: Ctx, h: number, side: -1 | 1, rgb: string): void {
  const rng = createRng(side > 0 ? 7 : 5);
  const w = COUNTER.half * h;
  c.save();
  c.beginPath();
  c.rect(-w, BACK * h, 2 * w, (EDGE - BACK) * h);
  c.clip();
  // A long soft streak in the laminate.
  c.save();
  c.translate(side * h * 0.27, h * 0.005);
  c.scale(1, 0.2);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, h * 0.33);
  g.addColorStop(0, `rgba(${rgb},0.62)`);
  g.addColorStop(0.4, `rgba(${rgb},0.24)`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(-h, -h, 2 * h, 2 * h);
  c.restore();
  // Its light through the glass, on the far side of the foot.
  c.save();
  c.translate(-side * h * 0.17, h * 0.012);
  c.scale(1, 0.24);
  const t = c.createRadialGradient(0, 0, 0, 0, 0, h * 0.13);
  t.addColorStop(0, `rgba(${rgb},0.5)`);
  t.addColorStop(0.35, `rgba(${rgb},0.16)`);
  t.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = t;
  c.fillRect(-h, -h, 2 * h, 2 * h);
  c.restore();
  // The wet ring to the right, where it stood a minute ago: broken, thick here, thin there.
  const [rx, ry] = [h * 0.142, h * 0.026];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const wet = Math.sin(a * 2 + 0.7) + 0.7 * Math.sin(a * 5 + 2);
    if (wet < -0.9) continue;
    c.strokeStyle = `rgba(${rgb},${(0.34 + 0.4 * Math.max(0, side * Math.cos(a) * 0.8 + 0.2)).toFixed(2)})`;
    c.lineWidth = h * (0.0035 + 0.0028 * Math.max(0, wet));
    c.beginPath();
    c.ellipse(h * 0.25, h * 0.018, rx, ry, 0, a, a + Math.PI / 32 + 0.004);
    c.stroke();
  }
  // Drops round the foot, each with its spark.
  for (let i = 0; i < 16; i++) {
    const x = (rng() - 0.42) * h * 0.78;
    const y = h * (-0.03 + 0.075 * rng());
    const r = h * (0.0025 + 0.0055 * rng() ** 2);
    if (Math.hypot(x / 0.15, y / 0.03) < h) continue;
    c.fillStyle = `rgba(${rgb},0.3)`;
    ellipse(c, x, y, r * 1.7, r * 0.75);
    c.fill();
    c.fillStyle = `rgba(${rgb},0.95)`;
    ellipse(c, x + side * r * 0.7, y - r * 0.2, r * 0.45, r * 0.24);
    c.fill();
  }
  c.restore();
  // Along the chrome.
  for (let i = 0; i < 3; i++) {
    const y = h * (EDGE + i * 0.03 + 0.0065);
    const l = c.createLinearGradient(side * h * 0.62, 0, -side * h * 0.2, 0);
    l.addColorStop(0, `rgba(${rgb},0)`);
    l.addColorStop(0.45, `rgba(${rgb},${0.95 - i * 0.25})`);
    l.addColorStop(0.75, `rgba(${rgb},${0.3 - i * 0.08})`);
    l.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = l;
    c.fillRect(-w, y - h * 0.0035, 2 * w, h * 0.007);
  }
  fade(c, h);
}
