/** What an arrow does to a letter: the hole, the cracks, the splinters standing up round the shaft, the chips. */
import { PAINTED_ONCE, createRng, type Point } from "../kit";

type Ctx = CanvasRenderingContext2D;

interface Splinter {
  /** Direction it stands out, relative to the shaft. */
  a: number;
  from: number;
  long: number;
  wide: number;
  tone: number;
}
interface Scar {
  cracks: Point[][];
  back: Splinter[];
  front: Splinter[];
}
/** Lengths in shaft half-thicknesses. */
function makeScar(seed: number): Scar {
  const rng = createRng(seed);
  // The letters' strokes are upright here: cracks run along them, short ones across.
  const cracks = [-1.5, 1.72, 2.5, -2.3].map((a, i) => {
    const long = (i < 2 ? 5 : 2.4) * (0.65 + rng() * 0.6);
    const line: Point[] = [{ x: 0, y: 0 }];
    let dir = a + (rng() - 0.5) * 0.4;
    for (let k = 1; k <= 5; k++) {
      dir += (rng() - 0.5) * 1.15;
      const p = line[k - 1];
      line.push({ x: p.x + (Math.cos(dir) * long) / 5, y: p.y + (Math.sin(dir) * long) / 5 });
    }
    return line;
  });
  const splinter = (a: number): Splinter => ({ a: a + (rng() - 0.5) * 0.35, from: 0.35 + rng() * 0.3, long: 0.8 + rng() ** 2 * 2.3, wide: 0.6 + rng() * 0.75, tone: 0.42 + rng() * 0.6 });
  return { cracks, back: [-1.9, -0.95, -2.7].map(splinter), front: [0.6, 1.25, 1.75, 2.5].map(splinter) };
}

const gold = (tone: number, alpha: number) => `rgba(${Math.round(232 * tone)},${Math.round(150 * tone)},${Math.round(46 * tone)},${alpha})`;

function paintSplinters(c: Ctx, list: readonly Splinter[], r: number, angle: number): void {
  for (const s of list) {
    const a = angle + s.a;
    const x = Math.cos(a);
    const y = Math.sin(a);
    const base = { x: x * s.from * r, y: y * s.from * r };
    const tip = { x: x * (s.from + s.long) * r, y: y * (s.from + s.long) * r - 0.3 * r };
    const n = { x: -y * s.wide * r, y: x * s.wide * r };
    const face = (sign: number, tone: number) => {
      c.fillStyle = gold(tone, 1);
      c.beginPath();
      c.moveTo(base.x + n.x * sign, base.y + n.y * sign);
      c.lineTo(tip.x, tip.y);
      c.lineTo(base.x, base.y);
      c.fill();
    };
    // Two faces: one catches the light from above, the other is torn and dark.
    const up = n.y < 0 ? 1 : -1;
    face(-up, s.tone * 0.34);
    face(up, s.tone * 1.12);
  }
}

/** Under the shaft: its shade on the letter, the cracks, the hole and the far splinters. */
function paintScarBack(c: Ctx, scar: Scar, r: number, angle: number): void {
  const shade = c.createRadialGradient(0, 0, 0, 0, 0, r * 4.2);
  shade.addColorStop(0, "rgba(22,8,0,0.78)");
  shade.addColorStop(0.5, "rgba(28,11,0,0.3)");
  shade.addColorStop(1, "rgba(28,11,0,0)");
  c.fillStyle = shade;
  c.fillRect(-r * 4.2, -r * 4.2, r * 8.4, r * 8.4);
  c.lineJoin = "round";
  for (const [dx, dy, color, wide] of [[0.2, 0.2, "rgba(255,216,150,0.42)", 0.34], [0, 0, "rgba(24,8,0,0.9)", 0.42]] as const) {
    c.strokeStyle = color;
    for (const line of scar.cracks) {
      for (let k = 1; k < line.length; k++) {
        c.lineWidth = Math.max(0.35, r * wide * (1.15 - k / line.length));
        c.beginPath();
        c.moveTo((line[k - 1].x + dx) * r, (line[k - 1].y + dy) * r);
        c.lineTo((line[k].x + dx) * r, (line[k].y + dy) * r);
        c.stroke();
      }
    }
  }
  c.fillStyle = "#0b0400";
  c.beginPath();
  c.ellipse(0, 0, r * 1.75, r * 1.32, angle, 0, 7);
  c.fill();
  paintSplinters(c, scar.back, r, angle);
}

/** Half the side of a hole's sprites, in shaft half-thicknesses. */
export const SCAR_REACH = 8;
/** The parts of a hole under and over the shaft, painted once at `k` pixels per px. */
export function scarSprites(seed: number, r: number, angle: number, k: number): [HTMLCanvasElement, HTMLCanvasElement] {
  const scar = makeScar(seed);
  const sprite = (paint: (c: Ctx) => void) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.ceil(SCAR_REACH * 2 * r * k);
    const c = canvas.getContext("2d", PAINTED_ONCE);
    if (c) {
      c.scale(k, k);
      c.translate(SCAR_REACH * r, SCAR_REACH * r);
      paint(c);
    }
    return canvas;
  };
  return [sprite((c) => paintScarBack(c, scar, r, angle)), sprite((c) => paintSplinters(c, scar.front, r, angle))];
}

export interface Chip extends Point {
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  size: number;
  t: number;
  life: number;
  gold: boolean;
  tone: number;
}
/** Bits of letter and ash wood thrown back along the shaft. */
export function burst(out: Chip[], rng: () => number, at: Point, angle: number, r: number): void {
  for (let i = 0; i < 17; i++) {
    const a = angle + (rng() - 0.5) * 2.5;
    const v = r * (34 + rng() ** 2 * 120);
    out.push({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - r * 14, rot: rng() * 6, spin: (rng() - 0.5) * 34, size: r * (0.3 + rng() ** 2 * 0.95), t: 0, life: 0.5 + rng() * 0.5, gold: i % 4 !== 0, tone: 0.5 + rng() * 0.6 });
  }
}
/** Steps the chips in place; true while any is left. */
export function stepChips(chips: Chip[], dt: number, r: number): boolean {
  for (let i = chips.length - 1; i >= 0; i--) {
    const p = chips[i];
    p.t += dt;
    p.vy += r * 520 * dt;
    p.vx *= Math.exp(-1.6 * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.spin * dt;
    if (p.t > p.life) chips.splice(i, 1);
  }
  return chips.length > 0;
}
export function paintChips(c: Ctx, chips: readonly Chip[]): void {
  for (const p of chips) {
    // Turning flakes flash as their flat side comes round.
    const flat = Math.abs(Math.cos(p.rot * 1.7));
    c.save();
    c.globalAlpha = Math.min(1, (1 - p.t / p.life) * 2.4);
    c.translate(p.x, p.y);
    c.rotate(p.rot);
    c.fillStyle = p.gold ? gold(p.tone * (0.5 + 0.8 * flat), 1) : `rgb(${Math.round(190 * p.tone)},${Math.round(150 * p.tone)},${Math.round(100 * p.tone)})`;
    c.beginPath();
    c.moveTo(-p.size * 1.5, 0);
    c.lineTo(p.size * 0.4, -p.size * (0.25 + 0.5 * flat));
    c.lineTo(p.size * 1.4, p.size * 0.2);
    c.fill();
    c.restore();
  }
}
