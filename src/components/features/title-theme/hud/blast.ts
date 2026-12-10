/**
 * The repulsor blast: a click while the HUD is locked on. Drawn on its own
 * canvas the size of the layer, which exists only for the ~0.6 s of a blast
 * (allocated on fire, emptied after), so it costs nothing at rest.
 *
 * Beats (`BLAST` in motion.ts): a cyan-white charge builds at the target
 * (150 ms) while the rings tighten; a beam fires in from off-screen right (the
 * suit's side) and reaches the target at 210 ms; an impact bloom, a shockwave
 * ring, a brief warm flash kept local to the target, and a few sparks fade by
 * 620 ms. Additive light ("lighter"), never a wash over the whole hero.
 */

import type { HudScene } from "./layout";
import { BLAST, blastPhase, createRng, easeOutCubic, type Blast } from "./motion";

const TAU = Math.PI * 2;
const SPARKS = 14;

/** Where the beam comes from: off the hero's right edge, low (the suit's palm), so it crosses the chest, not the face. */
export function beamOrigin(scene: HudScene, b: Blast): { x: number; y: number } {
  return { x: scene.width + 40, y: Math.min(scene.height + 30, Math.max(b.y + scene.sectionHeight * 0.35, scene.sectionHeight * 0.75)) };
}

/** Spark i at `t` seconds after impact: position relative to the target (pure, seeded, no state). */
export function sparkAt(seed: number, i: number, t: number, R: number): { x: number; y: number; life: number } {
  const rng = createRng(seed * 31 + i * 7919);
  // Mostly thrown back toward the shooter's side (right) and up, some everywhere.
  const a = (rng() < 0.65 ? -Math.PI * 0.45 + (rng() - 0.5) * Math.PI * 0.9 : rng() * TAU);
  const v = R * (4 + rng() * 6);
  const life = 0.22 + rng() * 0.2;
  const d = v * t * (1 - 0.45 * Math.min(1, t / life));
  return { x: Math.cos(a) * d, y: Math.sin(a) * d + 160 * t * t, life };
}

function glowDot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, stops: [number, string][]): void {
  if (r <= 0.5) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

export function drawBlast(ctx: CanvasRenderingContext2D, b: Blast, scene: HudScene, now: number, dpr: number): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, scene.width, scene.height);
  const age = now - b.at;
  const { charge, head, tail, impact } = blastPhase(age);
  const R = scene.R;
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";

  // ---- charge: light gathering at the target, streaks converging into it -----------------
  if (charge > 0) {
    const e = easeOutCubic(charge);
    glowDot(ctx, b.x, b.y, R * (0.18 + 0.42 * e), [
      [0, `rgba(255, 255, 255, ${(0.95 * e).toFixed(3)})`],
      [0.3, `rgba(170, 235, 255, ${(0.6 * e).toFixed(3)})`],
      [1, "rgba(60, 190, 255, 0)"],
    ]);
    ctx.strokeStyle = `rgba(200, 245, 255, ${(0.7 * charge).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      const r0 = R * (1.5 - 1.1 * e);
      const r1 = r0 - R * 0.28;
      ctx.moveTo(b.x + Math.cos(a) * r0, b.y + Math.sin(a) * r0);
      ctx.lineTo(b.x + Math.cos(a) * Math.max(0, r1), b.y + Math.sin(a) * Math.max(0, r1));
    }
    ctx.stroke();
  }

  // ---- beam: from off-screen right to the target ----------------------------------------
  if (head > 0 && tail < 1) {
    const o = beamOrigin(scene, b);
    const hx = o.x + (b.x - o.x) * easeOutCubic(head);
    const hy = o.y + (b.y - o.y) * easeOutCubic(head);
    const tx = o.x + (b.x - o.x) * tail * tail;
    const ty = o.y + (b.y - o.y) * tail * tail;
    const f = 1 - tail;
    for (const [w, c] of [
      [18 * f + 4, `rgba(60, 180, 255, ${(0.2 * f).toFixed(3)})`],
      [7 * f + 2, `rgba(150, 230, 255, ${(0.55 * f).toFixed(3)})`],
      [2.2, `rgba(255, 255, 255, ${(0.95 * f).toFixed(3)})`],
    ] as const) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(hx, hy);
      ctx.stroke();
    }
  }

  // ---- impact ----------------------------------------------------------------------------
  if (impact > 0) {
    const q = impact;
    const e = easeOutCubic(q);
    const ts = (age - BLAST.hit) / 1000; // seconds since impact
    // A brief warm flash, local to the target (never the whole hero).
    const warm = Math.max(0, 1 - (age - BLAST.hit) / 170);
    if (warm > 0) {
      glowDot(ctx, b.x, b.y, R * 3.2, [
        [0, `rgba(255, 214, 150, ${(0.45 * warm).toFixed(3)})`],
        [0.45, `rgba(255, 170, 80, ${(0.16 * warm).toFixed(3)})`],
        [1, "rgba(255, 150, 60, 0)"],
      ]);
    }
    // The bloom.
    const bloom = Math.pow(1 - q, 1.6);
    glowDot(ctx, b.x, b.y, R * (0.6 + 1.0 * e), [
      [0, `rgba(255, 255, 255, ${bloom.toFixed(3)})`],
      [0.2, `rgba(220, 248, 255, ${(0.85 * bloom).toFixed(3)})`],
      [0.45, `rgba(120, 215, 255, ${(0.35 * bloom).toFixed(3)})`],
      [1, "rgba(60, 190, 255, 0)"],
    ]);
    // Shockwave rings.
    for (const [lag, scale, a0] of [
      [0, 1, 0.85],
      [0.12, 0.7, 0.45],
    ] as const) {
      const qq = Math.max(0, (q - lag) / (1 - lag));
      if (qq <= 0 || qq >= 1) continue;
      const r = R * (0.4 + 2.5 * scale * easeOutCubic(qq));
      ctx.strokeStyle = `rgba(210, 246, 255, ${(a0 * Math.pow(1 - qq, 1.5)).toFixed(3)})`;
      ctx.lineWidth = 0.8 + 2.4 * (1 - qq);
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, TAU);
      ctx.stroke();
    }
    // Sparks: short streaks, white going amber.
    ctx.lineWidth = 2;
    for (let i = 0; i < SPARKS; i++) {
      const p = sparkAt(b.seed, i, ts, R);
      if (ts >= p.life) continue;
      const k = 1 - ts / p.life;
      const prev = sparkAt(b.seed, i, Math.max(0, ts - 0.04), R);
      ctx.strokeStyle = `rgba(255, ${Math.round(200 + 55 * k)}, ${Math.round(120 + 120 * k)}, ${(0.9 * k).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(b.x + prev.x, b.y + prev.y);
      ctx.lineTo(b.x + p.x, b.y + p.y);
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = "source-over";
}
