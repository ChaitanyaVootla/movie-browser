import { createRng } from "../kit";
import { paintChick, paintCouch, paintDuck, paintTurkey } from "./visitors";

type Ctx = CanvasRenderingContext2D;
/** Side of the flat picture the lens bends. */
export const FLAT = 400;
/** Half the lens's field of view, radians: the middle bulges, the edges crowd together. */
const FIELD = 1.12;

/** Where a point at `r` (0..1 of the lens) looks at in the flat picture (0..1 of its half side). */
export const bend = (r: number): number => Math.tan(r * FIELD) / Math.tan(FIELD);

function sheet(size: number): { canvas: HTMLCanvasElement; ctx: Ctx } | null {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  return ctx && { canvas, ctx };
}

/** Bends a flat picture into a lens of `size` px, colours parting a little at the rim. */
function throughLens(flat: Ctx, size: number): HTMLCanvasElement | null {
  const out = sheet(size);
  if (!out) return null;
  const src = flat.getImageData(0, 0, FLAT, FLAT).data;
  const img = out.ctx.createImageData(size, size);
  const half = size / 2;
  const mid = FLAT / 2;
  const at = (x: number, y: number, ch: number): number => {
    const xi = Math.min(FLAT - 2, Math.max(0, x | 0));
    const yi = Math.min(FLAT - 2, Math.max(0, y | 0));
    const [fx, fy] = [Math.min(1, Math.max(0, x - xi)), Math.min(1, Math.max(0, y - yi))];
    const i = (yi * FLAT + xi) * 4 + ch;
    return (src[i] * (1 - fx) + src[i + 4] * fx) * (1 - fy) + (src[i + FLAT * 4] * (1 - fx) + src[i + FLAT * 4 + 4] * fx) * fy;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [dx, dy] = [(x + 0.5 - half) / half, (y + 0.5 - half) / half];
      const r = Math.hypot(dx, dy);
      if (r >= 1) continue;
      const k = (r > 1e-4 ? bend(r) / r : 0.54) * mid;
      const o = (y * size + x) * 4;
      const part = 0.012 * r * r;
      img.data[o] = at(mid + dx * k * (1 + part), mid + dy * k * (1 + part), 0);
      img.data[o + 1] = at(mid + dx * k, mid + dy * k, 1);
      img.data[o + 2] = at(mid + dx * k * (1 - part), mid + dy * k * (1 - part), 2);
      img.data[o + 3] = at(mid + dx * k, mid + dy * k, 3);
    }
  }
  out.ctx.putImageData(img, 0, 0);
  return out.canvas;
}

/** Somebody in the lens: a bent sprite and how it moves (`t` = seconds on stage; x, y in lens halves). */
export interface Actor {
  sprite: HTMLCanvasElement;
  pose: (t: number) => { x: number; y: number; turn: number; squash: number };
}
export interface Visit {
  hall: HTMLCanvasElement;
  actors: Actor[];
}
const settle = (t: number, hz: number, damp: number): number => (t <= 0 ? 1 : Math.exp(-t * damp) * Math.cos(t * hz));

type Paint = (c: Ctx, rng: () => number) => void;
type Pose = Actor["pose"];
const CAST: { hall: Paint; actors: [Paint, Pose][] }[] = [
  {
    // Thanksgiving: it rises into view and dances.
    hall: paintHall,
    actors: [
      [
        paintTurkey,
        (t) => {
          const dance = t > 0.7 ? Math.min(1, (t - 0.7) * 3) : 0;
          return { x: 0.07 * dance * Math.sin(t * 5.2), y: 1.5 * settle(t, 7, 5.5) - 0.05 * dance * Math.abs(Math.sin(t * 10.4)), turn: 0.17 * dance * Math.sin(t * 10.4), squash: 1 + 0.035 * dance * Math.cos(t * 20.8) };
        },
      ],
    ],
  },
  {
    // The boys from across the hall kept them in the flat: the duck waddles in, the chick runs after.
    hall: paintHall,
    actors: [
      [
        paintDuck,
        (t) => {
          const walk = Math.max(0, 1 - t / 0.95);
          return { x: -1.7 * walk, y: -0.03 * Math.abs(Math.sin(t * 13)) * Math.min(1, walk * 4), turn: 0.1 * Math.sin(t * 13) * Math.min(1, walk * 4) + (t > 1.5 && t < 2.1 ? 0.07 * Math.sin((t - 1.5) * 21) : 0), squash: 1 };
        },
      ],
      [
        paintChick,
        (t) => {
          const run = Math.max(0, 1 - (t - 0.45) / 0.95);
          const hop = t > 1.75 && t < 2.65 ? Math.abs(Math.sin(((t - 1.75) * Math.PI) / 0.3)) : 0;
          return { x: -2.1 * run, y: -0.05 * Math.abs(Math.sin(t * 24)) * Math.min(1, run * 4) - 0.13 * hop, turn: 0.08 * Math.sin(t * 24) * Math.min(1, run * 4), squash: 1 + 0.06 * hop };
        },
      ],
    ],
  },
  {
    // The couch: heaved round the corner three times, and stuck.
    hall: paintStairs,
    actors: [
      [
        paintCouch,
        (t) => {
          let turn = 0;
          let x = 1.5 * Math.max(0, 1 - t / 0.42) ** 2;
          for (const [at, by] of [[0.55, 0.2], [1.15, -0.17], [1.75, 0.24]] as const) {
            const s = t - at;
            if (s > 0) turn += by * Math.min(1, s / 0.1) * Math.exp(-Math.max(0, s - 0.24) * 9);
          }
          x += t > 2.35 ? 0.02 * Math.sin((t - 2.35) * 60) * Math.exp(-(t - 2.35) * 7) : 0;
          return { x, y: t > 2.3 ? 0.06 * Math.min(1, (t - 2.3) / 0.06) : 0, turn, squash: 1 };
        },
      ],
    ],
  },
];
export const VISITORS = CAST.length;
export const poseOf = (visitor: number, actor: number, t: number): ReturnType<Pose> => CAST[visitor].actors[actor][1](t);

/** Paints and bends a visit in small jobs (one per call, so no frame carries it all). Call until it returns true. */
export function bakeVisit(visitor: number, size: number, into: Partial<Visit>): boolean {
  const cast = CAST[visitor % VISITORS];
  const bake = (paint: Paint): HTMLCanvasElement | null => {
    const flat = sheet(FLAT);
    if (!flat) return null;
    flat.ctx.lineCap = "round";
    flat.ctx.lineJoin = "round";
    paint(flat.ctx, createRng(19));
    return throughLens(flat.ctx, size);
  };
  into.actors ??= [];
  if (!into.hall) {
    into.hall = bake(cast.hall) ?? undefined;
    return !into.hall;
  }
  const next = cast.actors[into.actors.length];
  if (!next) return true;
  const sprite = bake(next[0]);
  if (sprite) into.actors.push({ sprite, pose: next[1] });
  return !sprite || into.actors.length === cast.actors.length;
}

/** Draws the view into the lens canvas (`size` px, origin top left). */
export function drawView(c: Ctx, size: number, visit: Partial<Visit>, t: number, glass: HTMLCanvasElement): void {
  const h = size / 2;
  c.save();
  c.clearRect(0, 0, size, size);
  c.beginPath();
  c.arc(h, h, h * 0.95, 0, 7);
  c.clip();
  if (visit.hall) c.drawImage(visit.hall, 0, 0);
  else c.fillRect(0, 0, size, size);
  if (t > 0)
    for (const a of visit.actors ?? []) {
      const p = a.pose(t);
      c.setTransform(1 / p.squash, 0, 0, p.squash, h + p.x * h, h * 1.42 + p.y * h);
      c.rotate(p.turn);
      c.drawImage(a.sprite, -h, -h * 1.42);
    }
  c.restore();
  c.drawImage(glass, 0, 0);
}

/** What lies over the view: the dark rim, the ring, a reflection of the room behind you. Painted once. */
export function paintGlass(size: number): HTMLCanvasElement {
  const g = sheet(size);
  if (!g) return document.createElement("canvas");
  const { canvas, ctx: c } = g;
  const h = size / 2;
  c.translate(h, h);
  const dark = c.createRadialGradient(0, 0, h * 0.42, 0, 0, h * 0.95);
  dark.addColorStop(0, "rgba(14,6,10,0)");
  dark.addColorStop(0.55, "rgba(14,6,10,0.28)");
  dark.addColorStop(0.85, "rgba(10,4,8,0.72)");
  dark.addColorStop(1, "rgba(6,2,6,0.96)");
  c.fillStyle = dark;
  c.beginPath();
  c.arc(0, 0, h * 0.95, 0, 7);
  c.fill();
  const shine = c.createLinearGradient(-h * 0.6, -h * 0.8, -h * 0.1, -h * 0.2);
  shine.addColorStop(0, "rgba(214,206,255,0.34)");
  shine.addColorStop(1, "rgba(214,206,255,0)");
  c.fillStyle = shine;
  c.beginPath();
  c.arc(0, 0, h * 0.86, Math.PI * 1.02, Math.PI * 1.52);
  c.quadraticCurveTo(-h * 0.34, -h * 0.5, -h * 0.858, -h * 0.05);
  c.fill();
  const ring = c.createLinearGradient(-h, -h, h, h);
  ring.addColorStop(0, "#e6c883");
  ring.addColorStop(0.4, "#8d6a30");
  ring.addColorStop(0.62, "#4b3516");
  ring.addColorStop(1, "#b08a46");
  c.strokeStyle = ring;
  c.lineWidth = h * 0.06;
  c.beginPath();
  c.arc(0, 0, h * 0.965, 0, 7);
  c.stroke();
  return canvas;
}

/** The landing: a lamp overhead, the neighbours' door, the banister going down. */
function paintHall(c: Ctx, rng: () => number): void {
  const wall = c.createRadialGradient(200, 60, 20, 200, 160, 260);
  wall.addColorStop(0, "#d8c998");
  wall.addColorStop(0.4, "#9f9068");
  wall.addColorStop(1, "#3f372a");
  c.fillStyle = wall;
  c.fillRect(0, 0, FLAT, FLAT);
  c.fillStyle = "rgba(28,58,46,0.86)";
  c.fillRect(0, 232, FLAT, 92);
  c.fillStyle = "#59472c";
  c.fillRect(0, 226, FLAT, 9);
  c.fillRect(0, 316, FLAT, 12);
  // Floor: small worn tiles running away.
  const floor = c.createLinearGradient(0, 326, 0, FLAT);
  floor.addColorStop(0, "#4b3a2a");
  floor.addColorStop(1, "#8d7350");
  c.fillStyle = floor;
  c.fillRect(0, 326, FLAT, 74);
  c.strokeStyle = "rgba(30,18,10,0.45)";
  c.lineWidth = 1.4;
  for (let i = -9; i <= 9; i++) {
    c.beginPath();
    c.moveTo(200 + i * 22, 327);
    c.lineTo(200 + i * 62, FLAT);
    c.stroke();
  }
  for (const y of [334, 345, 361, 382]) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(FLAT, y);
    c.stroke();
  }
  // Their door.
  c.fillStyle = "#4a3521";
  c.fillRect(126, 62, 148, 264);
  const door = c.createLinearGradient(134, 70, 266, 320);
  door.addColorStop(0, "#c9bd9c");
  door.addColorStop(0.5, "#a4966f");
  door.addColorStop(1, "#6f6347");
  c.fillStyle = door;
  c.fillRect(135, 71, 130, 255);
  c.strokeStyle = "rgba(62,48,26,0.75)";
  c.lineWidth = 2.4;
  for (const [x, y, w, h] of [[146, 84, 48, 92], [206, 84, 48, 92], [146, 194, 48, 116], [206, 194, 48, 116]] as const) {
    c.strokeRect(x, y, w, h);
    c.fillStyle = "rgba(255,244,206,0.13)";
    c.fillRect(x + 2, y + h - 4, w - 4, 3);
  }
  c.fillStyle = "#c59b4c";
  c.beginPath();
  c.arc(143, 214, 5.5, 0, 7);
  c.fill();
  // Banister, near and dark, on the left.
  c.strokeStyle = "#2a1a10";
  c.lineWidth = 9;
  c.beginPath();
  c.moveTo(-10, 170);
  c.lineTo(92, 236);
  c.stroke();
  c.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.moveTo(6 + i * 16, 182 + i * 10.4);
    c.lineTo(6 + i * 16, 330);
    c.stroke();
  }
  c.fillStyle = "#33200f";
  c.fillRect(88, 208, 13, 124);
  const lamp = c.createRadialGradient(200, 22, 2, 200, 22, 120);
  lamp.addColorStop(0, "rgba(255,244,206,0.95)");
  lamp.addColorStop(0.16, "rgba(255,232,170,0.6)");
  lamp.addColorStop(1, "rgba(255,220,150,0)");
  c.fillStyle = lamp;
  c.fillRect(60, 0, 280, 150);
  grain(c, rng);
}

/** The turn of the stairs, where couches end. */
function paintStairs(c: Ctx, rng: () => number): void {
  const wall = c.createRadialGradient(150, 50, 20, 200, 180, 280);
  wall.addColorStop(0, "#cdbd8e");
  wall.addColorStop(0.45, "#8d7f5b");
  wall.addColorStop(1, "#342d22");
  c.fillStyle = wall;
  c.fillRect(0, 0, FLAT, FLAT);
  // Steps climbing from the lower left to the upper right.
  for (let i = 0; i < 9; i++) {
    const [x, y] = [18 + i * 44, 372 - i * 31];
    c.fillStyle = "#6d5334";
    c.fillRect(x, y, 440, 8);
    const riser = c.createLinearGradient(0, y + 8, 0, y + 40);
    riser.addColorStop(0, "#2b2014");
    riser.addColorStop(1, "#4a3a26");
    c.fillStyle = riser;
    c.fillRect(x + 5, y + 8, 440, 260);
  }
  // Far wall's dado following the steps.
  c.strokeStyle = "#4c3b22";
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(10, 292);
  c.lineTo(400, 18);
  c.stroke();
  // Banister in front of the wall, broken by nothing yet.
  c.strokeStyle = "#2c1b0f";
  c.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    c.beginPath();
    c.moveTo(-6 + i * 19, 262 - i * 13.4);
    c.lineTo(-6 + i * 19, 402 - i * 13.4);
    c.stroke();
  }
  c.strokeStyle = "#3b2414";
  c.lineWidth = 11;
  c.beginPath();
  c.moveTo(-14, 268);
  c.lineTo(214, 107);
  c.stroke();
  c.strokeStyle = "rgba(220,176,112,0.4)";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-14, 264);
  c.lineTo(214, 103);
  c.stroke();
  grain(c, rng);
}

function grain(c: Ctx, rng: () => number): void {
  for (let i = 0; i < 1400; i++) {
    c.fillStyle = rng() < 0.5 ? `rgba(20,12,6,${0.05 + 0.1 * rng()})` : `rgba(255,240,206,${0.03 + 0.06 * rng()})`;
    c.fillRect(FLAT * rng(), FLAT * rng(), 1 + 3 * rng(), 1 + 2 * rng());
  }
}
