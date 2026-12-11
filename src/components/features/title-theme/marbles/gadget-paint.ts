/**
 * Painting the Trinity "gadget" and its tower frame. Our own drawing, after
 * the photographs of the device in its shot cab: a heavy steel sphere made of
 * bolted plates, studded with small detonator boxes, every one with a pair of
 * cables running over the surface to firing units on its flank; slung on a
 * hoist chain inside a frame of riveted angle iron over a plank floor. A
 * strapped-on counter shows the seconds.
 *
 * Gadget space: the sphere's centre is the origin, its radius is R px, y down.
 * The frame, the sphere (with its chain, so it can swing) and the counter's
 * digits are painted into separate canvases.
 */

import { weather } from "../idol/paint";
import { createRng, type Rng } from "../kit/rng";

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;

/** The frame, in sphere radii: half-width of the posts, the top beam's y, the floor's y. */
export const FRAME = { half: 1.42, top: -1.78, floor: 1.16, foot: 1.34 };
/** The counter's window on the sphere (centre and size, radii). */
export const CLOCK = { x: -0.1, y: 0.33, w: 0.86, h: 0.34 };
/** How far the viewer looks down on the sphere, radians. */
const TILT = 0.2;

interface P3 {
  x: number;
  y: number;
  z: number;
}

/** A point of the unit sphere at longitude/latitude (radians), as seen (x right, y down, z toward the viewer). */
export function onSphere(lon: number, lat: number): P3 {
  const cl = Math.cos(lat);
  const x = cl * Math.sin(lon);
  const y0 = Math.sin(lat);
  const z0 = cl * Math.cos(lon);
  // Tip the top toward the viewer.
  return { x, y: -(y0 * Math.cos(TILT) - z0 * Math.sin(TILT)), z: y0 * Math.sin(TILT) + z0 * Math.cos(TILT) };
}

/** Points along the great circle from a to b (unit vectors), lifted `lift` off the surface in the middle. */
function arc(a: P3, b: P3, n: number, lift: number): P3[] {
  const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
  const om = Math.acos(dot);
  const out: P3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const s0 = om < 1e-4 ? 1 - t : Math.sin((1 - t) * om) / Math.sin(om);
    const s1 = om < 1e-4 ? t : Math.sin(t * om) / Math.sin(om);
    const k = 1 + lift * Math.sin(t * Math.PI);
    out.push({ x: (a.x * s0 + b.x * s1) * k, y: (a.y * s0 + b.y * s1) * k, z: (a.z * s0 + b.z * s1) * k });
  }
  return out;
}

function strokeFront(ctx: Ctx, R: number, pts: P3[], minZ = 0.02): void {
  let open = false;
  ctx.beginPath();
  for (const p of pts) {
    if (p.z < minZ) {
      open = false;
      continue;
    }
    if (open) ctx.lineTo(p.x * R, p.y * R);
    else ctx.moveTo(p.x * R, p.y * R);
    open = true;
  }
  ctx.stroke();
}

/** Where the detonators sit: spread evenly over the whole sphere (the ones on the far side are not drawn). */
export function detonators(count = 46): P3[] {
  const out: P3[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const lat = Math.asin(1 - (2 * (i + 0.5)) / count);
    out.push(onSphere(i * golden, lat));
  }
  return out;
}

function lattice(ctx: Ctx, R: number, x: number, y0: number, y1: number, rand: Rng): void {
  const w = 0.2 * R;
  // Two angle irons and the lacing between them.
  for (const dx of [-w / 2, w / 2]) {
    const g = ctx.createLinearGradient(x + dx - R * 0.03, 0, x + dx + R * 0.03, 0);
    g.addColorStop(0, "#54463a");
    g.addColorStop(0.5, "#3a3029");
    g.addColorStop(1, "#1d1815");
    ctx.fillStyle = g;
    ctx.fillRect(x + dx - R * 0.03, y0, R * 0.06, y1 - y0);
  }
  ctx.strokeStyle = "#2f2721";
  ctx.lineWidth = Math.max(1, R * 0.03);
  const step = w * 1.15;
  let flip = false;
  for (let y = y0; y < y1 - step * 0.5; y += step) {
    ctx.beginPath();
    ctx.moveTo(x + (flip ? w / 2 : -w / 2), y);
    ctx.lineTo(x + (flip ? -w / 2 : w / 2), Math.min(y1, y + step));
    ctx.stroke();
    flip = !flip;
    // Rivets at the joints.
    ctx.fillStyle = `rgba(150, 128, 104, ${0.5 + rand() * 0.4})`;
    for (const dx of [-w / 2, w / 2]) {
      ctx.beginPath();
      ctx.arc(x + dx, y, Math.max(0.6, R * 0.014), 0, TAU);
      ctx.fill();
    }
  }
}

/** The tower frame, the floor and the hoist beam. Context origin: the sphere's rest centre. */
export function paintFrame(ctx: Ctx, R: number, seed: number): void {
  const rand = createRng(seed);
  const { half, top, floor, foot } = FRAME;
  ctx.lineCap = "round";
  // Cross-bracing behind the sphere: thin rods, corner to corner.
  ctx.strokeStyle = "#2a231e";
  ctx.lineWidth = Math.max(1, R * 0.028);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * half * R, (top + 0.2) * R);
    ctx.lineTo(-s * half * R, floor * R);
    ctx.stroke();
  }
  // A back rail at mid height.
  ctx.fillStyle = "#2b2420";
  ctx.fillRect(-half * R, -0.16 * R, 2 * half * R, R * 0.06);
  lattice(ctx, R, -half * R, top * R, foot * R, rand);
  lattice(ctx, R, half * R, top * R, foot * R, rand);
  // The hoist beam: an I-section with a row of rivets, and the block the chain runs from.
  const bh = 0.17 * R;
  const bg = ctx.createLinearGradient(0, top * R - bh / 2, 0, top * R + bh / 2);
  bg.addColorStop(0, "#66564a");
  bg.addColorStop(0.2, "#40352d");
  bg.addColorStop(0.8, "#2b2420");
  bg.addColorStop(1, "#4a3d33");
  ctx.fillStyle = bg;
  ctx.fillRect(-(half + 0.2) * R, top * R - bh / 2, 2 * (half + 0.2) * R, bh);
  ctx.fillStyle = "rgba(168, 146, 120, 0.7)";
  for (let x = -(half + 0.1); x <= half + 0.1; x += 0.17) {
    ctx.beginPath();
    ctx.arc(x * R, top * R, Math.max(0.6, R * 0.015), 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = "#231d19";
  ctx.beginPath();
  ctx.roundRect(-0.11 * R, top * R + bh / 2 - 1, 0.22 * R, 0.2 * R, R * 0.03);
  ctx.fill();
  // The floor: heavy planks on a steel channel, seen edge on with a little of their top.
  const fy = floor * R;
  ctx.fillStyle = "#4a3b2c";
  ctx.beginPath();
  ctx.moveTo(-(half + 0.16) * R, fy);
  ctx.lineTo(-(half + 0.02) * R, fy - 0.09 * R);
  ctx.lineTo((half + 0.02) * R, fy - 0.09 * R);
  ctx.lineTo((half + 0.16) * R, fy);
  ctx.closePath();
  ctx.fill();
  const pg = ctx.createLinearGradient(0, fy, 0, fy + 0.13 * R);
  pg.addColorStop(0, "#6a5740");
  pg.addColorStop(1, "#33281d");
  ctx.fillStyle = pg;
  ctx.fillRect(-(half + 0.16) * R, fy, 2 * (half + 0.16) * R, 0.13 * R);
  ctx.strokeStyle = "rgba(12, 9, 6, 0.8)";
  ctx.lineWidth = Math.max(0.6, R * 0.012);
  for (let x = -half; x <= half; x += 0.36 + rand() * 0.08) {
    ctx.beginPath();
    ctx.moveTo(x * R, fy - 0.085 * R);
    ctx.lineTo((x - 0.03) * R, fy + 0.13 * R);
    ctx.stroke();
  }
  ctx.fillStyle = "#231d19";
  ctx.fillRect(-(half + 0.1) * R, fy + 0.13 * R, 2 * (half + 0.1) * R, 0.06 * R);
  // The cradle under the sphere: two chocks.
  for (const s of [-1, 1]) {
    ctx.fillStyle = "#3b2f25";
    ctx.beginPath();
    ctx.moveTo(s * 0.62 * R, fy - 0.08 * R);
    ctx.lineTo(s * 0.3 * R, fy - 0.08 * R);
    ctx.lineTo(s * 0.5 * R, fy - 0.3 * R);
    ctx.closePath();
    ctx.fill();
  }
  // Firing cables down the right post to the floor, loosely tied.
  ctx.strokeStyle = "#131110";
  ctx.lineWidth = Math.max(1, R * 0.035);
  for (let i = 0; i < 3; i++) {
    const x0 = (half - 0.16 - i * 0.05) * R;
    ctx.beginPath();
    ctx.moveTo(x0, (0.2 + i * 0.05) * R);
    ctx.bezierCurveTo(x0 + 0.1 * R, 0.6 * R, x0 - 0.12 * R, 0.85 * R, x0 + (0.04 - i * 0.07) * R, fy - 0.07 * R);
    ctx.stroke();
  }
  // The fire is to the right: a warm edge on what faces it; soot and rust everywhere else.
  ctx.globalCompositeOperation = "source-atop";
  const warm = ctx.createLinearGradient(-half * R, 0, (half + 0.3) * R, 0);
  warm.addColorStop(0, "rgba(0, 0, 0, 0.25)");
  warm.addColorStop(0.7, "rgba(255, 140, 50, 0)");
  warm.addColorStop(1, "rgba(255, 150, 60, 0.3)");
  ctx.fillStyle = warm;
  ctx.fillRect(-(half + 0.4) * R, (top - 0.2) * R, 2 * (half + 0.4) * R, (foot - top + 0.4) * R);
  for (let i = 0; i < 90; i++) {
    const x = (rand() * 2 - 1) * (half + 0.2) * R;
    const y = (top + rand() * (foot - top)) * R;
    const r = R * (0.02 + rand() * 0.07);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() < 0.6 ? `rgba(120, 62, 26, ${0.2 + rand() * 0.3})` : `rgba(8, 6, 5, ${0.2 + rand() * 0.3})`);
    g.addColorStop(1, "rgba(60, 30, 12, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  ctx.globalCompositeOperation = "source-over";
  weather(ctx, seed, 0.9);
}

/**
 * The sphere with everything on it, and the chain it hangs from (up to the hoist block).
 * Context origin: the sphere's centre.
 */
export function paintSphere(ctx: Ctx, R: number, seed: number): void {
  const rand = createRng(seed + 31);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // The chain: links from the lifting eye up to the block.
  const chainTop = (FRAME.top + 0.25) * R;
  const link = Math.max(3, R * 0.075);
  for (let y = -R * 1.04, i = 0; y > chainTop; y -= link * 0.8, i++) {
    ctx.strokeStyle = i % 2 ? "#5d5148" : "#2c2622";
    ctx.lineWidth = Math.max(1, R * 0.03);
    ctx.beginPath();
    ctx.ellipse(0, y, i % 2 ? link * 0.16 : link * 0.3, link * 0.5, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = "#2a2420";
  ctx.beginPath();
  ctx.roundRect(-0.09 * R, -1.09 * R, 0.18 * R, 0.15 * R, R * 0.02);
  ctx.fill();

  // The ball: dull grey metal, lit from the upper left.
  const body = ctx.createRadialGradient(-0.38 * R, -0.42 * R, R * 0.05, 0, 0, R * 1.02);
  body.addColorStop(0, "#a3a39c");
  body.addColorStop(0.3, "#7c7c76");
  body.addColorStop(0.7, "#4b4b48");
  body.addColorStop(1, "#1c1c1b");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, TAU);
  ctx.clip();

  // Plate seams: rings of latitude and staggered meridians between them, each a dark joint with a light lip.
  const lats = [-1.05, -0.5, 0, 0.5, 1.05];
  const seam = (pts: P3[]) => {
    ctx.strokeStyle = "rgba(10, 10, 10, 0.7)";
    ctx.lineWidth = Math.max(0.8, R * 0.016);
    strokeFront(ctx, R, pts);
    ctx.strokeStyle = "rgba(210, 210, 200, 0.16)";
    ctx.lineWidth = Math.max(0.5, R * 0.008);
    ctx.save();
    ctx.translate(R * 0.008, R * 0.012);
    strokeFront(ctx, R, pts);
    ctx.restore();
  };
  for (const lat of lats) {
    const ring: P3[] = [];
    for (let i = 0; i <= 72; i++) ring.push(onSphere((i / 72) * TAU, lat));
    seam(ring);
  }
  for (let band = 0; band < lats.length - 1; band++) {
    const n = band === 0 || band === lats.length - 2 ? 5 : 8;
    for (let k = 0; k < n; k++) {
      const lon = ((k + (band % 2) * 0.5) / n) * TAU + 0.3;
      const line: P3[] = [];
      for (let i = 0; i <= 8; i++) line.push(onSphere(lon, lats[band] + ((lats[band + 1] - lats[band]) * i) / 8));
      seam(line);
    }
  }
  // Bolts along the seams.
  for (const lat of lats) {
    for (let i = 0; i < 60; i++) {
      const p = onSphere((i / 60) * TAU, lat + 0.045);
      if (p.z < 0.1) continue;
      const r = Math.max(0.5, R * 0.011 * (0.5 + p.z * 0.5));
      ctx.fillStyle = "rgba(14, 14, 14, 0.75)";
      ctx.beginPath();
      ctx.arc(p.x * R + r * 0.4, p.y * R + r * 0.4, r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgba(190, 190, 182, ${0.35 + p.z * 0.4})`;
      ctx.beginPath();
      ctx.arc(p.x * R, p.y * R, r * 0.8, 0, TAU);
      ctx.fill();
    }
  }
  // Tape and chalk marks, a few dents, streaks of oil.
  for (let i = 0; i < 10; i++) {
    const p = onSphere((rand() - 0.5) * 2.2, (rand() - 0.5) * 1.8);
    ctx.fillStyle = `rgba(196, 180, 140, ${0.25 + rand() * 0.3})`;
    ctx.save();
    ctx.translate(p.x * R, p.y * R);
    ctx.rotate(rand() * 3);
    ctx.fillRect(-R * 0.06, -R * 0.016, R * (0.08 + rand() * 0.1), R * 0.032);
    ctx.restore();
  }
  for (let i = 0; i < 16; i++) {
    const x = (rand() - 0.5) * 1.7 * R;
    const y = (rand() - 0.6) * 1.4 * R;
    const len = R * (0.15 + rand() * 0.5);
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, `rgba(12, 10, 8, ${0.25 + rand() * 0.25})`);
    g.addColorStop(1, "rgba(12, 10, 8, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, R * (0.015 + rand() * 0.035), len);
  }

  // The firing units on its right flank: two boxes the cables run to.
  const units = [onSphere(0.62, -0.42), onSphere(0.82, -0.12)];
  const boxes = detonators();
  // Cables first (they lie under the boxes): a pair from every detonator, over the surface to the nearer unit.
  boxes.forEach((d, i) => {
    const unit = units[i % 2];
    for (const side of [-1, 1]) {
      const from = { x: d.x + side * 0.022, y: d.y + side * 0.016, z: d.z };
      const to = { x: unit.x + side * 0.03 + (rand() - 0.5) * 0.06, y: unit.y + (rand() - 0.5) * 0.08, z: unit.z };
      const pts = arc(from, to, 18, 0.035 + rand() * 0.04);
      ctx.strokeStyle = "#0c0b0a";
      ctx.lineWidth = Math.max(1.1, R * 0.03);
      strokeFront(ctx, R, pts, 0.03);
      ctx.strokeStyle = "rgba(170, 160, 146, 0.4)";
      ctx.lineWidth = Math.max(0.5, R * 0.008);
      ctx.save();
      ctx.translate(-R * 0.006, -R * 0.007);
      strokeFront(ctx, R, pts, 0.03);
      ctx.restore();
    }
  });
  // Detonator boxes: small steel cases standing off the surface, foreshortened toward the edge.
  for (const d of boxes) {
    if (d.z < 0.08) continue;
    const a = Math.atan2(d.y, d.x);
    ctx.save();
    ctx.translate(d.x * R * 1.03, d.y * R * 1.03);
    ctx.rotate(a);
    ctx.scale(0.35 + 0.65 * d.z, 1);
    const w = R * 0.115;
    const h = R * 0.085;
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(-w / 2 + R * 0.015, -h / 2 + R * 0.02, w, h);
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, "#b9b6aa");
    g.addColorStop(0.5, "#86847b");
    g.addColorStop(1, "#4d4c47");
    ctx.fillStyle = g;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = "rgba(15, 15, 14, 0.8)";
    ctx.lineWidth = Math.max(0.5, R * 0.008);
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = "#171615";
    ctx.beginPath();
    ctx.arc(-w * 0.2, 0, Math.max(0.6, R * 0.014), 0, TAU);
    ctx.arc(w * 0.2, 0, Math.max(0.6, R * 0.014), 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  for (const u of units) {
    const w = R * 0.3;
    const h = R * 0.22;
    ctx.save();
    ctx.translate(u.x * R, u.y * R);
    ctx.scale(0.75, 1);
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(-w / 2 + R * 0.03, -h / 2 + R * 0.035, w, h);
    const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    g.addColorStop(0, "#8f8d83");
    g.addColorStop(1, "#3c3b37");
    ctx.fillStyle = g;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = "#141312";
    ctx.lineWidth = Math.max(0.7, R * 0.012);
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = "#1a1917";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(-w * 0.32 + i * w * 0.21, h * 0.22, Math.max(0.6, R * 0.016), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  // The counter, strapped round the middle: a steel band, a case, a dark window for the digits, a lamp.
  const band: P3[] = [];
  for (let i = 0; i <= 60; i++) band.push(onSphere((i / 60 - 0.5) * Math.PI, -0.36));
  ctx.strokeStyle = "#2b2a28";
  ctx.lineWidth = R * 0.085;
  ctx.lineCap = "butt";
  strokeFront(ctx, R, band);
  ctx.strokeStyle = "rgba(200, 198, 188, 0.28)";
  ctx.lineWidth = Math.max(0.6, R * 0.012);
  ctx.save();
  ctx.translate(0, -R * 0.034);
  strokeFront(ctx, R, band);
  ctx.restore();
  const cw = CLOCK.w * R;
  const chh = CLOCK.h * R;
  const cx = CLOCK.x * R;
  const cy = CLOCK.y * R;
  const pad = R * 0.055;
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(cx - cw / 2 - pad + R * 0.03, cy - chh / 2 - pad + R * 0.04, cw + pad * 2, chh + pad * 2);
  const cg = ctx.createLinearGradient(0, cy - chh / 2 - pad, 0, cy + chh / 2 + pad);
  cg.addColorStop(0, "#77766e");
  cg.addColorStop(0.5, "#55544e");
  cg.addColorStop(1, "#32312e");
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.roundRect(cx - cw / 2 - pad, cy - chh / 2 - pad, cw + pad * 2, chh + pad * 2, R * 0.03);
  ctx.fill();
  ctx.strokeStyle = "#111110";
  ctx.lineWidth = Math.max(0.7, R * 0.012);
  ctx.stroke();
  ctx.fillStyle = "#b8b6aa";
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    ctx.beginPath();
    ctx.arc(cx + sx * (cw / 2 + pad * 0.45), cy + sy * (chh / 2 + pad * 0.45), Math.max(0.6, R * 0.014), 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = "#070706";
  ctx.fillRect(cx - cw / 2, cy - chh / 2, cw, chh);
  ctx.restore();

  // Shade the whole ball once more: darker underneath, the fire's glow on its right limb.
  ctx.globalCompositeOperation = "source-atop";
  const under = ctx.createLinearGradient(0, -R, 0, R);
  under.addColorStop(0.45, "rgba(0, 0, 0, 0)");
  under.addColorStop(1, "rgba(0, 0, 0, 0.5)");
  ctx.fillStyle = under;
  ctx.fillRect(-R * 1.1, -R * 1.1, R * 2.2, R * 2.2);
  const glow = ctx.createRadialGradient(R * 1.25, R * 0.2, R * 0.2, R * 1.25, R * 0.2, R * 1.05);
  glow.addColorStop(0, "rgba(255, 150, 60, 0.5)");
  glow.addColorStop(1, "rgba(255, 150, 60, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-R * 1.1, -R * 1.1, R * 2.2, R * 2.2);
  for (let i = 0; i < 60; i++) {
    const a = rand() * TAU;
    const rr = Math.sqrt(rand()) * R;
    const r = R * (0.03 + rand() * 0.1);
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() < 0.4 ? `rgba(110, 66, 30, ${0.12 + rand() * 0.2})` : `rgba(6, 6, 6, ${0.12 + rand() * 0.22})`);
    g.addColorStop(1, "rgba(20, 14, 8, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  ctx.globalCompositeOperation = "source-over";
  weather(ctx, seed + 7, 1);
}

/**
 * The counter's face: pale numerals on dark drums, and the lamp. Context origin: the window's
 * top-left; `w` x `h` in px. `lamp` 0..1.
 */
export function drawClock(ctx: Ctx, w: number, h: number, text: string, lamp: number): void {
  ctx.clearRect(-2, -2, w + 4, h + 4);
  ctx.fillStyle = "#090908";
  ctx.fillRect(0, 0, w, h);
  const cells = text.length;
  const lampW = h * 0.5;
  const cell = (w - lampW - h * 0.1) / cells;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${(h * 0.82).toFixed(1)}px "Courier New", ui-monospace, monospace`;
  for (let i = 0; i < cells; i++) {
    const x = h * 0.05 + cell * i;
    if (text[i] !== ":") {
      // A drum: lit across its middle, dark where it turns away.
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#050505");
      g.addColorStop(0.5, "#24231f");
      g.addColorStop(1, "#050505");
      ctx.fillStyle = g;
      ctx.fillRect(x + cell * 0.06, h * 0.06, cell * 0.88, h * 0.88);
    }
    ctx.fillStyle = "#e3dcc0";
    ctx.fillText(text[i], x + cell / 2, h * 0.54);
  }
  // The lamp: dull red glass, bright on a tick.
  const lx = w - lampW * 0.55;
  const g = ctx.createRadialGradient(lx, h / 2, 0, lx, h / 2, lampW * 0.5);
  g.addColorStop(0, `rgba(255, ${Math.round(70 + 110 * lamp)}, ${Math.round(40 + 60 * lamp)}, ${0.45 + 0.55 * lamp})`);
  g.addColorStop(0.55, `rgba(190, 30, 20, ${0.35 + 0.5 * lamp})`);
  g.addColorStop(1, "rgba(120, 10, 8, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(lx - lampW * 0.5, h / 2 - lampW * 0.5, lampW, lampW);
}
