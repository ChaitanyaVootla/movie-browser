/**
 * Painting the hat, once, into a sprite. Our own drawing: an old brown cowboy
 * hat seen from the side and a little above: a wide brim rolled up at both
 * ends, a pinched crown, a darker band, pale lacing round the brim's edge;
 * the felt scuffed, sweat-stained and gone pale where hands take it.
 *
 * Hat space: x -0.5..0.5 (brim tip to tip), y up negative, scaled by its width S px.
 * The origin is the hook point: where a letter's corner sits inside the crown.
 */

import { createRng } from "../kit/rng";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** The sprite's box round the hook point, in hat widths: left, top, width, height. */
export const HAT_BOX = { left: -0.56, top: -0.3, width: 1.12, height: 0.62 };

/** The red-brown of the one he wears in the picture, in open daylight. */
const FELT = { light: "#ad6640", mid: "#86452a", dark: "#562819", deep: "#33170d" };

function brimPath(ctx: Ctx, S: number): void {
  const p = (x: number, y: number): [number, number] => [x * S, y * S];
  ctx.beginPath();
  // The far edge, left tip to right tip: almost level, dipping behind the crown.
  ctx.moveTo(...p(-0.5, 0.02));
  ctx.bezierCurveTo(...p(-0.42, 0.075), ...p(-0.26, 0.1), ...p(0, 0.105));
  ctx.bezierCurveTo(...p(0.26, 0.1), ...p(0.42, 0.075), ...p(0.5, 0.02));
  // The right roll, then the near edge sweeping low across the front.
  ctx.bezierCurveTo(...p(0.53, 0.07), ...p(0.47, 0.17), ...p(0.36, 0.215));
  ctx.bezierCurveTo(...p(0.2, 0.275), ...p(-0.2, 0.275), ...p(-0.36, 0.215));
  ctx.bezierCurveTo(...p(-0.47, 0.17), ...p(-0.53, 0.07), ...p(-0.5, 0.02));
  ctx.closePath();
}

function crownPath(ctx: Ctx, S: number): void {
  const p = (x: number, y: number): [number, number] => [x * S, y * S];
  ctx.beginPath();
  ctx.moveTo(...p(-0.235, 0.15));
  // Up the left side, leaning in; the top pinched front to back, lower in the middle.
  ctx.bezierCurveTo(...p(-0.25, 0.02), ...p(-0.225, -0.14), ...p(-0.19, -0.2));
  ctx.bezierCurveTo(...p(-0.16, -0.25), ...p(-0.09, -0.26), ...p(-0.045, -0.225));
  ctx.quadraticCurveTo(...p(0, -0.195), ...p(0.045, -0.225));
  ctx.bezierCurveTo(...p(0.09, -0.26), ...p(0.16, -0.25), ...p(0.19, -0.2));
  ctx.bezierCurveTo(...p(0.225, -0.14), ...p(0.25, 0.02), ...p(0.235, 0.15));
  // Its foot on the brim: the near half of an ellipse.
  ctx.bezierCurveTo(...p(0.15, 0.2), ...p(-0.15, 0.2), ...p(-0.235, 0.15));
  ctx.closePath();
}

/** The hat. Context origin: the hook point; S = its width in px. */
export function paintHat(ctx: Ctx, S: number, seed: number): void {
  const rand = createRng(seed);
  const p = (x: number, y: number): [number, number] => [x * S, y * S];
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // The brim: its top face.
  brimPath(ctx, S);
  const bg = ctx.createLinearGradient(-0.4 * S, 0, 0.45 * S, 0.25 * S);
  bg.addColorStop(0, FELT.light);
  bg.addColorStop(0.45, FELT.mid);
  bg.addColorStop(1, FELT.dark);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.save();
  brimPath(ctx, S);
  ctx.clip();
  // The rolled ends turn their undersides to us: darker.
  for (const s of [-1, 1]) {
    const g = ctx.createLinearGradient(s * 0.33 * S, 0, s * 0.52 * S, 0);
    g.addColorStop(0, "rgba(40, 22, 8, 0)");
    g.addColorStop(0.55, "rgba(40, 22, 8, 0.55)");
    g.addColorStop(1, "rgba(40, 22, 8, 0.2)");
    ctx.fillStyle = g;
    ctx.fillRect(s > 0 ? 0.3 * S : -0.56 * S, -0.05 * S, 0.26 * S, 0.4 * S);
  }
  // The crown's shadow on the brim.
  const cs = ctx.createRadialGradient(0.04 * S, 0.17 * S, 0, 0.04 * S, 0.17 * S, 0.3 * S);
  cs.addColorStop(0, "rgba(20, 10, 3, 0.6)");
  cs.addColorStop(1, "rgba(20, 10, 3, 0)");
  ctx.save();
  ctx.scale(1, 0.4);
  ctx.fillStyle = cs;
  ctx.fillRect(-0.4 * S, 0, 0.9 * S, 0.9 * S);
  ctx.restore();
  // The light along the near edge where the brim turns down.
  ctx.strokeStyle = "rgba(226, 180, 120, 0.4)";
  ctx.lineWidth = Math.max(1, S * 0.02);
  ctx.beginPath();
  ctx.moveTo(...p(-0.34, 0.2));
  ctx.bezierCurveTo(...p(-0.2, 0.25), ...p(0.0, 0.257), ...p(0.1, 0.252));
  ctx.stroke();
  ctx.restore();
  // The edge's thickness and the lacing: pale whip-stitches all round the near edge.
  ctx.strokeStyle = FELT.deep;
  ctx.lineWidth = Math.max(1, S * 0.014);
  brimPath(ctx, S);
  ctx.stroke();
  ctx.strokeStyle = "rgba(232, 208, 160, 0.9)";
  ctx.lineWidth = Math.max(0.8, S * 0.011);
  const edge = (t: number): [number, number] => {
    // The near edge from the left roll round to the right roll.
    const a = Math.PI * (1 - t);
    return [Math.cos(a) * 0.468 * S, (0.085 + Math.sin(a) * 0.155 + Math.abs(Math.cos(a)) ** 3 * -0.04) * S];
  };
  for (let i = 0; i <= 30; i++) {
    const t = 0.03 + (i / 30) * 0.94;
    const [x, y] = edge(t);
    const [x2, y2] = edge(t + 0.008);
    // A stitch crosses the edge at a slant; a few are missing.
    if (rand() < 0.1) continue;
    const nx = -(y2 - y);
    const ny = x2 - x;
    const n = Math.hypot(nx, ny) || 1;
    ctx.beginPath();
    ctx.moveTo(x - (nx / n) * S * 0.004, y - (ny / n) * S * 0.004);
    ctx.lineTo(x + (x2 - x) * 1.6 - (nx / n) * S * 0.028, y + (y2 - y) * 1.6 - (ny / n) * S * 0.028);
    ctx.stroke();
  }

  // The crown.
  crownPath(ctx, S);
  const cg = ctx.createLinearGradient(-0.24 * S, -0.2 * S, 0.26 * S, 0.1 * S);
  cg.addColorStop(0, "#b56c44");
  cg.addColorStop(0.4, FELT.mid);
  cg.addColorStop(1, FELT.dark);
  ctx.fillStyle = cg;
  ctx.fill();
  ctx.save();
  crownPath(ctx, S);
  ctx.clip();
  // The pinch: a dark crease down from the top, a soft dent each side of it.
  const crease = ctx.createLinearGradient(-0.06 * S, 0, 0.07 * S, 0);
  crease.addColorStop(0, "rgba(30, 16, 5, 0)");
  crease.addColorStop(0.45, "rgba(30, 16, 5, 0.6)");
  crease.addColorStop(0.6, "rgba(30, 16, 5, 0.25)");
  crease.addColorStop(1, "rgba(200, 150, 95, 0.18)");
  ctx.fillStyle = crease;
  ctx.beginPath();
  ctx.moveTo(...p(-0.06, -0.26));
  ctx.lineTo(...p(0.07, -0.26));
  ctx.quadraticCurveTo(...p(0.03, -0.1), ...p(0.005, 0.0));
  ctx.quadraticCurveTo(...p(-0.03, -0.1), ...p(-0.06, -0.26));
  ctx.fill();
  for (const s of [-1, 1]) {
    const d = ctx.createRadialGradient(s * 0.115 * S, -0.1 * S, 0, s * 0.115 * S, -0.1 * S, 0.085 * S);
    d.addColorStop(0, "rgba(30, 16, 5, 0.42)");
    d.addColorStop(1, "rgba(30, 16, 5, 0)");
    ctx.fillStyle = d;
    ctx.fillRect(s * 0.115 * S - 0.09 * S, -0.2 * S, 0.18 * S, 0.2 * S);
  }
  // The round of it: darker down the right side, lit on the left shoulder.
  const round = ctx.createLinearGradient(-0.25 * S, 0, 0.25 * S, 0);
  round.addColorStop(0, "rgba(255, 214, 160, 0.16)");
  round.addColorStop(0.35, "rgba(0, 0, 0, 0)");
  round.addColorStop(1, "rgba(20, 10, 3, 0.55)");
  ctx.fillStyle = round;
  ctx.fillRect(-0.26 * S, -0.3 * S, 0.52 * S, 0.52 * S);
  // The band: darker leather, with a row of pale stitches.
  ctx.beginPath();
  ctx.moveTo(...p(-0.245, 0.07));
  ctx.bezierCurveTo(...p(-0.15, 0.125), ...p(0.15, 0.125), ...p(0.245, 0.07));
  ctx.lineTo(...p(0.24, 0.16));
  ctx.bezierCurveTo(...p(0.15, 0.21), ...p(-0.15, 0.21), ...p(-0.24, 0.16));
  ctx.closePath();
  const band = ctx.createLinearGradient(-0.24 * S, 0, 0.24 * S, 0);
  band.addColorStop(0, "#4a2414");
  band.addColorStop(0.35, "#5b2e1a");
  band.addColorStop(1, "#22100a");
  ctx.fillStyle = band;
  ctx.fill();
  ctx.strokeStyle = "rgba(226, 198, 150, 0.6)";
  ctx.lineWidth = Math.max(0.7, S * 0.007);
  ctx.setLineDash([S * 0.016, S * 0.014]);
  ctx.beginPath();
  ctx.moveTo(...p(-0.235, 0.09));
  ctx.bezierCurveTo(...p(-0.15, 0.142), ...p(0.15, 0.142), ...p(0.235, 0.09));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  ctx.strokeStyle = FELT.deep;
  ctx.lineWidth = Math.max(1, S * 0.012);
  crownPath(ctx, S);
  ctx.stroke();

  // Wear, on the felt only: scuffs, a sweat line above the band, dust, the pale places hands take it by.
  ctx.globalCompositeOperation = "source-atop";
  for (let i = 0; i < Math.round(S * 1.6); i++) {
    const x = (rand() - 0.5) * 1.05 * S;
    const y = (-0.27 + rand() * 0.56) * S;
    const r = S * (0.004 + rand() * 0.014);
    ctx.fillStyle = rand() < 0.55 ? `rgba(226, 190, 140, ${0.03 + rand() * 0.08})` : `rgba(30, 16, 5, ${0.03 + rand() * 0.09})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r * (1 + rand() * 2), r, rand() * 3, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(34, 18, 6, 0.32)";
  ctx.lineWidth = S * 0.03;
  ctx.beginPath();
  ctx.moveTo(...p(-0.23, 0.04));
  ctx.bezierCurveTo(...p(-0.14, 0.09), ...p(0.14, 0.09), ...p(0.23, 0.04));
  ctx.stroke();
  for (const [hx, hy, hr] of [
    [-0.15, -0.21, 0.07],
    [0.13, -0.22, 0.05],
    [-0.4, 0.09, 0.08],
    [-0.12, 0.23, 0.09],
  ] as const) {
    const g = ctx.createRadialGradient(hx * S, hy * S, 0, hx * S, hy * S, hr * S);
    g.addColorStop(0, "rgba(236, 204, 158, 0.36)");
    g.addColorStop(1, "rgba(236, 204, 158, 0)");
    ctx.fillStyle = g;
    ctx.fillRect((hx - hr) * S, (hy - hr) * S, 2 * hr * S, 2 * hr * S);
  }
  for (let i = 0; i < 12; i++) {
    const x = (rand() - 0.5) * 0.9 * S;
    const y = (-0.2 + rand() * 0.42) * S;
    const a = rand() * 3;
    const len = S * (0.02 + rand() * 0.06);
    ctx.strokeStyle = `rgba(240, 214, 170, ${0.12 + rand() * 0.2})`;
    ctx.lineWidth = Math.max(0.5, S * 0.005);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";
}
