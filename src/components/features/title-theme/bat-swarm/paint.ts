/** The bat's skin, painted once: red = how much light the skin lets through, green = bone and arm, blue = wrinkles and hair for light from the front. */
import { between, createRng, lerp, type Rng } from "../kit";
import { PAINT, PAINT_LAYOUT, paintU, paintV } from "./mesh";
import { along, type Bone, type V2 } from "./skeleton";

export const PAINT_SIZE = 512;

export function paintBat(canvas: HTMLCanvasElement, seed = 272): boolean {
  const S = PAINT_SIZE;
  canvas.width = canvas.height = S;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  const rng = createRng(seed);
  const at = ([x, y]: V2): V2 => [paintU(x) * S, paintV(y) * S];
  const l = PAINT_LAYOUT;
  ctx.fillStyle = "rgb(176 0 128)";
  ctx.fillRect(0, 0, S, S);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const line = (pts: readonly V2[], width: number, colour: string, alpha = 1) => {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(...at(p)) : ctx.moveTo(...at(p))));
    ctx.stroke();
  };
  const blob = (p: V2, r: number, colour: string, alpha: number) => {
    const [x, y] = at(p);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * S);
    g.addColorStop(0, colour);
    g.addColorStop(1, colour.replace(")", " / 0)"));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.fillRect(x - r * S, y - r * S, 2 * r * S, 2 * r * S);
  };

  // Thick and thin places, darker towards the body and the hem.
  ctx.globalCompositeOperation = "multiply";
  for (let i = 0; i < 70; i++) blob([between(rng, 0, 1.1), between(rng, -0.4, 0.3)], between(rng, 0.03, 0.12), rng() < 0.5 ? "rgb(150 255 200)" : "rgb(200 255 235)", 0.5);
  blob([0.02, -0.05], 0.3, "rgb(60 255 150)", 1);
  blob([0.1, 0.12], 0.16, "rgb(60 255 150)", 0.8);
  // Wrinkles: long, uneven, across the skin between the fingers, following the pull of the hand.
  const wrist = l.wrist;
  for (let i = 0; i < 240; i++) {
    const a = between(rng, -3.2, -0.05);
    const r = between(rng, 0.05, 0.66);
    const c: V2 = [wrist[0] + Math.cos(a) * r, wrist[1] + Math.sin(a) * r];
    const len = between(rng, 0.02, 0.09);
    const across = a + Math.PI / 2 + between(rng, -0.5, 0.5);
    const bow = between(rng, -0.02, 0.02);
    line([[c[0] - Math.cos(across) * len, c[1] - Math.sin(across) * len], [c[0] + Math.cos(a) * bow, c[1] + Math.sin(a) * bow], [c[0] + Math.cos(across) * len, c[1] + Math.sin(across) * len]], between(rng, 0.8, 2.2), rng() < 0.6 ? "rgb(160 255 120)" : "rgb(200 255 160)", between(rng, 0.25, 0.7));
  }
  // Blood vessels: a few that branch out from the arm and between the fingers.
  const vessel = (p: V2, dir: number, len: number, width: number, left: number): void => {
    const pts: V2[] = [p];
    let [q, d] = [p, dir];
    for (let i = 0; i < 6; i++) {
      d += between(rng, -0.32, 0.32);
      q = [q[0] + (Math.cos(d) * len) / 6, q[1] + (Math.sin(d) * len) / 6];
      pts.push(q);
      if (left > 0 && rng() < 0.42) vessel(q, d + (rng() < 0.5 ? -1 : 1) * between(rng, 0.4, 0.9), len * 0.55, width * 0.6, left - 1);
    }
    line(pts, width, "rgb(95 255 200)", 0.8);
  };
  for (const [p, d] of [[[0.2, 0.0], -1.4], [[0.32, 0.08], -1.5], [[0.45, 0.14], -1.7], [[0.14, -0.05], -1.3], [[0.6, 0.1], -1.1], [[0.7, 0.05], -0.8], [[0.62, 0.0], -1.4]] as [V2, number][]) vessel(p, d, 0.34, 2.4, 2);
  ctx.globalCompositeOperation = "source-over";

  // Bones: knuckles thicker, thinning to the tip, a light edge where the skin stretches over them.
  const boneLine = (b: Bone, w0: number, w1: number) => {
    const N = 14;
    for (let i = 0; i < N; i++) {
      const [s, t] = [i / N, (i + 1) / N];
      const knuckle = 1 + 0.5 * Math.exp(-(((s - 0.48) * 9) ** 2));
      line([along(b, s), along(b, t)], lerp(w0, w1, s) * knuckle * 1.9, "rgb(100 40 150)", 0.35);
      line([along(b, s), along(b, t)], lerp(w0, w1, s) * knuckle, "rgb(14 255 120)");
    }
  };
  boneLine(l.fifth, 6, 2.6);
  boneLine(l.fourth, 6, 2.2);
  boneLine(l.third, 7, 2.2);
  boneLine(l.lead, 5, 2.4);
  line([l.shoulder, l.elbow], 20, "rgb(10 255 120)");
  line([l.elbow, l.wrist], 12, "rgb(12 255 130)");
  line([l.wrist, l.thumb], 7, "rgb(10 255 110)");
  line([[0.05, -0.2], l.ankle], 9, "rgb(10 255 110)");
  hair(ctx, rng, S);
  ctx.globalAlpha = 1;
  return true;
}

/** Fur for the body strip, and short hair on the arm and the skin beside the body. */
function hair(ctx: CanvasRenderingContext2D, rng: Rng, S: number): void {
  const top = (PAINT.wingV + 0.004) * S;
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgb(0 255 70)";
  ctx.fillRect(0, top, S, S - top);
  for (let i = 0; i < 1500; i++) {
    const [x, y] = [rng() * S, between(rng, top + 3, S)];
    const v = Math.round(between(rng, 20, 175));
    ctx.globalAlpha = between(rng, 0.3, 0.8);
    ctx.strokeStyle = `rgb(0 255 ${v})`;
    ctx.lineWidth = between(rng, 0.7, 1.8);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + between(rng, -3, 3), Math.max(top + 1, y - between(rng, 4, 11)));
    ctx.stroke();
  }
  // The face: a bare darker mask, two eyes on the side of the ears, a paler nose. (Rings 8 and 9 of the body.)
  const ring = (v: number) => (PAINT.wingV + 0.02 + v * (0.98 - PAINT.wingV)) * S;
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = "rgb(0 255 55)";
  ctx.fillRect(0, ring(0.79), S, ring(0.9) - ring(0.79));
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgb(0 255 210)";
  ctx.fillRect(0, ring(0.93), S, S - ring(0.93));
  for (const u of [0.13, 0.87]) {
    ctx.fillStyle = "rgb(0 255 0)";
    ctx.beginPath();
    ctx.ellipse(u * S, ring(0.84), 25, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgb(255 255 255)";
    ctx.beginPath();
    ctx.ellipse(u * S, ring(0.84), 13, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 420; i++) {
    const [x, y] = [paintU(Math.abs(between(rng, -0.02, 0.3)) * rng() + 0.03) * S, paintV(between(rng, -0.25, 0.2)) * S];
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = `rgb(50 120 ${Math.round(between(rng, 60, 190))})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + between(rng, 2, 7), Math.min(top - 2, y + between(rng, 2, 7)));
    ctx.stroke();
  }
}
