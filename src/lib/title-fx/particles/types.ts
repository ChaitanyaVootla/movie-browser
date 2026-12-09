import type { LayerSettings } from "@/lib/title-looks/types";
import type { Atmosphere, AtmosphereZone } from "../catalog";
import type { KindLook } from "./look";

export type Rgb3 = [number, number, number];

export interface FxColors {
  accent: Rgb3;
  secondary: Rgb3;
}

/** One particle. Fields are generic so every kind can share one pooled shape. */
export interface P {
  x: number;
  y: number;
  /** Depth 0 (far) .. 1 (near). Fixed per slot, so the draw order stays sorted. */
  z: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vr: number;
  phase: number;
  age: number;
  life: number;
  sprite: number;
  alpha: number;
  state: number;
  /** Scratch values a kind may use (tumble angle, swing phase, ...). */
  a: number;
  b: number;
  /** A fixed random 0..1 per slot (never changed by a kind): drives scroll exits. */
  seed: number;
}

/** What a kind can read each frame. */
export interface Env {
  w: number;
  h: number;
  dpr: number;
  t: number;
  dt: number;
  /** Smoothed page scroll speed, px/s (positive = scrolling down). */
  scrollVel: number;
  /** Springy scroll offset in px for "lag" kinds: jumps with a scroll, then settles to 0. */
  lag: number;
  /** Wide hero (text on the left) vs the stacked mobile hero (image on top). */
  desktop: boolean;
  /** The "ground" line: h, except a full-zone canvas on the stacked mobile hero (the 16:9 image's bottom). */
  artH: number;
  /** "stage": gather around the title (behind it); "full": weather over the whole hero; "picture": over the picture side. */
  zone: AtmosphereZone | "picture";
  /** Top of the title band: below the image on the stacked mobile hero, else 0. */
  bandTop: number;
  /** How far the hero has scrolled out, smoothed, 0..1 (reversible). */
  exit: number;
  /** The other air kind running on the same stage, if any. */
  companion: Atmosphere | null;
  /** A look's wind as a drift, px/s (0 when the look sets none). */
  windX: number;
  windY: number;
}

/** How a kind leaves when the hero scrolls out (applied as a reversible draw offset). */
export type ExitMode = "part" | "rise" | "draft" | "sweep" | "lighten";

export interface StartOptions {
  zone?: AtmosphereZone | "picture";
  companion?: Atmosphere | null;
  /** A title look's settings for this layer; undefined = today's tuning. */
  settings?: LayerSettings;
}

/** The live part of a kind: made once per canvas, so closure state is never shared. */
export interface Runtime {
  spawn(p: P, env: Env, initial: boolean): void;
  /** Returns false when the particle should respawn. */
  step(p: P, env: Env): boolean;
  draw(g: CanvasRenderingContext2D, p: P, env: Env): void;
  /** Per-frame global state (gusts, emitters). */
  update?(env: Env): void;
  /** Drawn under the particles (light shafts, mist banks). */
  before?(g: CanvasRenderingContext2D, env: Env): void;
  /** Drawn over the particles (splashes, shooting stars). */
  after?(g: CanvasRenderingContext2D, env: Env): void;
  resize?(env: Env): void;
}

export interface KindSpec {
  /** How the canvas blends over the hero: light things screen, solid things sit on top. */
  blend: "screen" | "normal";
  /** Particles per 100k square px, clamped to [min, max]. */
  density: number;
  min: number;
  max: number;
  /** "shift": scrolling moves particles by depth. "lag": they trail the page and settle. */
  scroll?: "shift" | "lag";
  /** Multiplier on the scroll shift. */
  parallax?: number;
  /** Seconds simulated before the first frame (emitter kinds start mid-flow). */
  warm?: number;
  /** How it leaves on scroll (default "rise"). */
  exit?: ExitMode;
  /** Density multiplier when another kind shares the stage (default 0.7). */
  pairDensity?: number;
  /**
   * Backing-store pixels per CSS pixel (default 1; never above 1). Soft,
   * blurry kinds render at 0.5-0.75 and let the browser scale them up.
   */
  res?: number;
  /** Frame-rate cap: slow or motion-blurred kinds 30, the rest 60 (default; also on 144 Hz screens). */
  fps?: 30 | 60;
  /** Maps a uniform 0..1 to a depth, e.g. r => r ** 2 for mostly far particles. */
  zDist?: (r: number) => number;
  /**
   * How a look's `wind` reaches the kind. "drift" (default): the engine adds
   * a drift to every particle (env.windX/windY). "slant": the kind reads the
   * degrees itself (look.wind) as its fall angle and gets no drift (rain).
   */
  wind?: "drift" | "slant";
  /** `look` = the look's color / mist / wind as the kind needs them (DEFAULT_LOOK when none). */
  create(c: FxColors, env: Env, look: KindLook): Runtime;
}

export type KindTable = Record<Atmosphere, KindSpec>;
