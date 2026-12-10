/**
 * JARVIS's HUD, the drawing: hair-thin cyan-white vector lines on a small
 * transparent canvas that rides with the reticle. Three broken rings turning at
 * different speeds and directions, a tick ring that counts, a bracket box, two
 * readout bars that breathe, a horizon line. No fills, a faint glow (one wide,
 * faint stroke under each hairline), crisp at any DPR (drawn at device pixels).
 *
 * Every frame rebuilds a handful of Path2D objects and strokes each twice; the
 * canvas is about 7 ring radii across, so the raster work stays small.
 */

import type { HudScene } from "./layout";
import { drawExtras } from "./extras";
import { drawText } from "./text-sprites";
import { BOOT_MS, DOWN_MS, blastPhase, PULSE_MS, RING_PERIODS, easeInOut, easeOutCubic, type Hud } from "./motion";

const TAU = Math.PI * 2;
const CYAN = [206, 243, 255] as const;
const GLOW = [70, 196, 255] as const;
const AMBER = [255, 200, 104] as const;
const AMBER_GLOW = [255, 150, 40] as const;
/** Line alpha at full power, before the dimming over the suit. */
const BASE_ALPHA = 0.8;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: readonly number[], b: readonly number[], t: number) =>
  `${Math.round(a[0] + (b[0] - a[0]) * t)}, ${Math.round(a[1] + (b[1] - a[1]) * t)}, ${Math.round(a[2] + (b[2] - a[2]) * t)}`;

function smoothstep(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

export interface DrawOptions {
  /** Canvas side in CSS px (the reticle sits at its centre plus `ox, oy`). */
  side: number;
  dpr: number;
  /** Where the reticle's centre is inside the canvas (CSS px). */
  ox: number;
  oy: number;
  /** Skip the glow pass (governor level 2). */
  cheap: boolean;
}

/** Shares of the boot (0..1) at which each part starts and how long it takes to draw in. */
const REVEAL = {
  horizon: [0, 0.35],
  outer: [0.08, 0.5],
  middle: [0.18, 0.5],
  inner: [0.28, 0.45],
  ticks: [0.34, 0.5],
  brackets: [0.44, 0.4],
  bars: [0.55, 0.45],
  extras: [0.6, 0.4],
} as const;

/** 0..1: how far the HUD is on (boot draw-in), and the power-down's own progress. */
export function powerLevels(h: Hud, now: number): { boot: number; down: number } {
  if (h.power === "boot") return { boot: clamp01((now - h.powerAt) / BOOT_MS), down: 0 };
  if (h.power === "down") return { boot: 1, down: clamp01((now - h.powerAt) / DOWN_MS) };
  if (h.power === "off") return { boot: 1, down: 1 };
  return { boot: 1, down: 0 };
}

/** The line alpha for a reticle at (x, y): full in the empty left, about half over the suit. */
export function sceneAlpha(scene: HudScene, x: number, y: number): number {
  const over = y < scene.pictureBottom ? smoothstep(scene.suitLeft - 30, scene.suitLeft + 50, x) : 0;
  return BASE_ALPHA * (1 - 0.5 * over);
}

/** The readouts' numbers, from time (they tick, never a fixed loop you can spot). */
function readouts(t: number): [number, number, string, string] {
  const a = 0.58 + 0.24 * Math.sin(t * 2.03) + 0.1 * Math.sin(t * 5.1 + 1.3);
  const b = 0.46 + 0.2 * Math.sin(t * 1.37 + 2.1) + 0.12 * Math.sin(t * 3.7);
  // The digits tick at 8 Hz (the gauges move every frame).
  const tq = Math.floor(t * 8) / 8;
  const qa = 0.58 + 0.24 * Math.sin(tq * 2.03) + 0.1 * Math.sin(tq * 5.1 + 1.3);
  const qb = 0.46 + 0.2 * Math.sin(tq * 1.37 + 2.1) + 0.12 * Math.sin(tq * 3.7);
  const n1 = String(Math.round(qa * 1000)).padStart(3, "0");
  const n2 = (0.8 + qb * 1.4).toFixed(2);
  return [clamp01(a), clamp01(b), n1, n2];
}

export function drawHud(ctx: CanvasRenderingContext2D, h: Hud, scene: HudScene, now: number, o: DrawOptions): void {
  const { side, dpr } = o;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, side, side);
  const { boot, down } = powerLevels(h, now);
  if (down >= 1) return;
  const R = scene.R;
  const t = now / 1000;
  const cx = Math.round(o.ox * dpr) / dpr;
  const cy = Math.round(o.oy * dpr) / dpr;

  // Power down: the rings flatten to a line, the line shrinks to a point, it blinks out.
  const sy = 1 - easeInOut(down / 0.42);
  const sx = 1 - 0.94 * easeInOut((down - 0.42) / 0.33);
  let A = sceneAlpha(scene, h.x, h.y);
  if (down > 0.75) A *= Math.floor((down - 0.75) / 0.0625) % 2 === 0 ? 1 : 0.15;
  // Boot: a power-on flicker over the first quarter.
  if (boot < 0.3) A *= Math.floor(boot * 40) % 3 === 0 ? 0.35 : 1;
  const rv = (k: keyof typeof REVEAL) => clamp01((boot - REVEAL[k][0]) / REVEAL[k][1]);

  const L = easeOutCubic(h.lock);
  const k = easeOutCubic(h.ctrlT);
  // Secondary motion: the brackets and the readouts trail the centre a little.
  const lagX = (s: number, cap: number) => Math.max(-cap, Math.min(cap, -h.vx * s));
  const lagY = (s: number, cap: number) => Math.max(-cap, Math.min(cap, -h.vy * s));
  const bLagX = lagX(0.016, R * 0.28);
  const bLagY = lagY(0.016, R * 0.28);
  const rLagX = lagX(0.03, R * 0.45);
  const rLagY = lagY(0.03, R * 0.45);

  const P = (x: number, y: number): [number, number] => [cx + x * sx, cy + y * sy];
  const ring = new Path2D();
  const bright = new Path2D();
  const band = new Path2D();
  const frame = new Path2D();
  const level = new Path2D();
  const faint = new Path2D();
  const gauge = new Path2D();

  // A blast: the rings squeeze in while it charges, then kick out with the recoil.
  const bp = h.blast ? blastPhase(now - h.blast.at) : null;
  const squeeze = bp ? easeOutCubic(bp.charge) : 0;
  const recoil = bp && bp.impact > 0 ? Math.pow(1 - bp.impact, 2) : 0;
  const ringScale = (1 - 0.55 * k) * (1 - 0.22 * squeeze + 0.14 * recoil);
  const ringAlpha = 1 - k;
  const arc = (path: Path2D, r: number, a0: number, span: number, frac: number) => {
    if (frac <= 0 || r <= 0) return;
    const [x0, y0] = [cx + Math.cos(a0) * r * sx, cy + Math.sin(a0) * r * sy];
    path.moveTo(x0, y0);
    path.ellipse(cx, cy, r * sx, Math.max(0, r * sy), 0, a0, a0 + span * frac);
  };
  const radial = (path: Path2D, a: number, r0: number, r1: number) => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    path.moveTo(cx + c * r0 * sx, cy + s * r0 * sy);
    path.lineTo(cx + c * r1 * sx, cy + s * r1 * sy);
  };

  // ---- rings ----------------------------------------------------------------------------
  const r1 = R * (1 - 0.34 * L) * ringScale;
  const r2 = R * (0.76 - 0.16 * L) * ringScale;
  const r3 = R * (0.5 + 0.04 * L) * ringScale;
  const a1 = (t / RING_PERIODS[0]) * TAU;
  const a2 = (t / RING_PERIODS[1]) * TAU;
  const a3 = (t / RING_PERIODS[2]) * TAU;
  const fo = rv("outer");
  for (let i = 0; i < 3; i++) arc(ring, r1, a1 + (i * TAU) / 3, (96 / 360) * TAU, fo);
  const fm = rv("middle");
  for (let i = 0; i < 2; i++) {
    const a0 = a2 + i * Math.PI;
    const span = (140 / 360) * TAU;
    arc(ring, r2, a0, span, fm);
    if (fm > 0.99) {
      radial(ring, a0, r2 - R * 0.07, r2 + R * 0.07);
      radial(ring, a0 + span, r2 - R * 0.07, r2 + R * 0.07);
      // An inward chevron between the arcs.
      const am = a0 + span + (40 / 360) * TAU / 2;
      const tip = r2 - R * 0.13;
      const c = Math.cos(am);
      const s = Math.sin(am);
      const w = 0.09;
      ring.moveTo(cx + Math.cos(am - w) * r2 * sx, cy + Math.sin(am - w) * r2 * sy);
      ring.lineTo(cx + c * tip * sx, cy + s * tip * sy);
      ring.lineTo(cx + Math.cos(am + w) * r2 * sx, cy + Math.sin(am + w) * r2 * sy);
    }
  }
  const fi = rv("inner");
  for (let i = 0; i < 10; i++) arc(ring, r3, a3 + (i * TAU) / 10, (20 / 360) * TAU, fi);
  // A soft band just inside the outer ring, two long arcs turning with the middle ring: body at 1x.
  for (let i = 0; i < 2; i++) arc(band, r1 * 0.9, -a2 * 0.6 + i * Math.PI + 0.4, (70 / 360) * TAU, fm);
  // Ticks round the outer ring, turning with it; a counter lights them in turn.
  const ft = rv("ticks");
  const nTicks = Math.floor(36 * ft);
  const count = Math.floor(t * 7) % 44;
  for (let i = 0; i < nTicks; i++) {
    const a = a1 + (i * TAU) / 36;
    const long = i % 3 === 0;
    const lit = i < count && count <= 36;
    radial(lit ? bright : ring, a, r1 + R * 0.06, r1 + R * (long ? 0.17 : 0.11));
  }
  // The centre: a crosshair with a gap, a diamond when locked.
  if (fi > 0) {
    for (let i = 0; i < 4; i++) radial(ring, (i * Math.PI) / 2, R * 0.09, R * 0.2);
    if (L > 0.05) {
      const d = R * 0.1 * L;
      ring.moveTo(cx, cy - d * sy);
      ring.lineTo(cx + d * sx, cy);
      ring.lineTo(cx, cy + d * sy);
      ring.lineTo(cx - d * sx, cy);
      ring.closePath();
    }
  }

  // ---- horizon --------------------------------------------------------------------------
  const fh = rv("horizon");
  if (fh > 0) {
    const ca = Math.cos(h.tilt);
    const sa = Math.sin(h.tilt);
    const inner = R * 1.12;
    const outer = inner + (R * 1.05) * fh;
    for (const side of [-1, 1]) {
      const pts: [number, number][] = [
        [side * inner, 0],
        [side * outer, 0],
        [side * outer, R * 0.12],
      ];
      const q = pts.map(([x, y]) => P(x * ca - y * sa, x * sa + y * ca));
      faint.moveTo(q[0][0], q[0][1]);
      faint.lineTo(q[1][0], q[1][1]);
      if (fh > 0.99) faint.lineTo(q[2][0], q[2][1]);
    }
  }

  // ---- brackets -------------------------------------------------------------------------
  const fb = rv("brackets");
  const bx = h.bx + bLagX * (1 - k);
  const by = h.by + bLagY * (1 - k);
  const slide = (1 - easeOutCubic(fb)) * R * 0.6 + R * 0.2 * recoil - R * 0.08 * squeeze;
  const bw = h.bw + slide;
  const bh = h.bh + slide;
  if (fb > 0) {
    const arm = Math.min(R * 0.3, bw * 0.55, bh * 0.55, h.ctrl ? 12 : Infinity);
    for (const [ux, uy] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      const xC = bx + ux * bw;
      const yC = by + uy * bh;
      const a = P(xC - ux * arm, yC);
      const b = P(xC, yC);
      const c = P(xC, yC - uy * arm);
      frame.moveTo(a[0], a[1]);
      frame.lineTo(b[0], b[1]);
      frame.lineTo(c[0], c[1]);
    }
  }

  // ---- readout bars ---------------------------------------------------------------------
  const fr = rv("bars");
  const [lv1, lv2, n1, n2] = readouts(t);
  const x0 = bx + bw + R * 0.3 + rLagX * (1 - k);
  const len = R * 0.95;
  const y1 = by - bh * 0.62 + rLagY * (1 - k);
  const y2 = y1 + R * 0.24;
  const showText = R >= 30 && fr > 0.99 && sy > 0.6;
  if (fr > 0) {
    for (const [y, lv] of [
      [y1, lv1],
      [y2, lv2],
    ] as const) {
      const a = P(x0, y);
      const b = P(x0 + len * fr, y);
      gauge.moveTo(a[0], a[1]);
      gauge.lineTo(b[0], b[1]);
      // End caps, so the track reads as a gauge.
      const e = P(x0 + len * fr, y - R * 0.06);
      const e2 = P(x0 + len * fr, y + R * 0.06);
      gauge.moveTo(e[0], e[1]);
      gauge.lineTo(e2[0], e2[1]);
      const c = P(x0 + len * fr * lv, y);
      level.moveTo(a[0], a[1]);
      level.lineTo(c[0], c[1]);
    }
  }

  // ---- stroke ---------------------------------------------------------------------------
  const lw = 1;
  const warm = Math.max(0.85 * L, k);
  const stroke = (path: Path2D, rgb: string, glow: string, alpha: number, width: number) => {
    if (alpha <= 0.002) return;
    if (!o.cheap) {
      ctx.strokeStyle = `rgba(${glow}, ${(alpha * 0.3).toFixed(3)})`;
      ctx.lineWidth = width + 3;
      ctx.stroke(path);
    }
    ctx.strokeStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = width;
    ctx.stroke(path);
  };
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const cyan = CYAN.join(", ");
  const glow = GLOW.join(", ");
  stroke(faint, cyan, glow, A * 0.62 * (1 - k), lw);
  stroke(gauge, cyan, glow, A * 0.62 * (1 - k), lw);
  stroke(band, cyan, glow, A * 0.32 * ringAlpha, 2.6);
  stroke(ring, cyan, glow, A * ringAlpha, lw);
  stroke(bright, "255, 255, 255", glow, Math.min(1, A * 1.2) * ringAlpha, lw * 1.15);
  stroke(frame, mix(CYAN, AMBER, warm), mix(GLOW, AMBER_GLOW, warm), Math.min(1, A * (1 + 0.25 * warm)), lw * (1 + 0.4 * warm));
  stroke(level, cyan, glow, A * 0.95 * (1 - k), 2);

  // ---- pulses (lock flash, click ping) --------------------------------------------------
  for (const p of h.pulses) {
    const age = (now - p.at) / PULSE_MS[p.kind];
    if (age < 0 || age >= 1) continue;
    const px = cx + (p.x - h.x);
    const py = cy + (p.y - h.y);
    const e = easeOutCubic(age);
    const path = new Path2D();
    if (p.kind === "lock") {
      const r = R * (0.62 + 0.55 * e);
      path.ellipse(px, py, r, r, 0, 0, TAU);
      stroke(path, mix(CYAN, AMBER, 0.6), mix(GLOW, AMBER_GLOW, 0.6), A * 1.1 * (1 - age), 1.4);
    } else {
      for (const [delay, scale] of [
        [0, 1],
        [0.12, 0.72],
      ] as const) {
        const q = clamp01((age - delay) / (1 - delay));
        if (q <= 0) continue;
        const r = R * (0.6 + 2.7 * scale * easeOutCubic(q));
        const pp = new Path2D();
        pp.ellipse(px, py, r, r, 0, 0, TAU);
        stroke(pp, cyan, glow, Math.min(1, A * 1.15) * Math.pow(1 - q, 1.6), delay ? 1 : 1.5);
      }
    }
  }

  // ---- the film's other HUD parts: heading tape, altitude, reactor, target panel, scan ----
  drawExtras(ctx, {
    cx,
    cy,
    sx,
    sy,
    R,
    A,
    t,
    L,
    k,
    reveal: rv("extras") * (down > 0.42 ? 0 : 1),
    acquire: h.lockOn ? Math.min(1, (now - h.lockedAt) / 700) : 0,
    reactor: h.reactor,
    heading: ((h.x / Math.max(1, scene.width)) * 120 + 210) % 360,
    bw: h.bw,
    lagX: rLagX,
    lagY: rLagY,
    dpr,
    cheap: o.cheap,
    text: R >= 30 && sy > 0.6 && rv("extras") > 0.99,
  });

  // ---- text -----------------------------------------------------------------------------
  if (showText) {
    const fs = Math.max(8, Math.round(R * 0.23));
    const tx = cx + x0 + len + R * 0.14;
    if (k < 0.99) {
      drawText(ctx, n1, cyan, fs, dpr, tx, cy + y1, A * 0.85 * (1 - k));
      drawText(ctx, n2, cyan, fs, dpr, tx, cy + y2, A * 0.85 * (1 - k));
    }
    const amber = mix(CYAN, AMBER, Math.round(warm * 4) / 4);
    const tagAlpha = Math.min(1, A * 1.15);
    if (h.ctrl && k > 0.4) {
      // The control's name over its frame's top-left corner.
      drawText(ctx, `TGT ${h.ctrl.label}`, amber, fs, dpr, cx + bx - bw - 1, cy + by - bh - fs * 0.75, tagAlpha * clamp01((k - 0.4) / 0.4));
    } else if (L > 0.5) {
      drawText(ctx, "LOCK", amber, fs, dpr, cx + x0 - 1, cy + y1 - R * 0.3, tagAlpha);
    }
  }
}
