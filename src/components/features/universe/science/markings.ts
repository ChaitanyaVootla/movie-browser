import {
  ergosphereRadius,
  horizonRadius,
  iscoRadius,
  orbitSlowdownKerr,
  progradeImpact,
  shadowRim,
  SPINS,
  type SpinMode,
} from "@/lib/interstellar/kerr";

/**
 * The geometry of the labelled diagram: where the hole sits in its box, where
 * each marking's dot goes, and the lines drawn over the model. Pure (no DOM, no
 * renderer import), so the server can render the same numbers and tests can
 * check them.
 *
 * Coordinates: the model's screen plane in horizon radii of the NON-spinning
 * model (r_s), origin at the hole's centre, x to the right, y UP. The camera is
 * level (no roll) and 5 degrees above the disk, so the disk crosses the screen
 * on the line y = 0 at its left and right ends whatever the tilt.
 */

export type MarkingId = "shadow" | "horizon" | "disk" | "arc" | "ring" | "ergosphere" | "miller";

/**
 * The renderer's camera sits 30 r_s out, so things near the hole look slightly
 * smaller than from infinity: its shadow is 2.564 r_s on the screen plane, not
 * 2.598 (`SHADOW_RADIUS_RS` in the renderer; repeated here so this file stays
 * free of the WebGL module, and checked against it in markings.test.ts).
 */
export const SHADOW_RS = 2.5637;
/** Screen-plane size of one M (= r_s / 2) of impact parameter. */
const PER_M = SHADOW_RS / Math.sqrt(27);
/** Where a star exactly behind the hole is smeared into a ring: 30 tan(sqrt(2/30)) r_s. */
export const EINSTEIN_RS = 30 * Math.tan(Math.sqrt(2 / 30));
/** The disk the page shows: from the innermost stable orbit to 8 r_s. */
export const DISK_IN_RS = 3;
export const DISK_OUT_RS = 8;
/** Where the far side's inner edge shows over the top of the shadow (read off the model). */
export const ARC_RS = 3.05;

export interface Marking {
  id: MarkingId;
  /** The dot's place, r_s. */
  x: number;
  y: number;
  /** Which side of the dot its label sits on (wide screens). */
  side: "left" | "right" | "top";
  /** The short name on the model. */
  label: string;
}

const DIAG = Math.SQRT1_2;

export const MARKINGS: Marking[] = [
  { id: "shadow", x: -SHADOW_RS * DIAG, y: SHADOW_RS * DIAG, side: "left", label: "Shadow" },
  { id: "horizon", x: 0, y: 1, side: "right", label: "Event horizon" },
  { id: "disk", x: -progradeImpact(6, SPINS.none) * PER_M, y: 0, side: "top", label: "Disk, inner edge" },
  { id: "arc", x: 0, y: ARC_RS + 0.55, side: "top", label: "Far side of the disk" },
  { id: "ring", x: EINSTEIN_RS * DIAG, y: EINSTEIN_RS * DIAG, side: "right", label: "Einstein ring" },
  { id: "ergosphere", x: 1.35, y: -1.5, side: "right", label: "Ergosphere" },
  { id: "miller", x: -1.35, y: -1.5, side: "left", label: "Miller's planet" },
];

/* ───────────── Where the hole sits ───────────── */

export interface StagePlace {
  /** The hole's centre in the stage box, CSS px from its top left. */
  cx: number;
  cy: number;
  /** CSS px per r_s. */
  k: number;
}

/** Wide layout (the panel beside the hole) from this stage width, CSS px. */
export const WIDE_MIN = 1024;
/** The panel's width plus its margins on a wide screen, CSS px. */
const PANEL_SPACE = 28 * 16;

/**
 * The hole fills its box: the Einstein ring's marking must fit, and on a phone
 * the disk runs to the edges. On a wide screen the hole sits in the space left
 * of the panel.
 */
export function stagePlace(width: number, height: number): StagePlace {
  if (width >= WIDE_MIN) {
    const free = width - PANEL_SPACE;
    const k = Math.min((free * 0.5) / (DISK_OUT_RS + 0.4), (height * 0.5) / (EINSTEIN_RS + 0.9));
    return { cx: free * 0.5, cy: height * 0.53, k };
  }
  const k = Math.min((width * 0.5) / (DISK_OUT_RS + 0.1), (height * 0.5) / (EINSTEIN_RS * DIAG + 1.3));
  return { cx: width / 2, cy: height / 2, k };
}

/* ───────────── What spin changes ───────────── */

const path = (points: [number, number][]) =>
  `${points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(3)} ${y.toFixed(3)}`).join(" ")} Z`;

export interface SpinShapes {
  /** The shadow's edge as an SVG path, r_s. */
  shadow: string;
  shadowLeft: number;
  shadowRight: number;
  /** The horizon's true radius, r_s. */
  horizon: number;
  /** The ergosphere's outline seen edge-on, r_s; null with no spin. */
  ergosphere: string | null;
  /** Innermost stable orbit, r_s. */
  isco: number;
  /** How slow a clock runs there. */
  iscoSlowdown: number;
}

export function spinShapes(mode: SpinMode): SpinShapes {
  const spin = SPINS[mode];
  const rim = shadowRim(spin);
  let ergosphere: string | null = null;
  if (mode !== "none") {
    const points: [number, number][] = [];
    for (let i = 0; i < 72; i += 1) {
      const theta = (i / 72) * Math.PI * 2;
      const r = ergosphereRadius(spin, theta) / 2;
      points.push([r * Math.sin(theta), r * Math.cos(theta)]);
    }
    ergosphere = path(points);
  }
  const isco = iscoRadius(spin);
  return {
    shadow: path(rim.points.map(([x, y]) => [x * PER_M, y * PER_M])),
    shadowLeft: rim.left * PER_M,
    shadowRight: rim.right * PER_M,
    horizon: horizonRadius(spin) / 2,
    ergosphere,
    isco: isco / 2,
    iscoSlowdown: orbitSlowdownKerr(isco, spin) ?? 1,
  };
}

/* ───────────── The orbit slider ───────────── */

/** The slider's far end: the disk's outer edge, 8 r_s. */
const ORBIT_FAR_M = DISK_OUT_RS * 2;

export interface Orbit {
  /** Radius, M. */
  r: number;
  /** Radius in units of this hole's own horizon. */
  horizons: number;
  /** How many times slower a clock runs there than far away. */
  slowdown: number;
  /** Where the planet shows on the model's left side, r_s (negative). */
  x: number;
  /** True at the slider's near end: the innermost stable orbit. */
  innermost: boolean;
}

/**
 * The orbit at slider position `t` (0 = the innermost stable orbit, 1 = the disk's outer
 * edge). The steps are even in the logarithm of the height above the horizon,
 * because next to a fast-spinning hole all the action is in the last sliver.
 */
export function orbitAt(t: number, mode: SpinMode): Orbit {
  const spin = SPINS[mode];
  const rh = horizonRadius(spin);
  const isco = iscoRadius(spin);
  const clamped = Math.min(1, Math.max(0, t));
  const lo = isco - rh;
  const r = clamped === 0 ? isco : rh + lo * Math.pow((ORBIT_FAR_M - rh) / lo, clamped);
  return {
    r,
    horizons: r / rh,
    slowdown: orbitSlowdownKerr(r, spin) ?? 1,
    x: -progradeImpact(r, spin) * PER_M,
    innermost: clamped === 0,
  };
}
