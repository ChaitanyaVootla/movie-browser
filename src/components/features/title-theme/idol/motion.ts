/**
 * The idol's motion: sitting, lifted off its plate (which sinks, grinding, a
 * finger's width), held, set back down (the plate comes up again). And the
 * dust that falls from the roof while the trap moves. Pure: a state and a step.
 */

export type IdolPhase = "seated" | "lift" | "held" | "lower";

export interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Size, in idol heights; pebbles are the big ones. */
  r: number;
  life: number;
  /** 0 = sand grain, 1 = pebble, 2 = a drifting puff. */
  kind: 0 | 1 | 2;
}

export interface Idol {
  phase: IdolPhase;
  t: number;
  /** How high it is off the plate, in idol heights (0 = seated). */
  lift: number;
  /** Its lean, radians, and its small bob while held. */
  tilt: number;
  /** How far the plate has sunk, in idol heights (0..SINK). */
  sink: number;
  /** A shake of the whole thing, px-free (-1..1), decaying. */
  shake: number;
  /** Seconds of dust still to come, and the streams' places (-1..1 across the prop). */
  dustFor: number;
  streams: number[];
  grains: Grain[];
  /** Where the pointer pulls it while held (-1..1). */
  lean: number;
}

/** How far the plate sinks, how high the idol is held (idol heights). */
export const SINK = 0.13;
export const HELD = 0.56;
const LIFT_TIME = 0.85;
const HOLD_TIME = 3.4;
const LOWER_TIME = 1.0;

export function createIdol(): Idol {
  return { phase: "seated", t: 0, lift: 0, tilt: 0, sink: 0, shake: 0, dustFor: 0, streams: [], grains: [], lean: 0 };
}

/** A click: lift it (when seated) or put it back (when held). False while it is on its way. */
export function grab(idol: Idol, rand: () => number): boolean {
  if (idol.phase === "seated") {
    idol.phase = "lift";
    idol.t = 0;
    idol.dustFor = 2.6;
    idol.streams = [rand() * 0.9 - 0.45, -0.25 - rand() * 0.6, 0.25 + rand() * 0.6];
    return true;
  }
  if (idol.phase === "held" && idol.t > 0.25) {
    idol.phase = "lower";
    idol.t = 0;
    return true;
  }
  return false;
}

/** A tremor (scroll): a little dust, a little shake. */
export function tremor(idol: Idol, rand: () => number, strength: number): void {
  idol.shake = Math.max(idol.shake, Math.min(1, strength) * 0.6);
  if (idol.dustFor < 0.5) {
    idol.dustFor = 0.5 + 0.5 * Math.min(1, strength);
    idol.streams = [rand() * 1.8 - 0.9];
  }
}

const easeOut = (k: number) => 1 - (1 - k) * (1 - k) * (1 - k);
const easeInOut = (k: number) => k * k * (3 - 2 * k);

/** The plate's way down: it sticks and slips, three short drops. */
export function sinkAt(k: number): number {
  const c = Math.max(0, Math.min(1, k));
  const steps = 3;
  const i = Math.min(steps - 1, Math.floor(c * steps));
  const f = c * steps - i;
  // Each step: a wait, then a quick slide.
  return (i + easeInOut(Math.max(0, (f - 0.35) / 0.65))) / steps;
}

/**
 * Advances the idol. `spread` = the dust's width in idol heights, `drop` = how far the roof
 * is above the pedestal's top (idol heights), `amount` = the dust knob. False once all is still.
 */
export function stepIdol(idol: Idol, dt: number, rand: () => number, spread: number, drop: number, amount: number): boolean {
  idol.t += dt;
  const before = idol.sink;
  switch (idol.phase) {
    case "seated":
      idol.lift = 0;
      idol.tilt *= 1 - Math.min(1, dt * 8);
      break;
    case "lift": {
      const k = Math.min(1, idol.t / LIFT_TIME);
      idol.lift = HELD * easeOut(k);
      // Weighed in the hand: it tips a little as it comes away.
      idol.tilt = 0.07 * Math.sin(k * Math.PI) + idol.lean * 0.05 * k;
      // The plate waits a beat, then goes down in jerks.
      idol.sink = SINK * sinkAt((idol.t - 0.3) / 1.15);
      if (k >= 1 && idol.t >= 1.45) {
        idol.phase = "held";
        idol.t = 0;
        idol.sink = SINK;
      }
      break;
    }
    case "held":
      idol.lift = HELD + 0.018 * Math.sin(idol.t * 2.1);
      idol.tilt += (idol.lean * 0.09 + 0.02 * Math.sin(idol.t * 1.3) - idol.tilt) * Math.min(1, dt * 4);
      if (idol.t >= HOLD_TIME) {
        idol.phase = "lower";
        idol.t = 0;
      }
      break;
    case "lower": {
      const k = Math.min(1, idol.t / LOWER_TIME);
      idol.lift = HELD * (1 - easeInOut(k));
      idol.tilt *= 1 - Math.min(1, dt * 5);
      // Its weight comes back on: the plate rises with it over the last part.
      idol.sink = SINK * (1 - easeInOut(Math.max(0, (k - 0.55) / 0.45)));
      if (k >= 1) {
        idol.phase = "seated";
        idol.t = 0;
        idol.lift = 0;
        idol.sink = 0;
        idol.shake = Math.max(idol.shake, 0.35);
      }
      break;
    }
  }
  // Stone moving on stone shakes everything a little.
  if (Math.abs(idol.sink - before) > 1e-5) idol.shake = Math.max(idol.shake, 0.8);
  idol.shake *= Math.exp(-dt * 5);
  if (idol.shake < 0.01) idol.shake = 0;

  // Dust from the roof: thin streams of sand, now and then a pebble, a puff where it lands.
  if (idol.dustFor > 0) {
    idol.dustFor -= dt;
    const rate = 95 * amount * Math.min(1, idol.dustFor + 0.25);
    for (const sx of idol.streams) {
      let n = rate * dt * (0.6 + rand() * 0.8);
      while (n > 0 && idol.grains.length < 260) {
        if (n < 1 && rand() > n) break;
        n--;
        const pebble = rand() < 0.035;
        idol.grains.push({
          // A stream wanders as the crack it comes from shifts; a quarter of the grains fall wide of it.
          x: (sx + 0.05 * Math.sin(idol.t * 3.1 + sx * 9) + (rand() - 0.5) * (rand() < 0.25 ? 0.34 : 0.1)) * spread * 0.5,
          y: -drop + rand() * 0.2,
          vx: (rand() - 0.5) * 0.4,
          vy: 0.6 + rand() * 1.4,
          r: pebble ? 0.014 + rand() * 0.014 : 0.004 + rand() * 0.006,
          life: 3,
          kind: pebble ? 1 : 0,
        });
      }
    }
  }
  for (let i = idol.grains.length - 1; i >= 0; i--) {
    const g = idol.grains[i];
    if (g.kind === 2) {
      // A puff: it spreads and thins.
      g.life -= dt * 1.4;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.vx *= 1 - dt * 2;
      g.vy *= 1 - dt * 2;
      g.r += dt * 0.09;
    } else {
      g.vy += (g.kind === 1 ? 7.5 : 6 - g.vy * 0.55) * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      // It lands on the pedestal's top (or falls past its sides).
      const onTop = Math.abs(g.x) < 0.6;
      if (g.y >= (onTop ? 0 : 1.2)) {
        if (onTop && rand() < (g.kind === 1 ? 1 : 0.22) && idol.grains.length < 300) {
          idol.grains.push({ x: g.x, y: -0.01, vx: (rand() - 0.5) * 0.5, vy: -0.1 - rand() * 0.2, r: 0.03 + rand() * 0.03, life: 1, kind: 2 });
        }
        g.life = 0;
      }
    }
    if (g.life <= 0) idol.grains.splice(i, 1);
  }
  return idol.phase !== "seated" || idol.shake > 0 || idol.dustFor > 0 || idol.grains.length > 0 || Math.abs(idol.tilt) > 0.002;
}
