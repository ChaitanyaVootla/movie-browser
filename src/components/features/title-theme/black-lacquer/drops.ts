/** What flies off (pure): thrown drops, the one that falls, the beads they leave. */
import { between, type Rng } from "../kit";

export interface Drop {
  x: number;
  y: number;
  /** Height over the wall, px. */
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  mode: "fly" | "fall" | "run" | "bead" | "sink";
  /** Seconds in this mode. */
  age: number;
  life: number;
  /** It lies on the yellow. */
  lit?: boolean;
  /** Where it bursts (fall) or lands (run). */
  goal: number;
}

export interface Ground {
  /** Lacquer here (true) or bare yellow. */
  wet: (x: number, y: number) => boolean;
  /** Nothing may land here. */
  taboo: (x: number, y: number) => boolean;
  /** One has come down: where, how big, on lacquer or not. */
  landed: (d: Drop, wet: boolean) => void;
}

const MOST = 110;
/** How long the big drop falls. */
export const FALL_S = 0.24;

export function createDrops(rng: Rng) {
  let drops: Drop[] = [];
  const add = (d: Partial<Drop> & Pick<Drop, "x" | "y" | "r" | "mode">) => {
    if (drops.length < MOST) drops.push({ z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, goal: 0, ...d });
  };
  return {
    get list(): readonly Drop[] {
      return drops;
    },
    get moving(): boolean {
      return drops.some((d) => d.mode !== "bead" || d.age < 0.6 || d.age > d.life);
    },
    /** Seconds until a bead has to do something. */
    get rest(): number {
      return drops.reduce((m, d) => (d.mode === "bead" ? Math.min(m, d.life - d.age) : 0), Infinity);
    },
    clear: () => void (drops = []),
    add,
    /** A fan of drops thrown on in a direction: a few fat slow ones, more small quick ones. */
    throwFan(x: number, y: number, dx: number, dy: number, speed: number, count: number, size: number, spread: number) {
      for (let i = 0; i < count; i++) {
        const k = rng();
        const a = (rng() + rng() - 1) * spread;
        const v = speed * (0.28 + 0.85 * k);
        const [c, s] = [Math.cos(a), Math.sin(a)];
        add({
          x: x + dx * between(rng, -10, 6), y: y + dy * between(rng, -10, 6), z: 2, r: size * (0.32 + 0.75 * (1 - k) * (0.4 + 0.6 * rng())), mode: "fly",
          vx: (dx * c - dy * s) * v, vy: (dx * s + dy * c) * v, vz: between(rng, 120, 260),
        });
      }
    },
    /** The sheet takes along what lies on it. */
    carry(by: number) {
      for (const d of drops) if (d.mode === "sink") d.y += by;
    },
    /** New lacquer comes over the beads on the yellow. */
    cover(wet: (x: number, y: number) => boolean) {
      for (const d of drops) if (d.mode === "bead" && wet(d.x, d.y)) Object.assign(d, { mode: "sink", lit: false, age: 0, life: 0.8 });
    },
    step(dt: number, ground: Ground) {
      for (const d of drops) {
        d.age += dt;
        if (d.mode === "fly") {
          const drag = Math.exp(-dt * 2.6);
          d.vx *= drag;
          d.vy = d.vy * drag + 420 * dt;
          d.vz -= 900 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.z += d.vz * dt;
          if (d.z <= 0 || ground.taboo(d.x, d.y)) {
            const lost = ground.taboo(d.x, d.y);
            const wet = !lost && ground.wet(d.x, d.y);
            d.z = d.vx = d.vy = d.vz = 0;
            d.mode = wet ? "sink" : "bead";
            d.age = 0;
            d.lit = !wet;
            d.life = lost ? -1 : wet ? 1.1 + d.r * 0.12 : between(rng, 4.5, 8);
            if (!lost) ground.landed(d, wet);
          }
        } else if (d.mode === "run") {
          d.vy += 1500 * dt;
          d.y += d.vy * dt;
          if (d.y >= d.goal) {
            d.life = -1;
            d.mode = "sink";
            ground.landed(d, true);
          }
        } else if (d.mode === "fall" && d.age >= FALL_S) {
          d.life = -1;
          d.mode = "sink";
        }
      }
      drops = drops.filter((d) => (d.mode === "bead" ? d.life > 0 && d.age < d.life + 0.9 : d.mode === "sink" ? d.age < d.life : d.y < 4000));
    },
  };
}
export type Drops = ReturnType<typeof createDrops>;

/** How a drop is drawn now: radius, drawn out, how domed, how strong; `up` moves its shadow away. */
export function looksOf(d: Drop): { r: number; long: number; angle: number; dome: number; strong: number; up: number } {
  if (d.mode === "fly") {
    const v = Math.hypot(d.vx, d.vy);
    return { r: d.r * (1 + d.z * 0.004), long: 1 + Math.min(1.9, v * 0.0022), angle: Math.atan2(d.vy, d.vx), dome: 1, strong: 1, up: d.z };
  }
  if (d.mode === "run") return { r: d.r, long: 1 + Math.min(1.1, d.vy * 0.0016), angle: Math.PI / 2, dome: 1, strong: 1, up: 7 };
  if (d.mode === "fall") {
    // Towards the wall, away from us.
    const k = 1 - Math.min(1, d.age / FALL_S);
    return { r: d.r * (1 + 1.5 * k), long: 1.05, angle: Math.PI / 2, dome: 1, strong: Math.max(0, Math.min(1, d.age * 30)), up: 130 * k };
  }
  if (d.mode === "sink") {
    const k = Math.min(1, d.age / Math.max(0.01, d.life));
    return { r: d.r * (1 + 0.5 * k), long: 1, angle: 0, dome: 0.62 * (1 - k) ** 1.3, strong: 1 - k * k, up: 0 };
  }
  // A bead: it spreads as it lands, stays, and dries up from its rim.
  const spread = 1 + 0.25 * Math.min(1, d.age * 9) + 0.18 * Math.exp(-d.age * 9) * Math.sin(d.age * 40);
  const gone = Math.max(0, Math.min(1, (d.age - d.life) / 0.9));
  return { r: d.r * spread * (1 - gone), long: 1, angle: 0, dome: 0.72, strong: 1, up: 0.6 };
}
