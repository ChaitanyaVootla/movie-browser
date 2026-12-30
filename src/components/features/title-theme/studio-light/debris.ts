/** What the smash throws up: lens glass, sparks, dust and one torn shutter. Px in the burst's own canvas. */
import { between } from "../kit";

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  r: number;
  /** Which shade of glass. */
  tone: number;
  /** Where it comes to lie: nearer or further off on the floor. */
  floor: number;
}
export interface Burst {
  t: number;
  glass: Bit[];
  sparks: Bit[];
  dust: Bit[];
  plate: Bit;
  floor: number;
}
const GLASS = ["rgb(206,224,232)", "rgb(142,168,182)", "rgb(244,250,252)"];
const LAST = 2.2;

/** `up` = how high it throws, `wide` = how far the dust runs (1 = the open floor). */
export function createBurst(rng: () => number, x: number, floor: number, unit: number, up: number, wide: number): Burst {
  const bit = (speed: number, spread: number, r: number): Bit => {
    const a = -Math.PI / 2 + (rng() - 0.5) * spread;
    const v = speed * (0.35 + 0.65 * rng());
    return { x: x + (rng() - 0.5) * unit * 0.7, y: floor - rng() * unit * 0.25, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: rng() * 6.28, spin: (rng() - 0.5) * 26, r, tone: Math.floor(rng() * 3), floor: floor + (rng() + rng() - 1) * unit * 0.13 };
  };
  return {
    t: 0,
    floor,
    glass: Array.from({ length: 54 }, () => bit(unit * 5.6 * up, 2.7, (0.014 + 0.05 * rng() ** 2) * unit)),
    sparks: Array.from({ length: 34 }, () => bit(unit * 6.4 * up, 2.9, between(rng, 0.25, 0.62))),
    dust: Array.from({ length: 18 }, () => ({ ...bit(unit * 0.5, 3, (0.13 + 0.17 * rng()) * unit), vx: (rng() + rng() - 1) * unit * 3.4 * wide })), // out along the floor
    plate: { ...bit(unit * 4 * up, 0.1, unit * 0.27), vx: unit * 1.5, spin: 9 },
  };
}
/** One soft puff, painted once. */
export function paintPuff(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d");
  if (!x) return c;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(176,166,152,0.5)");
  g.addColorStop(0.5, "rgba(150,142,132,0.2)");
  g.addColorStop(1, "rgba(140,132,124,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return c;
}
function fly(b: Bit, dt: number, gravity: number): void {
  b.vy += gravity * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.rot += b.spin * dt;
  if (b.y <= b.floor || b.vy <= 0) return;
  b.y = b.floor;
  b.vy *= b.vy > 120 ? -0.28 : 0;
  b.vx *= 0.45;
  b.spin *= 0.3;
}
/** One step and its picture. False when the last bit is gone. */
export function drawBurst(c: CanvasRenderingContext2D, b: Burst, puff: HTMLCanvasElement, w: number, h: number, dt: number): boolean {
  b.t += dt;
  c.clearRect(0, 0, w, h);
  if (b.t > LAST) return false;
  for (const d of b.dust) {
    const k = b.t / 1.9;
    if (k >= 1) continue;
    const slow = Math.exp(-dt * 2.6);
    d.vx *= slow;
    d.vy = d.vy * slow - 5 * dt;
    d.x += d.vx * dt * 2;
    d.y += d.vy * dt;
    const r = d.r * (1 + 2.4 * Math.sqrt(k));
    c.globalAlpha = 0.5 * (1 - k) ** 1.5;
    c.drawImage(puff, d.x - r * 1.3, d.y - r * 0.75, r * 2.6, r * 1.3);
  }
  const out = Math.min(1, (LAST - b.t) / 0.5);
  const p = b.plate;
  fly(p, dt, 2300);
  if (p.vy === 0) p.rot += (Math.PI * 3 - p.rot) * Math.min(1, dt * 14);
  c.save();
  c.translate(p.x, p.y);
  c.rotate(p.rot);
  c.globalAlpha = out;
  c.fillStyle = "#1c1719";
  c.fillRect(-p.r, -p.r * 0.12, p.r * 2, p.r * 0.24);
  c.fillStyle = "#6b4636";
  c.fillRect(-p.r, -p.r * 0.12, p.r * 2, 1.2);
  c.restore();
  for (const g of b.glass) fly(g, dt, 2300);
  // Glass is seen by its glints: a shard shows as it turns, and dims flat on the floor.
  GLASS.forEach((shade, tone) => {
    c.fillStyle = shade;
    for (const g of b.glass) {
      if (g.tone !== tone) continue;
      const flat = g.vy === 0 && g.y === g.floor;
      const wide = flat ? 0.28 : Math.abs(Math.sin(g.rot * 1.3)) + 0.12;
      const [cos, sin] = [Math.cos(g.rot) * g.r, Math.sin(g.rot) * g.r];
      c.globalAlpha = out * (flat ? 0.55 : 0.35 + 0.65 * Math.abs(Math.cos(g.rot * 2.1)));
      c.beginPath();
      c.moveTo(g.x + cos, g.y + sin * wide);
      c.lineTo(g.x - sin * 0.8 - cos * 0.5, g.y + (cos * 0.8 - sin * 0.5) * wide);
      c.lineTo(g.x + sin * 0.6 - cos * 0.7, g.y - (cos * 0.6 + sin * 0.7) * wide);
      c.fill();
    }
  });
  c.globalCompositeOperation = "lighter";
  c.lineCap = "round";
  c.lineWidth = 1.5;
  for (const s of b.sparks) {
    const k = b.t / s.r;
    if (k >= 1) continue;
    fly(s, dt, 1100);
    c.globalAlpha = 1 - k * k;
    c.strokeStyle = k < 0.35 ? "rgb(255,236,190)" : "rgb(255,150,52)";
    c.beginPath();
    c.moveTo(s.x, s.y);
    c.lineTo(s.x - s.vx * 0.022, s.y - s.vy * 0.022);
    c.stroke();
  }
  // The short circuit: one white blink.
  if (b.t < 0.13) {
    c.globalAlpha = 1 - b.t / 0.13;
    const r = h * 0.95;
    c.drawImage(puff, b.dust[0].x - r, b.floor - r, r * 2, r * 2);
  }
  c.globalCompositeOperation = "source-over";
  c.globalAlpha = 1;
  return true;
}
