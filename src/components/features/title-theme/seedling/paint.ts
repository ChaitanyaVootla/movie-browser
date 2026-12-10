/**
 * Painting the old boot (once, into its own canvas) and the seedling (each
 * frame that it moves, into a small canvas over the boot's mouth). Our own
 * drawing: a worn leather work boot, side on, toe to the right, soil in its
 * mouth; a thin pale stem with small rounded leaves.
 *
 * Boot space: x 0..1.3, y 0..1 (0 = the top of the upper, 1 = the ground),
 * scaled by the boot's height H in px.
 */

import { createRng } from "../kit/rng";
import type { LeafPose, StemPoint } from "./plant";

type Ctx = CanvasRenderingContext2D;

/** The boot's width over its height. */
export const BOOT_ASPECT = 1.3;
/** Where the seedling comes out of the soil (boot space). */
export const SOIL = { x: 0.3, y: 0.085 };

function upperPath(ctx: Ctx, H: number): void {
  const p = (x: number, y: number): [number, number] => [x * H, y * H];
  ctx.beginPath();
  ctx.moveTo(...p(0.05, 0.86));
  // Up the back of the heel to the collar (it sags: old leather).
  ctx.bezierCurveTo(...p(0.0, 0.6), ...p(0.07, 0.34), ...p(0.045, 0.1));
  ctx.quadraticCurveTo(...p(0.05, 0.05), ...p(0.1, 0.055));
  // The collar, dipping in the middle, up to the tongue.
  ctx.quadraticCurveTo(...p(0.3, 0.11), ...p(0.5, 0.045));
  ctx.quadraticCurveTo(...p(0.57, 0.0), ...p(0.6, 0.07));
  // Down the laced front to the instep.
  ctx.bezierCurveTo(...p(0.6, 0.26), ...p(0.66, 0.42), ...p(0.8, 0.5));
  // Over the toe box.
  ctx.bezierCurveTo(...p(0.98, 0.52), ...p(1.2, 0.56), ...p(1.265, 0.74));
  ctx.quadraticCurveTo(...p(1.29, 0.82), ...p(1.27, 0.87));
  ctx.lineTo(...p(0.05, 0.87));
  ctx.closePath();
}

/** The boot, its soil and its contact shadow. Context in CSS px, origin at the boot's top-left. */
export function paintBoot(ctx: Ctx, H: number, seed: number): void {
  const rand = createRng(seed);
  const p = (x: number, y: number): [number, number] => [x * H, y * H];
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // Contact shadow on whatever it stands on.
  const sh = ctx.createRadialGradient(0.66 * H, 1.0 * H, 0, 0.66 * H, 1.0 * H, 0.74 * H);
  sh.addColorStop(0, "rgba(0, 0, 0, 0.55)");
  sh.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.save();
  ctx.translate(0, H);
  ctx.scale(1, 0.09);
  ctx.translate(0, -H);
  ctx.fillStyle = sh;
  ctx.fillRect(-0.2 * H, 0.2 * H, 1.8 * H, 1.6 * H);
  ctx.restore();

  // The sole and the heel: black rubber gone grey, worn round at the toe.
  ctx.beginPath();
  ctx.moveTo(...p(0.03, 0.855));
  ctx.lineTo(...p(1.27, 0.855));
  ctx.quadraticCurveTo(...p(1.31, 0.9), ...p(1.25, 0.955));
  ctx.lineTo(...p(0.46, 0.955));
  ctx.lineTo(...p(0.44, 1.0));
  ctx.lineTo(...p(0.05, 1.0));
  ctx.quadraticCurveTo(...p(0.0, 0.93), ...p(0.03, 0.855));
  ctx.closePath();
  const sole = ctx.createLinearGradient(0, 0.85 * H, 0, H);
  sole.addColorStop(0, "#4a423c");
  sole.addColorStop(0.5, "#2a2522");
  sole.addColorStop(1, "#141211");
  ctx.fillStyle = sole;
  ctx.fill();
  ctx.strokeStyle = "rgba(190, 170, 150, 0.25)";
  ctx.lineWidth = Math.max(0.6, H * 0.008);
  ctx.beginPath();
  ctx.moveTo(...p(0.05, 0.895));
  ctx.lineTo(...p(1.26, 0.895));
  ctx.stroke();
  // Tread.
  ctx.strokeStyle = "rgba(0, 0, 0, 0.5)";
  ctx.lineWidth = Math.max(0.8, H * 0.012);
  for (let x = 0.52; x < 1.24; x += 0.075) {
    ctx.beginPath();
    ctx.moveTo(...p(x, 0.925));
    ctx.lineTo(...p(x - 0.012, 0.955));
    ctx.stroke();
  }
  for (let x = 0.09; x < 0.44; x += 0.075) {
    ctx.beginPath();
    ctx.moveTo(...p(x, 0.95));
    ctx.lineTo(...p(x - 0.012, 1.0));
    ctx.stroke();
  }

  // The leather upper.
  upperPath(ctx, H);
  const g = ctx.createLinearGradient(0.1 * H, 0, 1.2 * H, 0.9 * H);
  g.addColorStop(0, "#5b3f29");
  g.addColorStop(0.4, "#7a5637");
  g.addColorStop(0.75, "#6a4a30");
  g.addColorStop(1, "#4a3220");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  upperPath(ctx, H);
  ctx.clip();
  // Form: darker underneath and at the back, the dusk catching the front of the shaft and the toe.
  const form = ctx.createLinearGradient(0, 0, 0, H);
  form.addColorStop(0, "rgba(20, 10, 4, 0)");
  form.addColorStop(0.55, "rgba(20, 10, 4, 0.05)");
  form.addColorStop(1, "rgba(14, 7, 3, 0.62)");
  ctx.fillStyle = form;
  ctx.fillRect(0, 0, 1.4 * H, H);
  const backShade = ctx.createLinearGradient(0, 0, 0.5 * H, 0);
  backShade.addColorStop(0, "rgba(16, 8, 3, 0.55)");
  backShade.addColorStop(1, "rgba(16, 8, 3, 0)");
  ctx.fillStyle = backShade;
  ctx.fillRect(0, 0, 1.4 * H, H);
  const toe = ctx.createRadialGradient(1.02 * H, 0.6 * H, 0, 1.02 * H, 0.66 * H, 0.3 * H);
  toe.addColorStop(0, "rgba(214, 170, 130, 0.5)");
  toe.addColorStop(1, "rgba(214, 170, 130, 0)");
  ctx.fillStyle = toe;
  ctx.fillRect(0.6 * H, 0.3 * H, 0.8 * H, 0.6 * H);
  const shaft = ctx.createLinearGradient(0.38 * H, 0, 0.62 * H, 0);
  shaft.addColorStop(0, "rgba(206, 160, 122, 0)");
  shaft.addColorStop(1, "rgba(206, 160, 122, 0.32)");
  ctx.fillStyle = shaft;
  ctx.fillRect(0.3 * H, 0, 0.4 * H, 0.5 * H);
  // Scuffs: the toe and the heel worn pale, grain lifted in patches.
  for (let i = 0; i < 26; i++) {
    const onToe = i < 15;
    const x = (onToe ? 0.9 + rand() * 0.36 : 0.04 + rand() * 0.3) * H;
    const y = (onToe ? 0.56 + rand() * 0.28 : 0.55 + rand() * 0.3) * H;
    const r = H * (0.015 + rand() * 0.045);
    const m = ctx.createRadialGradient(x, y, 0, x, y, r);
    m.addColorStop(0, "rgba(196, 164, 128, 0.42)");
    m.addColorStop(1, "rgba(196, 164, 128, 0)");
    ctx.fillStyle = m;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.lineWidth = Math.max(0.5, H * 0.006);
  for (let i = 0; i < 30; i++) {
    const x = (0.08 + rand() * 1.15) * H;
    const y = (0.2 + rand() * 0.64) * H;
    const l = H * (0.02 + rand() * 0.07);
    const a = -0.5 + rand() * 1.0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.strokeStyle = rand() < 0.6 ? "rgba(214, 186, 150, 0.28)" : "rgba(24, 12, 5, 0.35)";
    ctx.stroke();
  }
  // Creases where the foot bent it, across the instep and the ankle.
  ctx.lineWidth = Math.max(0.8, H * 0.011);
  for (const [x0, y0, x1, y1, bend] of [
    [0.7, 0.5, 0.92, 0.84, 0.08],
    [0.78, 0.51, 1.0, 0.8, 0.07],
    [0.62, 0.46, 0.8, 0.84, 0.06],
    [0.1, 0.42, 0.52, 0.36, -0.05],
    [0.09, 0.52, 0.56, 0.47, -0.04],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(...p(x0, y0));
    ctx.quadraticCurveTo(...p((x0 + x1) / 2 + bend, (y0 + y1) / 2 - bend), ...p(x1, y1));
    ctx.strokeStyle = "rgba(22, 11, 4, 0.42)";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(...p(x0 + 0.012, y0 + 0.012));
    ctx.quadraticCurveTo(...p((x0 + x1) / 2 + bend + 0.012, (y0 + y1) / 2 - bend + 0.012), ...p(x1 + 0.012, y1 + 0.012));
    ctx.strokeStyle = "rgba(210, 176, 140, 0.2)";
    ctx.stroke();
  }
  // Seams: the heel counter and the toe cap, stitched.
  ctx.setLineDash([H * 0.022, H * 0.02]);
  ctx.lineWidth = Math.max(0.6, H * 0.008);
  ctx.strokeStyle = "rgba(226, 204, 170, 0.38)";
  ctx.beginPath();
  ctx.moveTo(...p(0.3, 0.86));
  ctx.quadraticCurveTo(...p(0.34, 0.6), ...p(0.07, 0.5));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(...p(0.9, 0.86));
  ctx.quadraticCurveTo(...p(0.9, 0.62), ...p(1.02, 0.535));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(...p(0.1, 0.12));
  ctx.quadraticCurveTo(...p(0.3, 0.17), ...p(0.5, 0.11));
  ctx.stroke();
  ctx.setLineDash([]);
  // Dust and dried mud along the bottom.
  const dust = ctx.createLinearGradient(0, 0.7 * H, 0, 0.88 * H);
  dust.addColorStop(0, "rgba(190, 160, 130, 0)");
  dust.addColorStop(1, "rgba(190, 160, 130, 0.3)");
  ctx.fillStyle = dust;
  ctx.fillRect(0, 0.7 * H, 1.4 * H, 0.2 * H);
  ctx.restore();

  // The mouth of the boot: dark inside, then the soil heaped in it.
  ctx.beginPath();
  ctx.ellipse(0.29 * H, 0.085 * H, 0.215 * H, 0.05 * H, -0.03, 0, Math.PI * 2);
  ctx.fillStyle = "#170e08";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(...p(0.09, 0.09));
  ctx.bezierCurveTo(...p(0.16, 0.035), ...p(0.4, 0.02), ...p(0.5, 0.085));
  ctx.bezierCurveTo(...p(0.42, 0.135), ...p(0.16, 0.135), ...p(0.09, 0.09));
  ctx.closePath();
  const soil = ctx.createLinearGradient(0, 0.03 * H, 0, 0.13 * H);
  soil.addColorStop(0, "#4a3320");
  soil.addColorStop(1, "#22150c");
  ctx.fillStyle = soil;
  ctx.fill();
  for (let i = 0; i < 22; i++) {
    const x = (0.13 + rand() * 0.34) * H;
    const y = (0.055 + rand() * 0.06) * H;
    ctx.fillStyle = rand() < 0.5 ? "rgba(120, 88, 58, 0.7)" : "rgba(16, 9, 4, 0.7)";
    const s = Math.max(0.8, H * (0.008 + rand() * 0.012));
    ctx.fillRect(x, y, s, s);
  }
  // The front lip of the collar, over the soil's near edge.
  ctx.beginPath();
  ctx.moveTo(...p(0.075, 0.1));
  ctx.quadraticCurveTo(...p(0.3, 0.165), ...p(0.515, 0.095));
  ctx.strokeStyle = "#6f4e33";
  ctx.lineWidth = Math.max(1.4, H * 0.03);
  ctx.stroke();
  ctx.strokeStyle = "rgba(224, 190, 150, 0.4)";
  ctx.lineWidth = Math.max(0.6, H * 0.007);
  ctx.stroke();

  // Eyelets and what is left of the lace.
  const eyes: [number, number][] = [
    [0.575, 0.13],
    [0.585, 0.22],
    [0.61, 0.31],
    [0.66, 0.4],
  ];
  ctx.strokeStyle = "#c9b79a";
  ctx.lineWidth = Math.max(0.9, H * 0.014);
  ctx.beginPath();
  eyes.forEach(([x, y], i) => {
    const q = p(x - (i % 2 ? 0.075 : 0.02), y + 0.02);
    if (i === 0) ctx.moveTo(...p(x, y));
    ctx.lineTo(...q);
    ctx.lineTo(...p(x, y + 0.005));
  });
  ctx.stroke();
  // The loose end, hanging down the side.
  ctx.beginPath();
  ctx.moveTo(...p(0.575, 0.13));
  ctx.bezierCurveTo(...p(0.72, 0.1), ...p(0.74, 0.3), ...p(0.7, 0.44));
  ctx.strokeStyle = "#b8a587";
  ctx.stroke();
  for (const [x, y] of eyes) {
    ctx.beginPath();
    ctx.arc(x * H, y * H, Math.max(1.1, H * 0.02), 0, Math.PI * 2);
    ctx.fillStyle = "#8d8474";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x * H, y * H, Math.max(0.5, H * 0.009), 0, Math.PI * 2);
    ctx.fillStyle = "#17110c";
    ctx.fill();
  }
  // Rim light along the top of the toe and the front of the shaft (the dusk sky).
  ctx.beginPath();
  ctx.moveTo(...p(0.6, 0.08));
  ctx.bezierCurveTo(...p(0.6, 0.26), ...p(0.66, 0.42), ...p(0.8, 0.5));
  ctx.bezierCurveTo(...p(0.98, 0.52), ...p(1.2, 0.56), ...p(1.262, 0.73));
  ctx.strokeStyle = "rgba(244, 196, 190, 0.55)";
  ctx.lineWidth = Math.max(0.8, H * 0.011);
  ctx.stroke();
}

/**
 * The seedling. Context in CSS px with the origin at its foot; `U` = one stem
 * unit in px. Stem first, then the leaves from the lowest up.
 */
export function drawPlant(ctx: Ctx, U: number, stem: readonly StemPoint[], leaves: readonly LeafPose[]): void {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // The stem: thicker and paler at the foot, thin and fresh at the tip.
  for (let i = 1; i < stem.length; i++) {
    const t = i / (stem.length - 1);
    ctx.beginPath();
    ctx.moveTo(stem[i - 1].x * U, stem[i - 1].y * U);
    ctx.lineTo(stem[i].x * U, stem[i].y * U);
    ctx.strokeStyle = t < 0.25 ? "#8fae62" : t < 0.7 ? "#9cc86a" : "#aedb78";
    ctx.lineWidth = Math.max(1.3, U * (0.062 - 0.03 * t));
    ctx.stroke();
  }
  // A lit edge on the right of the stem.
  ctx.beginPath();
  stem.forEach((s, i) => (i ? ctx.lineTo(s.x * U + 0.6, s.y * U) : ctx.moveTo(s.x * U + 0.6, s.y * U)));
  ctx.strokeStyle = "rgba(226, 250, 186, 0.6)";
  ctx.lineWidth = Math.max(0.5, U * 0.012);
  ctx.stroke();
  for (const l of leaves) drawLeaf(ctx, U, l);
}

function drawLeaf(ctx: Ctx, U: number, l: LeafPose): void {
  const len = l.length * U;
  if (len < 0.6) return;
  const w = len * 0.44 * l.face;
  ctx.save();
  ctx.translate(l.x * U, l.y * U);
  ctx.rotate(l.angle);
  // A short stalk, then the blade: rounded, widest below the middle, a small point.
  const stalk = len * 0.12;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -stalk);
  ctx.strokeStyle = "#a5d072";
  ctx.lineWidth = Math.max(0.9, U * 0.022);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -stalk);
  ctx.bezierCurveTo(w * 1.25, -stalk - len * 0.18, w * 1.05, -len * 0.82, 0, -len);
  ctx.bezierCurveTo(-w * 1.05, -len * 0.82, -w * 1.25, -stalk - len * 0.18, 0, -stalk);
  ctx.closePath();
  // Lit from the picture's side (the right in leaf space is fine: leaves turn all ways).
  const g = ctx.createLinearGradient(-w, 0, w, 0);
  g.addColorStop(0, "#4e9c3a");
  g.addColorStop(0.5, "#79c84e");
  g.addColorStop(1, "#b5ec7a");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(40, 92, 34, 0.55)";
  ctx.lineWidth = 0.7;
  ctx.stroke();
  // Midrib and two pairs of veins.
  ctx.beginPath();
  ctx.moveTo(0, -stalk);
  ctx.lineTo(0, -len * 0.93);
  ctx.strokeStyle = "rgba(226, 250, 190, 0.75)";
  ctx.lineWidth = Math.max(0.6, len * 0.028);
  ctx.stroke();
  if (len > 9 && l.face > 0.45) {
    ctx.strokeStyle = "rgba(226, 250, 190, 0.3)";
    ctx.lineWidth = 0.6;
    for (const k of [0.38, 0.62]) {
      ctx.beginPath();
      ctx.moveTo(0, -len * k);
      ctx.lineTo(w * 0.62, -len * (k + 0.16));
      ctx.moveTo(0, -len * k);
      ctx.lineTo(-w * 0.62, -len * (k + 0.16));
      ctx.stroke();
    }
  }
  ctx.restore();
}
