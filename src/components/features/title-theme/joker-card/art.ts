/**
 * The card, drawn by us in canvas 2D: a worn joker on aged card stock.
 *
 * Face: off-white stock gone yellow at the edges, a court-card frame, the
 * stacked "JOKER" index in red at two corners, and a hand-inked jester (our own
 * drawing, no studio marks): a three-pointed cap with bells in purple and
 * green, green tufts of hair, a white face with smeared black eyes and a red
 * grin cut up into the cheeks, a ruff, a harlequin coat. The colour sits a hair
 * off the ink, as in cheap letterpress, and the ink is rubbed away in specks.
 * Back: dark red with a simple lattice in a white border. Both share one bent
 * corner (crease, light on the bent flap, a soft shadow) and scuffed edges.
 *
 * Everything is drawn in a 250 x 350 card space (2.5 x 3.5 in) and scaled to
 * the canvas, once per size; the frame loop never draws the card.
 */

import { createRng, lerp, type Rng } from "./aero";

export const CARD_W = 250;
export const CARD_H = 350;
export const ASPECT = CARD_W / CARD_H;
const R = 15;

const INK = "#1a1214";
const RED = "#a3212a";
const PURPLE = "#5a2c84";
const GREEN = "#3d7a3b";
const GOLD = "#c4952f";
const PAPER = "#ece3cf";
const SKIN = "#f3ecdc";

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

/** Prepares a canvas of `w` x `h` CSS px at `dpr` and returns a context in card space. */
function cardContext(canvas: HTMLCanvasElement, w: number, h: number, dpr: number): CanvasRenderingContext2D | null {
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(canvas.width / CARD_W, 0, 0, canvas.height / CARD_H, 0, 0);
  ctx.clearRect(0, 0, CARD_W, CARD_H);
  return ctx;
}

/** Paper grain, faint stains, and the yellowing toward the edges. */
function agedStock(ctx: CanvasRenderingContext2D, rng: Rng, base: string): void {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  const g = ctx.createRadialGradient(CARD_W * 0.45, CARD_H * 0.45, 40, CARD_W / 2, CARD_H / 2, 230);
  g.addColorStop(0, "rgba(255,250,235,0.18)");
  g.addColorStop(0.7, "rgba(160,130,80,0.05)");
  g.addColorStop(1, "rgba(120,90,45,0.42)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  for (let i = 0; i < 3; i++) {
    const x = lerp(20, 230, rng());
    const y = lerp(20, 330, rng());
    const r = lerp(18, 46, rng());
    const s = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
    s.addColorStop(0, "rgba(140,105,55,0.07)");
    s.addColorStop(0.8, "rgba(140,105,55,0.1)");
    s.addColorStop(1, "rgba(140,105,55,0)");
    ctx.fillStyle = s;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 2200; i++) {
    const v = rng();
    ctx.fillStyle = v < 0.5 ? `rgba(70,55,35,${lerp(0.04, 0.12, rng())})` : `rgba(255,252,240,${lerp(0.05, 0.16, rng())})`;
    ctx.fillRect(rng() * CARD_W, rng() * CARD_H, lerp(0.6, 1.6, rng()), lerp(0.6, 1.6, rng()));
  }
}

/** Rubbed, scuffed edges: a darker rim, white scuffs where the coating wore off, a few nicks. */
function wornEdges(ctx: CanvasRenderingContext2D, rng: Rng): void {
  roundRect(ctx, 1, 1, CARD_W - 2, CARD_H - 2, R - 1);
  ctx.strokeStyle = "rgba(95,75,50,0.55)";
  ctx.lineWidth = 2.4;
  ctx.stroke();
  const edgePoint = (t: number): [number, number, number] => {
    const p = 2 * (CARD_W + CARD_H);
    let d = t * p;
    if (d < CARD_W) return [d, 1.2, 0];
    d -= CARD_W;
    if (d < CARD_H) return [CARD_W - 1.2, d, Math.PI / 2];
    d -= CARD_H;
    if (d < CARD_W) return [CARD_W - d, CARD_H - 1.2, 0];
    d -= CARD_W;
    return [1.2, CARD_H - d, Math.PI / 2];
  };
  for (let i = 0; i < 55; i++) {
    const [x, y, a] = edgePoint(rng());
    const len = lerp(3, 14, rng());
    ctx.strokeStyle = rng() < 0.8 ? `rgba(255,252,242,${lerp(0.35, 0.8, rng())})` : `rgba(60,45,30,${lerp(0.3, 0.6, rng())})`;
    ctx.lineWidth = lerp(0.8, 2.2, rng());
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * len * 0.5, y - Math.sin(a) * len * 0.5);
    ctx.lineTo(x + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.5);
    ctx.stroke();
  }
}

/** Ink rubbed away in specks: paper showing through the print. */
/** An old fold across the card: a faint dark line and a light one beside it. */
function oldFold(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): void {
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(70,50,28,0.2)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 4, x1, y1);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,250,236,0.32)";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(x0, y0 + 1.4);
  ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + 5.4, x1, y1 + 1.4);
  ctx.stroke();
}

function rubbedInk(ctx: CanvasRenderingContext2D, rng: Rng, color: string, count: number): void {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = lerp(0.25, 0.7, rng());
    const r = lerp(0.5, 1.8, rng());
    ctx.beginPath();
    ctx.ellipse(rng() * CARD_W, rng() * CARD_H, r, r * lerp(0.4, 1, rng()), rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/**
 * The bent corner (top right of the face; seen from the back it is the back's
 * bottom right). `flipY` draws it for the back.
 */
function bentCorner(ctx: CanvasRenderingContext2D, flipY: boolean): void {
  ctx.save();
  if (flipY) {
    ctx.translate(0, CARD_H);
    ctx.scale(1, -1);
  }
  const a: [number, number] = [CARD_W - 58, 0];
  const b: [number, number] = [CARD_W, 52];
  // Shadow cast by the lifted flap onto the card, just inside the crease.
  const nx = -52;
  const ny = -58;
  const nl = Math.hypot(nx, ny);
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const sh = ctx.createLinearGradient(mx, my, mx - (nx / nl) * -12, my - (ny / nl) * -12);
  sh.addColorStop(0, "rgba(40,25,10,0.26)");
  sh.addColorStop(1, "rgba(40,25,10,0)");
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.moveTo(a[0] - 14, a[1]);
  ctx.lineTo(b[0], b[1] + 14);
  ctx.lineTo(b[0], b[1]);
  ctx.lineTo(a[0], a[1]);
  ctx.closePath();
  ctx.fill();
  // The flap turns toward the light: brighter at the crease, a little dirtier at the tip.
  const fl = ctx.createLinearGradient(mx, my, CARD_W, 0);
  fl.addColorStop(0, "rgba(255,250,235,0.34)");
  fl.addColorStop(0.55, "rgba(255,245,220,0.12)");
  fl.addColorStop(1, "rgba(90,70,40,0.22)");
  ctx.fillStyle = fl;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(CARD_W, 0);
  ctx.lineTo(b[0], b[1]);
  ctx.closePath();
  ctx.fill();
  // The crease: a dark line with a broken light line beside it (cracked coating).
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(60,42,22,0.62)";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.quadraticCurveTo(mx + 2, my + 3, b[0], b[1]);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,252,240,0.7)";
  ctx.lineWidth = 0.9;
  ctx.setLineDash([5, 3, 9, 2]);
  ctx.beginPath();
  ctx.moveTo(a[0] + 1.6, a[1]);
  ctx.quadraticCurveTo(mx + 3.6, my + 1.6, b[0], b[1] - 1.8);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function indexLetters(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = RED;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 21px Georgia, "Times New Roman", serif`;
  "JOKER".split("").forEach((ch, i) => ctx.fillText(ch, 19, 30 + i * 21));
  // A small jester's star under the letters.
  star(ctx, 19, 142, 6.5, RED);
}

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

/** Ink line style: a touch uneven, like a dip pen. */
function ink(ctx: CanvasRenderingContext2D, w: number): void {
  ctx.strokeStyle = INK;
  ctx.lineWidth = w;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
}

type PathFn = (ctx: CanvasRenderingContext2D) => void;

/** Fill a shape a hair off-register (the print), then ink its outline on top. */
function shape(ctx: CanvasRenderingContext2D, path: PathFn, fill: string | null, lineW: number): void {
  if (fill) {
    ctx.save();
    ctx.translate(1.3, 0.9);
    ctx.fillStyle = fill;
    ctx.globalAlpha = 0.93;
    path(ctx);
    ctx.fill();
    ctx.restore();
  }
  if (lineW > 0) {
    ink(ctx, lineW);
    path(ctx);
    ctx.stroke();
  }
}

/** The jester: our own drawing, inside the court frame. */
function jester(ctx: CanvasRenderingContext2D, rng: Rng): void {
  // Harlequin coat first (behind the ruff): shoulders down to the frame.
  const coat: PathFn = (c) => {
    c.beginPath();
    c.moveTo(48, 314);
    c.lineTo(50, 262);
    c.quadraticCurveTo(56, 222, 96, 212);
    c.lineTo(154, 212);
    c.quadraticCurveTo(194, 222, 200, 262);
    c.lineTo(202, 314);
    c.closePath();
  };
  ctx.save();
  coat(ctx);
  ctx.clip();
  ctx.translate(1.3, 0.9);
  const dw = 30;
  const dh = 38;
  for (let row = -1; row < 4; row++) {
    for (let col = -1; col < 8; col++) {
      const cx = 125 + (col - 3) * dw + (row % 2 ? dw / 2 : 0);
      const cy = 214 + row * (dh / 2) + dh / 2;
      ctx.fillStyle = (col + row * 3) % 2 === 0 ? PURPLE : GREEN;
      ctx.beginPath();
      ctx.moveTo(cx, cy - dh / 2);
      ctx.lineTo(cx + dw / 2, cy);
      ctx.lineTo(cx, cy + dh / 2);
      ctx.lineTo(cx - dw / 2, cy);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.save();
  coat(ctx);
  ctx.clip();
  ink(ctx, 1.4);
  for (let k = -8; k < 12; k++) {
    ctx.beginPath();
    ctx.moveTo(125 + (k - 3) * dw - 140, 214 - 140 * (dh / dw));
    ctx.lineTo(125 + (k - 3) * dw + 140, 214 + 140 * (dh / dw));
    ctx.moveTo(125 + (k - 3) * dw + 140, 214 - 140 * (dh / dw));
    ctx.lineTo(125 + (k - 3) * dw - 140, 214 + 140 * (dh / dw));
    ctx.stroke();
  }
  ctx.restore();
  shape(ctx, coat, null, 2.6);
  // Pompom buttons down the front.
  for (let i = 0; i < 3; i++) {
    shape(
      ctx,
      (c) => {
        c.beginPath();
        c.arc(125, 238 + i * 26, 6, 0, Math.PI * 2);
      },
      RED,
      1.6
    );
  }

  // Green hair tufts, the Joker's, flaring out from under the cap.
  const tuft = (side: 1 | -1): PathFn => (c) => {
    const x0 = 125 + side * 24;
    c.beginPath();
    c.moveTo(x0, 118);
    c.lineTo(125 + side * 52, 122);
    c.lineTo(125 + side * 40, 134);
    c.lineTo(125 + side * 60, 142);
    c.lineTo(125 + side * 42, 152);
    c.lineTo(125 + side * 58, 166);
    c.lineTo(125 + side * 36, 168);
    c.lineTo(125 + side * 46, 184);
    c.lineTo(125 + side * 28, 176);
    c.closePath();
  };
  shape(ctx, tuft(-1), GREEN, 2);
  shape(ctx, tuft(1), GREEN, 2);

  // Ruff collar: a zigzag of white points.
  const ruff: PathFn = (c) => {
    c.beginPath();
    const n = 9;
    c.moveTo(78, 204);
    for (let i = 0; i <= n; i++) {
      const x = 78 + (i * 94) / n;
      c.lineTo(x, i % 2 ? 222 : 200);
    }
    c.lineTo(172, 204);
    c.quadraticCurveTo(125, 186, 78, 204);
    c.closePath();
  };
  shape(ctx, ruff, "#f5efe2", 2.2);

  // Face: white, long-jawed.
  const face: PathFn = (c) => {
    c.beginPath();
    c.ellipse(125, 152, 29, 38, 0, 0, Math.PI * 2);
  };
  shape(ctx, face, SKIN, 2.4);

  // Black eye smears (painted, uneven), then the eyes, half shut with laughing.
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(1, 0.6);
    ctx.fillStyle = "rgba(26,18,20,0.86)";
    ctx.beginPath();
    const ex = 125 + side * 12;
    ctx.moveTo(ex - side * 9, 140);
    ctx.quadraticCurveTo(ex, 128 + rng() * 2, ex + side * 11, 136);
    ctx.quadraticCurveTo(ex + side * 12, 150, ex + side * 4, 157 + rng() * 3);
    ctx.quadraticCurveTo(ex - side * 2, 150, ex - side * 9, 146);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "rgba(245,238,222,0.9)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ex, 146, 4.5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    // Brows arched high.
    ink(ctx, 2.2);
    ctx.beginPath();
    ctx.moveTo(ex - side * 10, 131);
    ctx.quadraticCurveTo(ex + side * 2, 120, ex + side * 12, 127);
    ctx.stroke();
  }
  // Nose.
  ink(ctx, 1.8);
  ctx.beginPath();
  ctx.moveTo(125, 150);
  ctx.quadraticCurveTo(121, 162, 127, 164);
  ctx.stroke();

  // The grin: wide, cut up into the cheeks, teeth showing; red smeared past the lips.
  ctx.save();
  ctx.fillStyle = "rgba(163,33,42,0.55)";
  ctx.beginPath();
  ctx.moveTo(98, 160);
  ctx.quadraticCurveTo(104, 186, 125, 188);
  ctx.quadraticCurveTo(147, 186, 153, 159);
  ctx.quadraticCurveTo(148, 172, 125, 175);
  ctx.quadraticCurveTo(103, 172, 98, 160);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const mouth: PathFn = (c) => {
    c.beginPath();
    c.moveTo(103, 167);
    c.quadraticCurveTo(125, 186, 148, 166);
    c.quadraticCurveTo(125, 174, 103, 167);
    c.closePath();
  };
  shape(ctx, mouth, "#f4eee0", 2);
  ink(ctx, 1);
  for (let i = 1; i < 6; i++) {
    const x = 103 + (i * 45) / 6;
    ctx.beginPath();
    ctx.moveTo(x, 169 + Math.sin((i / 6) * Math.PI) * 3.5);
    ctx.lineTo(x, 173 + Math.sin((i / 6) * Math.PI) * 6);
    ctx.stroke();
  }
  // Scar lines up the cheeks.
  ctx.strokeStyle = RED;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(103, 167);
  ctx.quadraticCurveTo(97, 160, 99, 151);
  ctx.moveTo(148, 166);
  ctx.quadraticCurveTo(154, 159, 151, 150);
  ctx.stroke();

  // The cap: three points with bells (purple, green, purple) on a red band.
  // Each point: from one base corner, up and out to the tip, and back to the other base corner.
  const point =
    (b0: readonly [number, number], c0: readonly [number, number], tip: readonly [number, number], c1: readonly [number, number], b1: readonly [number, number]): PathFn =>
    (c) => {
      c.beginPath();
      c.moveTo(b0[0], b0[1]);
      c.quadraticCurveTo(c0[0], c0[1], tip[0], tip[1]);
      c.quadraticCurveTo(c1[0], c1[1], b1[0], b1[1]);
      c.closePath();
    };
  const left = point([112, 108], [84, 68], [56, 94], [74, 106], [95, 121]);
  const right = point([138, 108], [166, 68], [194, 94], [176, 106], [155, 121]);
  const middle = point([105, 112], [98, 66], [124, 48], [142, 74], [145, 112]);
  shape(ctx, left, PURPLE, 2.3);
  shape(ctx, right, PURPLE, 2.3);
  shape(ctx, middle, GREEN, 2.3);
  const band: PathFn = (c) => {
    c.beginPath();
    c.moveTo(94, 112);
    c.quadraticCurveTo(125, 102, 156, 112);
    c.lineTo(155, 124);
    c.quadraticCurveTo(125, 114, 95, 124);
    c.closePath();
  };
  shape(ctx, band, RED, 2.2);
  for (const [bx, by] of [
    [54, 92],
    [196, 92],
    [124, 42],
  ] as const) {
    shape(
      ctx,
      (c) => {
        c.beginPath();
        c.arc(bx, by + 4, 7.5, 0, Math.PI * 2);
      },
      GOLD,
      2
    );
    ink(ctx, 1.3);
    ctx.beginPath();
    ctx.moveTo(bx - 4, by + 6);
    ctx.lineTo(bx + 4, by + 6);
    ctx.stroke();
  }
}

/** Draws the face of the card into `canvas` (w x h CSS px). */
export function paintFace(canvas: HTMLCanvasElement, w: number, h: number, dpr: number, seed = 7): boolean {
  const ctx = cardContext(canvas, w, h, dpr);
  if (!ctx) return false;
  const rng = createRng(seed);
  ctx.save();
  roundRect(ctx, 0, 0, CARD_W, CARD_H, R);
  ctx.clip();
  agedStock(ctx, rng, PAPER);
  // The court frame: a heavy line and a fine one inside it.
  ink(ctx, 2.6);
  ctx.strokeRect(38, 30, 174, 290);
  ink(ctx, 1);
  ctx.strokeRect(43, 35, 164, 280);
  ctx.save();
  ctx.beginPath();
  ctx.rect(43, 35, 164, 280);
  ctx.clip();
  jester(ctx, rng);
  ctx.restore();
  indexLetters(ctx);
  ctx.save();
  ctx.translate(CARD_W, CARD_H);
  ctx.rotate(Math.PI);
  indexLetters(ctx);
  ctx.restore();
  rubbedInk(ctx, rng, "#efe7d5", 260);
  oldFold(ctx, -4, 236, 254, 198);
  wornEdges(ctx, rng);
  bentCorner(ctx, false);
  ctx.restore();
  return true;
}

/** Draws the back of the card: dark red lattice in a white border. */
export function paintBack(canvas: HTMLCanvasElement, w: number, h: number, dpr: number, seed = 11): boolean {
  const ctx = cardContext(canvas, w, h, dpr);
  if (!ctx) return false;
  const rng = createRng(seed);
  ctx.save();
  roundRect(ctx, 0, 0, CARD_W, CARD_H, R);
  ctx.clip();
  agedStock(ctx, rng, "#ebe2cd");
  const inset = 13;
  ctx.save();
  roundRect(ctx, inset, inset, CARD_W - inset * 2, CARD_H - inset * 2, 7);
  ctx.clip();
  const g = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  g.addColorStop(0, "#74161d");
  g.addColorStop(1, "#4f0c12");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.strokeStyle = "rgba(196,92,88,0.55)";
  ctx.lineWidth = 1.7;
  const step = 14;
  for (let k = -CARD_H; k < CARD_W + CARD_H; k += step) {
    ctx.beginPath();
    ctx.moveTo(k, 0);
    ctx.lineTo(k + CARD_H, CARD_H);
    ctx.moveTo(k, 0);
    ctx.lineTo(k - CARD_H, CARD_H);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(220,170,120,0.5)";
  for (let y = 0; y <= CARD_H; y += step) {
    for (let x = 0; x <= CARD_W + step; x += step) {
      const ox = (Math.round(y / step) % 2) * (step / 2);
      ctx.fillRect(x + ox - 1, y - 1, 2, 2);
    }
  }
  // Worn: the red rubbed thin in places.
  rubbedInk(ctx, rng, "#c9a98f", 180);
  ctx.restore();
  oldFold(ctx, -4, 114, 254, 152);
  ctx.strokeStyle = "rgba(201,163,106,0.8)";
  ctx.lineWidth = 1.4;
  roundRect(ctx, inset + 3.5, inset + 3.5, CARD_W - (inset + 3.5) * 2, CARD_H - (inset + 3.5) * 2, 5);
  ctx.stroke();
  wornEdges(ctx, rng);
  bentCorner(ctx, true);
  ctx.restore();
  return true;
}
