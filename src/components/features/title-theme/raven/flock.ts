/** The third eye opens: ravens burst out from behind the throne, past us. Their ways and poses; pure but for the rigs. */
import { clamp, lerp } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import { seenAt, type Stage } from "./layout";
import { TALL } from "./blades";
import { fromPicture } from "../kit/picture";
import { beat } from "./motion";
import { standing } from "./pose";
import { buildRig, createRig, type Rig } from "./rig";
import { basis, type Basis } from "./vec";

/** Wing positions shared by all of them: each is posed and sent to the GPU once a frame at most. */
const PHASES = 10;
export const FLOCK_MS = 3000;

export interface FlockBird {
  phase: number;
  x: number;
  y: number;
  z: number;
  unit: number;
  turn: Basis;
  dim: number;
}

export interface Flock {
  start: (now: number, s: Stage) => void;
  flying: (now: number) => boolean;
  /** Everyone in the air now, sorted by wing position. */
  birds: (now: number) => readonly FlockBird[];
  rig: (phase: number) => Rig;
}

interface Way {
  t0: number;
  ms: number;
  from: readonly [number, number, number];
  mid: readonly [number, number, number];
  to: readonly [number, number, number];
  rate: number;
  shift: number;
  unit: number;
  glide: number;
}

/** A bird in the air with nothing but its wings moving: along +x, level. */
function posed(phase: number): Rig {
  const p = standing(0);
  const w = beat(phase, 0.86);
  p.left = { ...w };
  p.right = { ...w };
  p.pitch = 0.1;
  [p.x, p.y, p.z] = [0, 0.02 * Math.sin(phase * Math.PI * 2), 0];
  [p.hx, p.hy, p.hz] = [0.45, 0.08, 0];
  p.ruffle = -1;
  p.hpitch = -0.04;
  p.tailFan = 0.3;
  [p.lx, p.ly, p.lz, p.rx, p.ry, p.rz] = [-0.3, -0.1, -0.05, -0.3, -0.1, 0.05];
  p.claw = 1.2;
  p.grip = 1;
  const rig = createRig();
  buildRig(p, rig);
  return rig;
}

export function createFlock(rng: Rng): Flock {
  let rigs: Rig[] | null = null;
  let ways: Way[] = [];
  let began = -1e9;
  const out: FlockBird[] = [];
  const place = (w: Way, k: number): readonly [number, number, number] => {
    const [a, b, c] = [(1 - k) * (1 - k), 2 * k * (1 - k), k * k];
    return [0, 1, 2].map((i) => a * w.from[i] + b * w.mid[i] + c * w.to[i]) as unknown as readonly [number, number, number];
  };
  return {
    start: (now, s) => {
      rigs ??= Array.from({ length: PHASES }, (_, i) => posed((i + 0.5) / PHASES));
      began = now;
      const at = (px: number, py: number) => (s.view ? fromPicture(s.view, px, py) : { x: s.width * (0.3 + 0.5 * (px / 1280)), y: s.height * 0.7 * (py / 400) });
      const count = s.phone ? 18 : 28;
      ways = Array.from({ length: count }, (_, i): Way => {
        const lane = (i + rng()) / count;
        const seen = at(lerp(TALL.left - 40, TALL.right + 40, lane), between(rng, 250, 390));
        const from = seenAt(s, seen.x, seen.y, between(rng, -460, -300));
        // Out like a fan: the outer ones to the sides, the middle ones over our heads.
        const side = (lane - 0.5) * 2 + between(rng, -0.35, 0.35);
        const over = seenAt(s, seen.x + side * s.width * 0.14, between(rng, -0.08, i % 3 ? 0.3 : 0.5) * s.height, between(rng, 0, 200));
        const end = seenAt(s, clamp(seen.x + side * s.width * between(rng, 0.4, 0.85), -s.width * 0.2, s.width * 1.2), (i % 3 ? between(rng, -0.7, 0.15) : between(rng, 0, 0.45)) * s.height - Math.max(0, 1 - Math.abs(side)) * s.height * 0.4, s.phone ? between(rng, 480, 720) : between(rng, 600, 880));
        return { t0: 60 + 900 * ((i * 0.618) % 1) + between(rng, 0, 160), ms: between(rng, 1250, 1850), from: [from.x, from.y, from.z], mid: [over.x, over.y, over.z], to: [end.x, end.y, end.z], rate: between(rng, 3.6, 4.6), shift: rng(), unit: s.unit * between(rng, 0.78, 1.02) * (s.phone ? 0.8 : 1), glide: rng() };
      });
    },
    flying: (now) => now - began < FLOCK_MS,
    birds: (now) => {
      out.length = 0;
      for (const w of ways) {
        const t = now - began - w.t0;
        if (t < 0 || t > w.ms) continue;
        const k = (t / w.ms) ** 1.25;
        const p = place(w, k);
        const q = place(w, Math.min(1, k + 0.02));
        const [dx, dy, dz] = [q[0] - p[0], p[1] - q[1], q[2] - p[2]];
        const yaw = Math.atan2(-dz, dx);
        const phase = Math.floor(((t / 1000) * w.rate + w.shift) * PHASES) % PHASES;
        out.push({ phase, x: p[0], y: p[1], z: p[2], unit: w.unit, turn: basis(yaw, Math.atan2(dy, Math.hypot(dx, dz)), (w.glide - 0.5) * 0.9 * Math.sin(k * Math.PI)), dim: lerp(0.9, 2, k) });
      }
      ways = ways.filter((w) => now - began - w.t0 <= w.ms);
      return out.sort((a, b) => a.phase - b.phase);
    },
    rig: (phase) => (rigs as Rig[])[phase],
  };
}
