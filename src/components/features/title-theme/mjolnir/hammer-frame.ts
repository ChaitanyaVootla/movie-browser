/**
 * One frame of the 3D hammer from the 2D pose: where its canvas goes and what
 * the renderer draws. Pure.
 */

import { boltWindow, type Bolt } from "./fx";
import type { MjolnirScene } from "./layout";
import { apply, attitude, POMMEL_TOP } from "./pose3d";
import type { HammerFrame } from "./renderer";
import type { HammerDims } from "./shape";

export interface HammerView {
  /** The block's centre on screen (layer px): the canvas is centred on it. */
  cx: number;
  cy: number;
  frame: HammerFrame;
  /** Changes only when the picture would. */
  key: string;
}

export interface HammerState {
  /** The 2D pose: the front face's centre (layer px) and the in-plane angle. */
  pose: { x: number; y: number; angle: number };
  lookYaw: number;
  lookPitch: number;
  spin: number;
  strapPhi: number;
  /** 0 on the letter, 1 in the air. */
  airborne: number;
  light: readonly [number, number, number, number];
  /** The canvas backing store's side (device px) and device px per CSS px. */
  size: number;
  dpr: number;
  fast: boolean;
}

export function hammerView(dims: HammerDims, s: HammerState): HammerView {
  const W = dims.headW;
  const att = attitude(s.lookYaw, s.lookPitch, s.pose.angle, s.spin);
  // The pose is the front face's centre; the block's lowest point stays on the letter, sunk a hair.
  const ox = att.side * W;
  const oy = dims.headH / 2 - att.foot * W + W * 0.02;
  const cos = Math.cos(s.pose.angle);
  const sin = Math.sin(s.pose.angle);
  const top = apply(att.rot, 0, POMMEL_TOP - 0.035, 0);
  const frame: HammerFrame = {
    size: s.size,
    px: W * s.dpr,
    rot: att.rot,
    strap: [top[0] + 0.082, top[1], top[2] + 0.1, s.strapPhi],
    ground: 1 - s.airborne,
    bolt: s.light,
    fast: s.fast,
  };
  const f = (v: number) => v.toFixed(4);
  const key = `${frame.size}|${frame.px}|${att.rot.map(f).join(",")}|${f(s.strapPhi)}|${frame.ground.toFixed(2)}|${s.light.map(f).join(",")}|${s.fast}`;
  return { cx: s.pose.x + ox * cos - oy * sin, cy: s.pose.y + ox * sin + oy * cos, frame, key };
}

/**
 * The light the metal catches, as a point in hammer space and a strength: the
 * thread of lightning (it follows the crawl), sparks under a pull (`pull` 0..1,
 * negative = none), the landing's flash from under the head.
 */
export function headLight(headW: number, bolt: Bolt | null, boltT: number, pull: number, sinceLanding: number, flicker: number): [number, number, number, number] {
  const w = bolt ? boltWindow(boltT) : null;
  if (bolt && w) {
    const total = bolt.lengths[bolt.lengths.length - 1] || 1;
    const at = ((w.from + w.to) / 2) * total;
    let i = 0;
    while (i < bolt.lengths.length - 1 && bolt.lengths[i] < at) i++;
    const p = bolt.main[i];
    return [p.x / headW, -p.y / headW, 0.42, w.amount * 1.5 * flicker];
  }
  if (pull >= 0) return [0, 0.1, 0.46, (0.25 + 0.6 * pull) * flicker];
  if (sinceLanding >= 0 && sinceLanding < 0.5) return [0, -0.42, 0.34, 1.6 * Math.exp(-sinceLanding * 9)];
  return [0, 0, 0, 0];
}

/** The dev-only handle on `window.__mjolnir` (the shoot, probe and cost scripts read it). */
export interface MjolnirDebug {
  frames: number;
  workMs: number;
  mode: string;
  calls: number;
  bolts: number;
  /** Frames the GL canvas was actually redrawn. */
  draws: number;
  scene: () => MjolnirScene | null;
  /** Shoot hooks: a call to a layer point, a pull from the head by (dx, dy), letting go, a thread of light now. */
  call: (x: number, y: number) => void;
  press: (dx: number, dy: number) => void;
  release: () => void;
  bolt: () => void;
  /** The pointer at (dx, dy) from the head's centre (null = away). */
  look: (dx: number | null, dy?: number) => void;
  pose: () => { x: number; y: number; angle: number; navTip: number; yaw: number; pitch: number; spin: number };
  tops: () => number[];
}
