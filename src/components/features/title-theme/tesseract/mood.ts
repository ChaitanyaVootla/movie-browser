/** What the block feels: how fast its time runs, its charge, cracks of light, rings of cold air, and the opening. Pure. */
import { smoothstep } from "../kit/geometry";
import { INNER } from "./four";
import type { Vec3 } from "./spin";

export interface Bolt {
  /** Where it was struck (the block's own space), the plane the crack runs in, its age and strength. */
  at: Vec3;
  plane: Vec3;
  age: number;
  power: number;
}
export interface Ring {
  x: number;
  y: number;
  age: number;
  power: number;
}
export interface Mood {
  /** The time inside: clouds, threads, what circles it. It slows to a stop. */
  clock: number;
  tempo: number;
  /** Seconds it still runs at full pace. */
  awake: number;
  charge: number;
  charging: boolean;
  glow: number;
  kick: number;
  frost: number;
  chill: number;
  bolts: Bolt[];
  rings: Ring[];
  goes: number;
  /** Seconds since it began to open, or null. */
  open: number | null;
  folded: boolean;
  /** Seconds since its light began to swell, or null. */
  swell: number | null;
  /** Seconds to its next own move, and how many it made. */
  next: number;
  moves: number;
}

export const createMood = (): Mood => ({ clock: 0, tempo: 0, awake: 0, charge: 0, charging: false, glow: 0.92, kick: 0, frost: 0, chill: 0, bolts: [], rings: [], goes: 0, open: null, folded: false, swell: null, next: 0, moves: 0 });

export const OPENING = 4.7;
/** How long one swell of its light takes. */
export const SWELL = 2.1;
export const BOLT_LIFE = 1.5;
export const RING_LIFE = 1.15;
const FOLD = 3.75;
/** 0..1: one slow breath of light. */
export const swellOf = (m: Pick<Mood, "swell">): number => (m.swell === null ? 0 : Math.sin((Math.PI * Math.min(m.swell, SWELL)) / SWELL) ** 2);

export const wakeMood = (m: Mood, seconds: number): void => {
  m.awake = Math.max(m.awake, seconds);
};
export function strike(m: Mood, at: Vec3, plane: Vec3, power: number): void {
  m.bolts = [...m.bolts.slice(-1), { at, plane, age: 0, power }];
  m.kick = Math.min(1, m.kick + 0.45 * power);
}
/** Not more than two rings a second, however fast one taps. */
export function ring(m: Mood, x: number, y: number, power: number): boolean {
  if (m.rings.some((r) => r.age < 0.55)) return false;
  m.rings = [...m.rings.slice(-1), { x, y, age: 0, power }];
  return true;
}

export interface Unfolding {
  /** 0 the glass block, 1 the open figure; how much of either is drawn. */
  open: number;
  solid: number;
  panes: number;
  grow: number;
  /** 0..1: how far space stands open over the whole dark side. */
  wide: number;
  xw: number;
  yw: number;
  /** The second figure: how big against the first (it slides out through it and back). */
  twin: number;
}
const CLOSED: Unfolding = { open: 0, solid: 1, panes: 0, grow: 0, wide: 0, xw: 0, yw: 0, twin: INNER };
/** Its turns end on quarter turns, where a cube in four dimensions looks as it did: so it can fold back without a jump. */
export function unfolding(m: Pick<Mood, "open">): Unfolding {
  const t = m.open;
  if (t === null) return CLOSED;
  const open = smoothstep(0.2, 0.75, t) * (1 - smoothstep(FOLD - 0.45, FOLD + 0.2, t));
  const inside = smoothstep(0.7, 3.4, t);
  return {
    open,
    panes: smoothstep(0.02, 0.4, open),
    solid: 1 - smoothstep(0.25, 0.8, open),
    grow: smoothstep(0.25, 1.2, t) * (1 - smoothstep(2.9, FOLD, t)),
    wide: smoothstep(0.25, 1.05, t) ** 1.4 * (1 - smoothstep(FOLD - 0.65, FOLD + 0.05, t) ** 1.6),
    xw: Math.PI * 2 * smoothstep(0.35, 3.6, t),
    yw: Math.PI * smoothstep(1.1, 3.4, t),
    twin: INNER * (1.2 / INNER) ** (Math.sin(Math.PI * inside) ** 2),
  };
}

/** One step. Returns true while anything of it still changes. `folds` is called when it closes. */
export function stepMood(m: Mood, dt: number, folds: () => void): boolean {
  m.awake = Math.max(0, m.awake - dt);
  const run = m.awake > 0 || m.open !== null || m.charging;
  m.tempo += ((run ? 1 : 0) - m.tempo) * (1 - Math.exp(-dt * (run ? 3.2 : 1.5)));
  if (!run && m.tempo < 0.03) m.tempo = 0;
  m.clock += dt * m.tempo * (1 + 1.6 * m.charge);
  m.charge = m.charging ? Math.min(1, m.charge + dt / 1.5) : Math.max(0, m.charge - dt / 0.45);
  m.kick = Math.max(0, m.kick - dt * 0.75);
  if (m.swell !== null && (m.swell += dt) >= SWELL) m.swell = null;
  m.chill += ((m.frost > 0 ? 1 : 0) - m.chill) * (1 - Math.exp(-dt * (m.frost > 0 ? 3 : 0.7)));
  m.frost = Math.max(0, m.frost - dt);
  for (const b of m.bolts) b.age += dt;
  for (const r of m.rings) r.age += dt;
  m.bolts = m.bolts.filter((b) => b.age < BOLT_LIFE);
  m.rings = m.rings.filter((r) => r.age < RING_LIFE);
  let dark = 0;
  if (m.open !== null) {
    m.open += dt;
    dark = smoothstep(0, 0.3, m.open) * (1 - smoothstep(0.4, 1, m.open)) * 0.35;
    if (m.open > FOLD && !m.folded) {
      m.folded = true;
      m.kick = 1;
      folds();
    }
    if (m.open > OPENING) {
      m.open = null;
    }
  }
  const to = 0.9 + 0.14 * m.tempo + 0.34 * m.charge + 0.26 * m.kick + 0.42 * swellOf(m) - dark;
  m.glow += (to - m.glow) * (1 - Math.exp(-dt * 6));
  return run || m.tempo > 0 || m.charge > 0 || m.kick > 0 || m.swell !== null || m.bolts.length > 0 || m.rings.length > 0 || Math.abs(to - m.glow) > 0.004 || m.chill > 0.01;
}

export function beginOpening(m: Mood): void {
  if (m.open !== null) return;
  Object.assign(m, { open: 0, folded: false });
}
