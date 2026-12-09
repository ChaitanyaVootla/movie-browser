/**
 * Draws the feather once, into a canvas, at device resolution. The page then
 * only moves that canvas (a compositor transform), so a frame costs no
 * drawing at all.
 *
 * Built like the real thing, base to tip along +x:
 * - a quill: the bare, translucent calamus, then the rachis tapering to the
 *   tip with a gentle droop;
 * - two vanes of fine barbs swept toward the tip, the leading vane narrower
 *   than the trailing one, with a few splits where the barbs have parted;
 * - downy, curling plumes at the base (the afterfeather);
 * - light from above: the upper vane bright white, the lower one cool and
 *   shaded, and a soft dark halo so white still reads on a pale sky.
 * Two faces: "top" (lit) and "under" (seen from below: greyer, the quill's
 * groove showing). The under face is shown mirrored when the feather turns over.
 */

import { createRng, type Rng } from "./physics";

export type FeatherFace = "top" | "under";

export interface FeatherSprite {
  /** CSS size of the canvas box. */
  width: number;
  height: number;
  /** The centre of mass inside the box (CSS px): the transform origin. */
  pivotX: number;
  pivotY: number;
}

interface Pt {
  x: number;
  y: number;
}

/** Box around a feather of length L (CSS px): room for down, barbs and the halo. */
export function spriteBox(length: number): FeatherSprite {
  const width = Math.ceil(length * 1.18);
  const height = Math.ceil(length * 0.72);
  return { width, height, pivotX: length * 0.08 + length * 0.46, pivotY: height * 0.46 };
}

export function paintFeather(canvas: HTMLCanvasElement, face: FeatherFace, length: number, dpr: number): FeatherSprite | null {
  const box = spriteBox(length);
  canvas.width = Math.max(1, Math.round(box.width * dpr));
  canvas.height = Math.max(1, Math.round(box.height * dpr));
  canvas.style.width = `${box.width}px`;
  canvas.style.height = `${box.height}px`;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  // The feather itself goes on a scratch canvas, then onto this one with the halo.
  const scratch = document.createElement("canvas");
  scratch.width = canvas.width;
  scratch.height = canvas.height;
  const sc = scratch.getContext("2d");
  if (!sc) return null;
  sc.scale(dpr, dpr);
  drawFeather(sc, face, length, box, createRng(0x5eed));
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.shadowColor = face === "top" ? "rgba(18, 30, 52, 0.36)" : "rgba(18, 30, 52, 0.32)";
  ctx.shadowBlur = 6 * dpr;
  ctx.shadowOffsetY = 1.5 * dpr;
  ctx.drawImage(scratch, 0, 0);
  ctx.restore();
  return box;
}

function drawFeather(ctx: CanvasRenderingContext2D, face: FeatherFace, L: number, box: FeatherSprite, rng: Rng): void {
  const x0 = L * 0.08;
  const midY = box.height * 0.43;
  // The rachis: a gentle droop toward the tip, the base raised a hair.
  const rach = (s: number): Pt => ({ x: x0 + s * L, y: midY + L * (0.055 * s * s - 0.012 * s) });
  const tangent = (s: number): Pt => {
    const dx = L;
    const dy = L * (0.11 * s - 0.012);
    const n = Math.hypot(dx, dy);
    return { x: dx / n, y: dy / n };
  };
  // Side +1 = below the rachis (the wide trailing vane), -1 = above (narrow leading vane).
  const normal = (s: number, side: number): Pt => {
    const t = tangent(s);
    return { x: -t.y * side, y: t.x * side };
  };
  const S0 = 0.2; // where the vane starts
  const halfWidth = (side: number) => (side > 0 ? 0.205 : 0.15) * L;
  const profile = (s: number) => {
    const t = (s - S0) / (1 - S0);
    if (t <= 0 || t >= 1) return t <= 0 ? 0.42 : 0;
    const u = (t - 0.42) / (t < 0.42 ? 0.5 : 0.58);
    return Math.sqrt(Math.max(0, 1 - u * u)) * (1 - 0.12 * t);
  };

  const under = face === "under";
  const white = under ? [226, 231, 238] : [255, 255, 255];
  const rgba = (c: number[], a: number) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a.toFixed(3)})`;

  // ---- the vane body: a soft core near the rachis (denser), barbs make the edge ----
  for (const side of [1, -1]) {
    ctx.beginPath();
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const s = S0 + (1 - S0) * (i / steps);
      const p = rach(s);
      const n = normal(s, side);
      const w = halfWidth(side) * profile(s) * 0.8;
      const x = p.x + n.x * w;
      const y = p.y + n.y * w;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const p = rach(S0 + (1 - S0) * (i / steps));
      ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fillStyle = rgba(white, under ? 0.4 : 0.5);
    ctx.fill();
  }

  // ---- barbs ----
  ctx.lineCap = "round";
  for (const side of [1, -1]) {
    const count = side > 0 ? 150 : 128;
    // Two or three splits per vane: a few barbs missing, the ones beside them clumped.
    const splits: number[] = [];
    const nSplits = side > 0 ? 3 : 2;
    for (let k = 0; k < nSplits; k++) splits.push(0.3 + (0.6 * (k + rng() * 0.8)) / nSplits);
    for (let i = 0; i < count; i++) {
      const s = S0 + (1 - S0) * ((i + rng() * 0.7) / count);
      const t = (s - S0) / (1 - S0);
      let clump = 0;
      let skip = false;
      for (const sp of splits) {
        const d = s - sp;
        if (Math.abs(d) < 0.012) skip = true;
        else if (Math.abs(d) < 0.035) clump = d < 0 ? 0.16 : -0.1;
      }
      if (skip) continue;
      const alpha = lerpN(0.95, 0.5, t) + clump; // steeper near the base, swept near the tip
      const tg = tangent(s);
      const n = normal(s, side);
      const dir = { x: tg.x * Math.cos(alpha) + n.x * Math.sin(alpha), y: tg.y * Math.cos(alpha) + n.y * Math.sin(alpha) };
      let len = (halfWidth(side) * profile(s)) / Math.max(0.3, Math.sin(alpha));
      const sEnd = Math.min(1, s + (len * Math.cos(alpha)) / L);
      len = ((halfWidth(side) * (0.5 * profile(s) + 0.5 * profile(sEnd))) / Math.max(0.3, Math.sin(alpha))) * (0.94 + rng() * 0.12);
      if (len < 0.6) continue;
      const p = rach(s);
      const end = { x: p.x + dir.x * len + tg.x * len * 0.1, y: p.y + dir.y * len + tg.y * len * 0.1 };
      // Barbs bow outward, then curve toward the tip.
      const c = { x: p.x + dir.x * len * 0.55 + n.x * len * 0.1, y: p.y + dir.y * len * 0.55 + n.y * len * 0.1 };
      const shade = side > 0 && !under ? 0.9 : 1;
      ctx.strokeStyle = rgba(
        white.map((v) => v * shade),
        (under ? 0.32 : 0.4) * (0.75 + rng() * 0.4) * (t > 0.9 ? 1.3 - t : 1) + (t < 0.1 ? 0.05 : 0)
      );
      ctx.lineWidth = 0.7 + rng() * 0.25;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.quadraticCurveTo(c.x, c.y, end.x, end.y);
      ctx.stroke();
    }
  }

  // ---- downy plumes at the base: long, curling, nearly transparent ----
  for (const side of [1, -1]) {
    for (let i = 0; i < 46; i++) {
      const s = 0.05 + 0.24 * rng();
      const p = rach(s);
      const tg = tangent(s);
      const n = normal(s, side);
      const alpha = 0.9 + rng() * 1.1; // out and swept back toward the base
      const len = L * (0.1 + rng() * 0.17) * (side > 0 ? 1 : 0.85);
      const dir = { x: tg.x * Math.cos(alpha) + n.x * Math.sin(alpha), y: tg.y * Math.cos(alpha) + n.y * Math.sin(alpha) };
      const wob = (rng() - 0.5) * len * 0.6;
      const c1 = { x: p.x + dir.x * len * 0.35 + n.x * wob, y: p.y + dir.y * len * 0.35 + n.y * wob };
      const c2 = { x: p.x + dir.x * len * 0.7 - tg.x * wob, y: p.y + dir.y * len * 0.7 - tg.y * wob };
      const e = { x: p.x + dir.x * len + tg.x * len * (rng() - 0.3) * 0.4, y: p.y + dir.y * len };
      ctx.strokeStyle = rgba(white, (under ? 0.16 : 0.2) * (0.5 + rng() * 0.7));
      ctx.lineWidth = 0.45 + rng() * 0.3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, e.x, e.y);
      ctx.stroke();
    }
  }
  // A faint soft glow in the down, so it reads as fluff and not as hairs.
  const fluff = rach(0.16);
  const g = ctx.createRadialGradient(fluff.x, fluff.y, 0, fluff.x, fluff.y, L * 0.2);
  g.addColorStop(0, rgba(white, under ? 0.16 : 0.2));
  g.addColorStop(1, rgba(white, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(fluff.x, fluff.y, L * 0.2, L * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();

  // ---- form: the lower vane falls into a cool shade (light from above) ----
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  const sh = ctx.createLinearGradient(0, midY - L * 0.16, 0, midY + L * 0.26);
  if (under) {
    sh.addColorStop(0, "rgba(150, 166, 192, 0.12)");
    sh.addColorStop(1, "rgba(120, 140, 172, 0.36)");
  } else {
    sh.addColorStop(0, "rgba(255, 255, 255, 0)");
    sh.addColorStop(0.45, "rgba(196, 210, 228, 0.06)");
    sh.addColorStop(1, "rgba(150, 168, 198, 0.3)");
  }
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, box.width, box.height);
  // The tip is thin and lets the light through: a touch warmer.
  const tip = rach(0.92);
  const tg2 = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, L * 0.2);
  tg2.addColorStop(0, "rgba(255, 250, 238, 0.14)");
  tg2.addColorStop(1, "rgba(255, 250, 238, 0)");
  ctx.fillStyle = tg2;
  ctx.fillRect(0, 0, box.width, box.height);
  ctx.restore();

  // ---- the quill ----
  const segs = 48;
  for (let i = 0; i < segs; i++) {
    const s0 = (i / segs) * 0.985;
    const s1 = ((i + 1) / segs) * 0.985;
    const a = rach(s0);
    const b = rach(s1);
    const calamus = s0 < S0;
    const w = calamus ? lerpN(2.1, 1.7, s0 / S0) : lerpN(1.7, 0.3, (s0 - S0) / (1 - S0));
    // A thin cool line under the shaft gives it an edge against white barbs.
    ctx.strokeStyle = under ? "rgba(96, 112, 140, 0.45)" : "rgba(104, 120, 148, 0.34)";
    ctx.lineWidth = w * (L / 80) + 0.6;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y + 0.45);
    ctx.lineTo(b.x, b.y + 0.45);
    ctx.stroke();
    ctx.strokeStyle = calamus
      ? `rgba(238, 234, 222, ${under ? 0.7 : 0.82})`
      : under
        ? "rgba(214, 219, 228, 0.92)"
        : "rgba(250, 249, 244, 0.97)";
    ctx.lineWidth = w * (L / 80);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // The calamus is hollow and translucent: a highlight along it, the groove on the underside.
  const c0 = rach(0.015);
  const c1 = rach(S0 * 0.95);
  ctx.strokeStyle = under ? "rgba(140, 150, 170, 0.5)" : "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(c0.x + 0.5, c0.y - 0.5);
  ctx.lineTo(c1.x, c1.y - 0.5);
  ctx.stroke();
}

function lerpN(a: number, b: number, t: number): number {
  return a + (b - a) * Math.min(1, Math.max(0, t));
}
