/** The life of the universe as pure numbers. Before the bang it depends on how far everything is pulled in; after it, on the seconds since. */
import { clamp, smoothstep } from "../kit";

/** From the moment it is let go: the rest falls in, then a beat of silence and dark. */
export const COLLAPSE_S = 0.2;
export const BEAT_S = 0.24;
export const FUSE_S = COLLAPSE_S + BEAT_S;
/** Held this long it cannot take more. */
export const FULL_S = 2;
/** A plain click pulls by itself for this long. */
export const TAP_PULL_S = 0.85;
export const TAP_POWER = 0.92;
/** The one it does alone, to show what it is. */
export const INVITE_POWER = 0.3;
const FALL_S = 1.55;
/** The title card: the show's own yellow glow behind the letters. */
const CARD_S = 2.1;
const SETTLE_S = 0.9;

export interface UniverseState {
  /** 0..1 how far things are pulled in. */
  pull: number;
  /** How dark the room is, 0..1. */
  dark: number;
  /** Seconds since the bang; -1 before it. */
  since: number;
  /** Size of the hot point, 1 = at rest, and how near it is to one white dot. */
  core: number;
  dot: number;
  /** Size of the orbits, 1 = at rest; 0 = not there. */
  orbit: number;
  /** How much faster the electrons run. */
  rush: number;
  /** The light of the explosion, 0..1. */
  flash: number;
  /** Radius of the shock front, share of the hero's width. */
  front: number;
  /** How far space is bent: towards the point (+) or away from it (-), and at the front. */
  lens: number;
  shock: number;
  gasSize: number;
  gas: number;
  /** 0 = white hot, 1 = cold violet. */
  cool: number;
  /** How far the stars have flown, share of the reach; how far they have spread out evenly. */
  spread: number;
  even: number;
  stars: number;
  galaxies: number;
  /** Light of the hot point on the letters and the room, 1 = at rest. */
  spill: number;
  /** The title card, 0..1, and its size. */
  card: number;
  cardSize: number;
  /** 1 = the canvas draws the back wall and the letters itself (they are bent). */
  own: number;
}
/** How dark it gets just before the bang. The small one that plays by itself must not black out the page. */
const darkest = (power: number) => 0.94 * Math.min(1, 0.3 + 0.77 * power);
const REST: UniverseState = { pull: 0, dark: 0, since: -1, core: 1, dot: 0, orbit: 1, rush: 0, flash: 0, front: 0, lens: 0, shock: 0, gasSize: 0, gas: 0, cool: 0, spread: 0, even: 0, stars: 0, galaxies: 0, spill: 1, card: 0, cardSize: 0, own: 0 };
export const atRest = (): UniverseState => ({ ...REST });

/** How big a bang a hold of `held` seconds earns. */
export const powerOf = (held: number): number => 0.7 + 0.6 * clamp(held / FULL_S, 0, 1);
/** How far things are in after `held` seconds: at once a little, then ever slower. */
export const pullAfter = (held: number): number => 1 - Math.exp(-held * 1.55);
/** Seconds the universe stays out. */
export const outSeconds = (power: number): number => 0.7 + 2.9 * power;
export const eventSeconds = (power: number, card: boolean): number => outSeconds(power) + FALL_S + (card ? CARD_S : 0) + SETTLE_S;

/** Being pulled in; `fall` 0..1 is the last of it, after it was let go. */
export function pulledAt(pull: number, fall = 0, power = 1): UniverseState {
  if (pull <= 0 && fall <= 0) return atRest();
  const p = Math.max(pull, fall);
  return {
    ...REST,
    pull: p,
    dark: 0.72 * smoothstep(0, 1, pull) * (1 - fall) + darkest(power) * fall,
    core: (1 + 0.32 * pull) * (1 - 0.9 * fall),
    dot: smoothstep(0.4, 1, fall),
    orbit: Math.max(0, (1 - 0.5 * pull) * (1 - fall * fall)),
    rush: pull * pull * 13,
    lens: 0.72 * pull + 0.3 * fall * (1 - fall) * 2 - 0.3 * fall * pull,
    spill: (1 + 0.75 * pull) * (1 - 0.97 * fall),
    own: smoothstep(0, 0.1, p),
  };
}

const inflate = (s: number, k: number) => 1 - Math.exp(-s * k);

/** After the bang. */
export function universeAt(since: number, power: number, card: boolean): UniverseState {
  const out = outSeconds(power);
  const end = eventSeconds(power, card);
  if (since >= end) return atRest();
  const fallen = clamp((since - out) / FALL_S, 0, 1);
  // Slow to turn round, then faster and faster: it falls.
  const back = 1 - fallen * fallen * (1.5 - 0.5 * fallen);
  const home = out + FALL_S;
  const born = smoothstep(end - SETTLE_S - 0.25, end, since);
  const c = card ? clamp((since - home + 0.1) / CARD_S, 0, 1) : 0;
  const size = Math.min(1.12, 0.3 + 0.77 * power);
  const settle = Math.exp(-since * 3.6);
  return {
    pull: 0,
    dark: Math.max(darkest(power) * (1 - smoothstep(0, 0.1, since)), (0.3 + 0.62 * Math.min(1, power)) * smoothstep(0.25, 1, since) * (1 - smoothstep(0.45, 1, fallen)), 0.45 * smoothstep(0, 0.2, c) * (1 - smoothstep(0.75, 1, c))),
    since,
    core: since < 0.5 ? 0.12 + 1.7 * power * smoothstep(0, 0.05, since) * (1 - smoothstep(0.1, 0.5, since)) : 0.35 * smoothstep(0.4, 0.95, fallen) + 0.65 * born,
    dot: Math.max(1 - smoothstep(0, 0.08, since), smoothstep(0.7, 1, fallen) * (1 - born)),
    orbit: born,
    rush: 9 * (1 - born) * fallen,
    flash: power * Math.exp(-since * 5.5),
    front: inflate(since, 1.9) * 1.15 * (0.5 + 0.5 * power),
    // The blow bends everything outwards; it swings back twice and is still.
    lens: -0.5 * power * settle * Math.cos(since * 12) * smoothstep(0, 0.05, since) + 0.5 * power * smoothstep(0.35, 0.92, fallen) * (1 - smoothstep(0.92, 1, fallen)),
    shock: power * Math.exp(-since * 1.5),
    gasSize: Math.max(0.02, size * (0.62 * inflate(since, 4.2) + 0.42 * inflate(since, 0.7)) * back),
    gas: smoothstep(0.06, 0.4, since) * (0.62 + 0.38 * Math.exp(-Math.max(0, since - 1.1) * 0.8)) * (1 - smoothstep(0.55, 1, fallen)),
    cool: smoothstep(0.12, 1.1, since),
    spread: Math.max(0.01, size * (0.5 * inflate(since, 2.6) + 0.55 * inflate(since, 0.6)) * back),
    even: smoothstep(0.1, 1.5, since),
    stars: smoothstep(0, 0.06, since) * (1 - smoothstep(0.86, 1, fallen)),
    galaxies: smoothstep(0.9, 1.9, since) * smoothstep(0.4, 0.7, power) * (1 - smoothstep(0.75, 1, fallen)),
    spill: 0.12 + 0.88 * Math.max(born, 0.5 * smoothstep(0.6, 1, fallen)),
    card: smoothstep(0, 0.16, c) * (1 - smoothstep(0.62, 1, c)),
    cardSize: 0.35 + 0.65 * inflate(c * CARD_S, 4) + 0.1 * c,
    own: 1 - smoothstep(end - 0.45, end - 0.05, since),
  };
}
/** One whole play from the click, for reviews and tests. */
export function scripted(t: number, power: number, card: boolean): UniverseState {
  if (t < TAP_PULL_S) return pulledAt(smoothstep(0, 1, t / TAP_PULL_S));
  const since = t - TAP_PULL_S - FUSE_S;
  return since < 0 ? pulledAt(1, fuseFall(since), power) : universeAt(since, power, card);
}
/** How far the last of it has fallen, `since` counting up from -FUSE_S. */
export const fuseFall = (since: number): number => clamp((since + FUSE_S) / COLLAPSE_S, 0, 1);
