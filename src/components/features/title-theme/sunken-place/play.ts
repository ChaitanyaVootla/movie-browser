/**
 * The game, without any drawing: the hand turns the spoon, the spoon turns the tea, every turn sinks him deeper, and when nobody stirs
 * he rises. A tap (two strikes on the rim) and the invitation are short scripts that move the same spoon. From the second time down, a
 * camera flash at the bottom throws everything back at once. Pure; stepped by the runner.
 */
export interface Play {
  /** The spoon: where it leans on the rim, its speed (rad/s), how far it is lifted for a strike. */
  angle: number;
  speed: number;
  cocked: number;
  /** 0 = it leans on the rim, 1 = held up while it stirs; and which of the two it is on its way to. */
  held: number;
  holding: number;
  /** Where the hand wants it (unwound: may be more than one turn away); null = nobody. */
  hand: number | null;
  /** The tea: how fast it goes, 0..1; how far its streaks are wound up (signed) and turned. */
  whirl: number;
  wind: number;
  turned: number;
  /** How far down he has been stirred, 0..1, and where he is (it follows heavily). */
  sink: number;
  depth: number;
  fall: number;
  /** Seconds without stirring; at the bottom; since the last strike on the rim and since the flash (-1 = none). */
  idle: number;
  bottom: number;
  ring: number;
  flash: number;
  script: { kind: "tap" | "call"; t: number; from: number; strength: number; way: number } | null;
  /** How often he has been at the bottom, and whether this time counts already. */
  downs: number;
  counted: boolean;
}

/** It comes to rest at the back of the cup, left or right of the middle: there its handle stands clear against the dark. */
export const REST_ANGLE = -2.05;
const OTHER_REST = -0.95;
/** Turns of the spoon to the bottom. */
export const TURNS = 3.6;
/** After the flash the hand is not listened to for so long (s). */
const STUNNED = 1.1;
const REST_WHIRL = 0.14;
export const STRIKES = [0.17, 0.43] as const;
const TAP = { fall: 0.6, bottom: 2.75, rise: 3.55, end: 4.5 };
const CALL = { end: 1.9 };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export const newPlay = (): Play => ({ angle: REST_ANGLE, speed: 0, cocked: 0, held: 0, holding: 0, hand: null, whirl: REST_WHIRL, wind: 1.6, turned: 0, sink: 0, depth: 0, fall: 0, idle: 9, bottom: 0, ring: -1, flash: -1, script: null, downs: 0, counted: false });

export const stunned = (p: Play): boolean => p.flash >= 0 && p.flash < STUNNED;
/** Anything that has to be drawn at full rate. */
export const busy = (p: Play): boolean => p.script !== null || p.depth > 0.0015 || p.sink > 0 || Math.abs(p.speed) > 0.03 || Math.abs(p.held - p.holding) > 0.01 || (p.hand !== null && Math.abs(p.hand - p.angle) > 0.02) || (p.ring >= 0 && p.ring < 1.4) || (p.flash >= 0 && p.flash < 1.6) || p.whirl > REST_WHIRL + 0.05;

/** The hand is at `angle` round the cup: the spoon goes there the short way. */
export function point(p: Play, angle: number): void {
  const from = p.hand ?? p.angle;
  const turn = Math.PI * 2;
  p.hand = from + ((((angle - from + Math.PI) % turn) + turn) % turn) - Math.PI;
}
export function letGo(p: Play): void {
  p.hand = null;
}

/** Two strikes on the rim and the whole way down and up. False while one runs or he is down already. */
export function strike(p: Play): boolean {
  if (stunned(p) || p.script?.kind === "tap" || p.depth > 0.35) return false;
  p.script = { kind: "tap", t: 0, from: p.sink, strength: 1, way: 1 };
  p.hand = null;
  return true;
}
/** The spoon scrapes a quarter turn by itself and the picture gives way a little. */
export function call(p: Play, strength: number): boolean {
  if (busy(p) || p.hand !== null) return false;
  const place = Math.atan2(Math.sin(p.angle), Math.cos(p.angle));
  p.script = { kind: "call", t: 0, from: 0, strength, way: place < (REST_ANGLE + OTHER_REST) / 2 ? 1 : -1 };
  return true;
}

/** How fast the spoon goes by itself in a script (rad/s): the call sticks and slips, the tap winds up and runs out. */
function pace(kind: "tap" | "call", t: number): number {
  if (kind === "tap") return 7.4 * smooth(TAP.fall, TAP.fall + 0.9, t) * (1 - smooth(TAP.rise - 0.7, TAP.rise + 0.5, t));
  const slip = 0.35 + 0.65 * smooth(-0.3, 0.7, Math.sin(t * 19));
  return 2.3 * slip * smooth(0, 0.18, t) * (1 - smooth(0.85, 1.15, t));
}

function runScript(p: Play, dt: number): void {
  const s = p.script;
  if (!s) return;
  const before = s.t;
  s.t += dt;
  if (s.kind === "call") {
    p.sink = 0.085 * s.strength * smooth(0.1, 0.9, s.t) * (1 - smooth(1.0, 1.55, s.t));
    if (s.t > CALL.end) p.script = null;
    return;
  }
  for (const at of STRIKES) if (before < at && s.t >= at) p.ring = 0;
  // Lifted, then dropped on the rim: up slowly, down fast.
  const [a, b] = STRIKES;
  p.cocked = 0.2 * (s.t < a ? smooth(0, a * 0.7, s.t) * (1 - smooth(a * 0.78, a, s.t)) : 0.8 * smooth(a + 0.02, a + (b - a) * 0.65, s.t) * (1 - smooth(b - 0.05, b, s.t)));
  p.sink = Math.max(s.from * (1 - smooth(TAP.rise, TAP.rise + 0.5, s.t)), smooth(TAP.fall, TAP.bottom, s.t) * (1 - smooth(TAP.rise, TAP.rise + 0.55, s.t)));
  if (s.t > TAP.end) p.script = null;
}

/** One step. Returns true in the step in which the flash goes off. */
export function step(p: Play, dt: number): boolean {
  if (p.ring >= 0) p.ring = p.ring > 3 ? -1 : p.ring + dt;
  if (p.flash >= 0) p.flash = p.flash > 6 ? -1 : p.flash + dt;
  if (stunned(p)) p.hand = null;
  // A hand that stirs takes the spoon out of any script.
  if (p.script && p.hand !== null && Math.abs(p.hand - p.angle) > 0.5) {
    p.script = null;
    p.cocked = 0;
  }
  runScript(p, dt);
  const own = p.script ? p.script.way * pace(p.script.kind, p.script.t) : 0;
  const before = p.angle;
  if (p.hand !== null) {
    // The tea holds against it: quick to start, never stiff. Small steps keep the spring calm at low frame rates.
    const n = Math.max(1, Math.ceil(dt / 0.012));
    for (let i = 0; i < n; i++) {
      const h = dt / n;
      p.speed += ((p.hand - p.angle) * 170 - p.speed * 21) * h;
      p.speed = Math.max(-19, Math.min(19, p.speed));
      p.angle += p.speed * h;
    }
  } else {
    p.speed += (own - p.speed) * (1 - Math.exp(-dt * (own ? 14 : 4)));
    // Nobody holds it: it runs on with the tea and comes to lean at the back.
    if (!own && p.held < 0.9 && Math.abs(p.speed) < 3) {
      const turn = Math.PI * 2;
      const near = (to: number) => to + Math.round((p.angle - to) / turn) * turn;
      const [a, b] = [near(REST_ANGLE), near(OTHER_REST)];
      const home = Math.abs(a - p.angle) < Math.abs(b - p.angle) ? a : b;
      p.speed += (home - p.angle) * 9 * dt - p.speed * 3 * dt;
    }
    p.angle += p.speed * dt;
  }
  const stirred = p.script?.kind === "call" ? 0 : p.hand !== null || (p.script && p.script.t > TAP.fall - 0.08 && p.script.t < TAP.rise + 0.3) ? smooth(0.6, 3, Math.abs(p.speed)) : 0;
  // In front it never leans: it would point at us.
  p.holding = Math.max(stirred, smooth(-0.35, 0.3, Math.sin(p.angle)));
  p.held += (p.holding - p.held) * (1 - Math.exp(-dt * (p.holding > p.held ? 11 : 3.5)));
  const way = Math.abs(p.angle - before);
  if (!p.script) {
    if (p.hand !== null && way / Math.max(dt, 1e-4) > 1.1) {
      p.idle = 0;
      p.sink = Math.min(1, p.sink + way / (Math.PI * 2 * TURNS));
    } else p.idle += dt;
    // He hangs a moment, then goes up faster and faster.
    if (p.idle > 0.3) p.sink = Math.max(0, p.sink - dt * Math.min(1.5, 0.25 + (p.idle - 0.3) * 2.2));
  }
  // Heavy: a critically damped follower; upwards he is lighter.
  const w = p.sink > p.depth ? 4.2 : 6.5;
  const n = Math.max(1, Math.ceil(dt / 0.016));
  for (let i = 0; i < n; i++) {
    const h = dt / n;
    p.fall += ((p.sink - p.depth) * w * w - 2 * w * p.fall) * h;
    p.depth = Math.max(0, p.depth + p.fall * h);
  }
  if (p.sink === 0 && p.depth < 0.0012 && Math.abs(p.fall) < 0.01) {
    p.depth = 0;
    p.fall = 0;
  }

  const want = Math.max(REST_WHIRL, Math.min(1, Math.abs(p.speed) / 7.5));
  p.whirl += (want - p.whirl) * (1 - Math.exp(-dt * (want > p.whirl ? 2.6 : 0.9)));
  const sense = p.speed < -0.8 ? -1 : p.speed > 0.8 ? 1 : Math.sign(p.wind) || 1;
  p.wind += (sense * (1.2 + 3.4 * p.whirl) - p.wind) * (1 - Math.exp(-dt * 1.6));
  p.turned += dt * sense * (0.22 + 5.2 * Math.max(0, p.whirl - REST_WHIRL));

  p.bottom = p.depth > 0.93 ? p.bottom + dt : 0;
  if (p.bottom > 0 && !p.counted) {
    p.counted = true;
    p.downs++;
  }
  if (p.depth < 0.3) p.counted = false;
  if (p.bottom > 0.5 && p.downs > 1) {
    p.flash = 0;
    p.script = null;
    p.hand = null;
    p.cocked = 0;
    p.sink = p.depth = p.fall = p.bottom = 0;
    p.idle = 9;
    return true;
  }
  return false;
}

/** How deep the eye of the whirl is, 0..1. */
export const eyeOf = (p: Play): number => clamp01(smooth(0.3, 1, p.whirl) * 0.75 + p.depth * 0.45);
/** The white of the flash, 0..1: there at once, gone in a third of a second. */
export const flashNow = (p: Play): number => (p.flash < 0 ? 0 : p.flash < 0.07 ? 1 : Math.exp(-(p.flash - 0.07) * 9));
/** The knock of a strike or of the letters landing, -1..1. */
export function knock(p: Play): number {
  const hit = p.ring < 0 ? 0 : Math.exp(-p.ring * 16) * Math.sin(p.ring * 95);
  const land = LANDINGS.reduce((sum, at) => (p.flash > at ? sum + Math.exp(-(p.flash - at) * 11) * Math.sin((p.flash - at) * 70) * 2.6 : sum), 0);
  return hit + land;
}
/** After the flash the two words come down one after the other (s). */
export const LANDINGS = [0.3, 0.52] as const;
