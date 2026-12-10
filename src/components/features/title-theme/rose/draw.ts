/**
 * Drawing the rose under its bell (our own drawing: a dark red garden rose on
 * a thorned stem, a hand-blown glass bell with a ball knob, an old gilt and
 * walnut plinth).
 *
 * Units: the object's height is 1, the origin is the middle of the plinth's
 * foot, y runs up as negative. Four layers, back to front: `paintBack` (the
 * plinth, the stem, the bloom's heart: once), `drawPetals` (the loose petals:
 * on the frames where one moves), `paintGlass` (the bell's body and edges:
 * once), `paintShine` (what the room reflects in it: once, and the layer
 * slides a little with the pointer, which is what makes it read as glass).
 */

import { createRng } from "../kit/rng";
import { BLOOM, FLOOR_Y, PETAL_LEN, type Petal } from "./petals";

/** The canvas round the object, in heights, and where the plinth's foot is in it. */
export const ROSE_BOX = { w: 0.7, h: 1.06, ox: 0.35, oy: 1.03 } as const;

const BELL = { half: 0.2, foot: -0.092, shoulder: -0.6, top: -0.875 } as const;

function bellPath(ctx: CanvasRenderingContext2D, inset = 0): void {
  const h = BELL.half - inset;
  ctx.beginPath();
  ctx.moveTo(-h, BELL.foot);
  ctx.lineTo(-h, BELL.shoulder);
  ctx.bezierCurveTo(-h, BELL.shoulder - 0.17, -h * 0.52, BELL.top + inset, 0, BELL.top + inset);
  ctx.bezierCurveTo(h * 0.52, BELL.top + inset, h, BELL.shoulder - 0.17, h, BELL.shoulder);
  ctx.lineTo(h, BELL.foot);
  ctx.ellipse(0, BELL.foot, h, 0.03 * (h / BELL.half), 0, 0, Math.PI);
  ctx.closePath();
}

function petalPath(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.moveTo(0, -0.5);
  ctx.bezierCurveTo(0.5, -0.46, 0.62, 0.2, 0.1, 0.5);
  ctx.quadraticCurveTo(0, 0.42, -0.1, 0.5);
  ctx.bezierCurveTo(-0.62, 0.2, -0.5, -0.46, 0, -0.5);
  ctx.closePath();
}

/** One petal at (x, y): `len` long, turned by `rot`, showing `face` (-1..1) of itself. */
function petal(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, rot: number, face: number, alpha: number, shade = 1): void {
  if (alpha <= 0.003) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const f = Math.max(0.16, Math.abs(face));
  ctx.scale(len * f, len);
  ctx.globalAlpha = alpha;
  petalPath(ctx);
  const g = ctx.createLinearGradient(-0.4, -0.5, 0.4, 0.5);
  const back = face < 0;
  const k = shade * (back ? 0.7 : 1);
  g.addColorStop(0, `rgb(${Math.round(70 * k)},${Math.round(6 * k)},${Math.round(16 * k)})`);
  g.addColorStop(0.55, `rgb(${Math.round(150 * k)},${Math.round(14 * k)},${Math.round(34 * k)})`);
  g.addColorStop(1, `rgb(${Math.round(206 * k)},${Math.round(40 * k)},${Math.round(62 * k)})`);
  ctx.fillStyle = g;
  ctx.fill();
  // The fold down its middle, and the lit lip.
  ctx.strokeStyle = "rgba(40,2,8,0.55)";
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  ctx.moveTo(0, -0.42);
  ctx.quadraticCurveTo(0.06, 0, 0, 0.38);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255,150,160,${0.5 * shade})`;
  ctx.lineWidth = 0.045;
  ctx.beginPath();
  ctx.moveTo(0.34, 0.24);
  ctx.quadraticCurveTo(0.2, 0.46, 0.1, 0.49);
  ctx.stroke();
  ctx.restore();
}

function leaf(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(len, len);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  // A serrated edge: small teeth out along both sides.
  const half = (sgn: number) => {
    for (let k = 1; k <= 6; k++) {
      const t = k / 6;
      const w = Math.sin(Math.PI * Math.min(1, t * 1.08)) * 0.27;
      ctx.lineTo(t - 0.07, sgn * (w - 0.035));
      ctx.lineTo(t, sgn * w * (k === 6 ? 0 : 1));
    }
  };
  half(-1);
  for (let k = 5; k >= 0; k--) {
    const t = k / 6;
    const w = Math.sin(Math.PI * Math.min(1, t * 1.08)) * 0.27;
    ctx.lineTo(t + 0.07, w - 0.035);
    ctx.lineTo(t, w);
  }
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -0.25, 0.4, 0.25);
  g.addColorStop(0, "#35582a");
  g.addColorStop(1, "#122213");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(150,190,120,0.45)";
  ctx.lineWidth = 0.022;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0.95, 0);
  for (const t of [0.25, 0.45, 0.65]) {
    ctx.moveTo(t, 0);
    ctx.lineTo(t + 0.14, -0.15);
    ctx.moveTo(t, 0);
    ctx.lineTo(t + 0.14, 0.15);
  }
  ctx.stroke();
  ctx.restore();
}

/** The plinth, the stem and leaves, the bloom's heart, and the rose's own light on them. */
export function paintBack(ctx: CanvasRenderingContext2D, seed = 321612): void {
  const rng = createRng(seed);
  const r = (a: number, b: number) => a + (b - a) * rng();

  // Its shadow on whatever it stands on.
  ctx.save();
  ctx.scale(1, 0.16);
  const sh = ctx.createRadialGradient(0, 0.02, 0.05, 0, 0.02, 0.34);
  sh.addColorStop(0, "rgba(0,0,0,0.75)");
  sh.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sh;
  ctx.fillRect(-0.4, -0.3, 0.8, 0.5);
  ctx.restore();

  // The plinth: turned walnut with a worn gilt band and gilt lip.
  const turn = (y0: number, y1: number, rx0: number, rx1: number, c0: string, c1: string) => {
    ctx.beginPath();
    ctx.moveTo(-rx0, y0);
    ctx.lineTo(-rx1, y1);
    ctx.ellipse(0, y1, rx1, rx1 * 0.14, 0, Math.PI, 0);
    ctx.lineTo(rx0, y0);
    ctx.ellipse(0, y0, rx0, rx0 * 0.14, 0, 0, Math.PI);
    ctx.closePath();
    const g = ctx.createLinearGradient(-rx0, 0, rx0, 0);
    g.addColorStop(0, c1);
    g.addColorStop(0.28, c0);
    g.addColorStop(0.5, c1);
    g.addColorStop(1, "#050302");
    ctx.fillStyle = g;
    ctx.fill();
  };
  turn(-0.004, -0.04, 0.265, 0.25, "#4a2c17", "#1d100a");
  turn(-0.04, -0.058, 0.25, 0.236, "#b08a3e", "#4a3515");
  turn(-0.058, -0.088, 0.236, 0.228, "#56331b", "#1f110a");
  // The top it all stands on: dark felt, lit red from the bloom above.
  ctx.beginPath();
  ctx.ellipse(0, -0.088, 0.228, 0.032, 0, 0, Math.PI * 2);
  const top = ctx.createRadialGradient(0.01, -0.09, 0.01, 0, -0.088, 0.22);
  top.addColorStop(0, "#4a1a1c");
  top.addColorStop(0.6, "#1c0d0d");
  top.addColorStop(1, "#0c0706");
  ctx.fillStyle = top;
  ctx.fill();
  ctx.strokeStyle = "rgba(214,176,92,0.7)";
  ctx.lineWidth = 0.006;
  ctx.stroke();
  // Wear: nicks in the gilding.
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = rng() < 0.5 ? "rgba(20,10,4,0.6)" : "rgba(240,214,140,0.5)";
    ctx.fillRect(r(-0.24, 0.24), r(-0.056, -0.042), r(0.004, 0.02), r(0.002, 0.006));
  }

  // The rose's light: a warm bloom of it in the air of the bell.
  const glow = ctx.createRadialGradient(BLOOM.x, BLOOM.y, 0.01, BLOOM.x, BLOOM.y, 0.3);
  glow.addColorStop(0, "rgba(255,120,130,0.3)");
  glow.addColorStop(0.4, "rgba(230,70,90,0.12)");
  glow.addColorStop(1, "rgba(200,40,60,0)");
  ctx.save();
  bellPath(ctx, 0.01);
  ctx.clip();
  ctx.fillStyle = glow;
  ctx.fillRect(-0.3, -0.95, 0.6, 0.9);
  ctx.restore();

  // The stem: it leans, and bows under the bloom.
  const stem = () => {
    ctx.beginPath();
    ctx.moveTo(-0.035, FLOOR_Y + 0.004);
    ctx.bezierCurveTo(-0.07, -0.26, 0.07, -0.36, 0.022, BLOOM.y + 0.07);
  };
  ctx.lineCap = "round";
  stem();
  ctx.strokeStyle = "#0e1d0f";
  ctx.lineWidth = 0.02;
  ctx.stroke();
  stem();
  ctx.strokeStyle = "#2e5327";
  ctx.lineWidth = 0.011;
  ctx.stroke();
  // Thorns.
  ctx.fillStyle = "#3a2a16";
  for (const [x, y, s] of [
    [-0.045, -0.2, -1],
    [-0.012, -0.3, 1],
    [0.018, -0.4, 1],
    [-0.04, -0.15, 1],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(x, y - 0.012);
    ctx.lineTo(x + s * 0.028, y - 0.006);
    ctx.lineTo(x, y + 0.012);
    ctx.fill();
  }
  leaf(ctx, -0.02, -0.29, 0.13, -2.65);
  leaf(ctx, 0.012, -0.37, 0.12, -0.42);
  leaf(ctx, -0.045, -0.2, 0.1, 2.5);

  // Sepals under the bloom.
  for (const a of [-0.9, -0.2, 0.5, 1.2]) {
    ctx.save();
    ctx.translate(0.02, BLOOM.y + 0.062);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-0.012, 0);
    ctx.quadraticCurveTo(0, 0.07, 0.004, 0.09);
    ctx.quadraticCurveTo(0.014, 0.05, 0.012, 0);
    ctx.fillStyle = "#24431f";
    ctx.fill();
    ctx.restore();
  }

  // The bloom's heart: a cup of petals standing up from the stem and wound round each other, darkest inside.
  const bx = 0.02;
  const by = BLOOM.y + 0.068;
  const cup = (tilt: number, len: number, face: number, shade: number) =>
    petal(ctx, bx + Math.sin(tilt) * len * 0.5, by - Math.cos(tilt) * len * 0.5, len, Math.PI + tilt, face, 1, shade);
  cup(-0.62, 0.15, 0.7, 0.5);
  cup(0.62, 0.15, 0.7, 0.62);
  cup(0, 0.162, 0.95, 0.46);
  cup(-0.36, 0.148, 0.72, 0.66);
  cup(0.36, 0.148, 0.72, 0.82);
  cup(-0.1, 0.132, 0.8, 0.78);
  cup(0.14, 0.122, 0.66, 0.98);
  // The mouth of the cup: the inner petals seen from a little above, turning in on themselves.
  const mx = BLOOM.x - 0.002;
  const my = BLOOM.y - 0.05;
  ctx.fillStyle = "rgba(52,2,12,0.9)";
  ctx.beginPath();
  ctx.ellipse(mx, my, 0.05, 0.022, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 0.0055;
  for (let k = 0; k < 4; k++) {
    ctx.strokeStyle = k % 2 ? "rgba(226,90,110,0.5)" : "rgba(140,12,34,0.9)";
    ctx.beginPath();
    ctx.ellipse(mx + (k % 2 ? 0.004 : -0.004), my + 0.002 * k, 0.046 - k * 0.011, 0.02 - k * 0.0046, -0.08 + k * 0.5, Math.PI * (0.1 + k * 0.4), Math.PI * (1.5 + k * 0.4));
    ctx.stroke();
  }

  // A few motes of the enchantment hanging in the bell.
  for (let i = 0; i < 9; i++) {
    const x = r(-0.14, 0.14);
    const y = r(-0.78, -0.16);
    const rad = r(0.004, 0.008);
    const m = ctx.createRadialGradient(x, y, 0, x, y, rad);
    m.addColorStop(0, `rgba(255,226,170,${r(0.35, 0.8).toFixed(2)})`);
    m.addColorStop(1, "rgba(255,226,170,0)");
    ctx.fillStyle = m;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
}

/** The loose petals: on the bloom, in the air, on the plinth. */
export function drawPetals(ctx: CanvasRenderingContext2D, petals: readonly Petal[]): void {
  for (const p of petals) {
    if (p.state === "lying") petal(ctx, p.x, p.y, PETAL_LEN, p.rot, p.face, p.alpha, 0.72);
  }
  for (const p of petals) {
    if (p.state === "on" || p.state === "gone") petal(ctx, p.x, p.y, PETAL_LEN * 1.12, p.rot, 0.86, p.alpha, 0.7 + 0.3 * ((p.slot * 37) % 10) / 10);
  }
  for (const p of petals) {
    if (p.state !== "falling") continue;
    petal(ctx, p.x, p.y, PETAL_LEN, p.rot, p.face, p.alpha, 1);
    // What it trails: three motes of light, falling slower than it does.
    for (let k = 1; k <= 3; k++) {
      const y = p.y - k * 0.03;
      const x = p.x + Math.sin(p.t * 3 + k * 2.1) * 0.012;
      const rad = 0.007 - k * 0.001;
      const m = ctx.createRadialGradient(x, y, 0, x, y, rad);
      m.addColorStop(0, `rgba(255,222,160,${(0.75 - k * 0.18).toFixed(2)})`);
      m.addColorStop(1, "rgba(255,222,160,0)");
      ctx.fillStyle = m;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }
}

/** The bell itself: thin glass seen through its middle, thick and bright at its edges, a ball knob. */
export function paintGlass(ctx: CanvasRenderingContext2D): void {
  // The body: nearly nothing in the middle, a pale band where we look along the wall of it.
  ctx.save();
  bellPath(ctx);
  ctx.clip();
  const wall = ctx.createLinearGradient(-BELL.half, 0, BELL.half, 0);
  wall.addColorStop(0, "rgba(206,224,244,0.34)");
  wall.addColorStop(0.07, "rgba(190,212,236,0.13)");
  wall.addColorStop(0.2, "rgba(170,196,226,0.035)");
  wall.addColorStop(0.8, "rgba(170,196,226,0.03)");
  wall.addColorStop(0.93, "rgba(190,212,236,0.1)");
  wall.addColorStop(1, "rgba(206,224,244,0.26)");
  ctx.fillStyle = wall;
  ctx.fillRect(-0.3, -1, 0.6, 1);
  // The dome gathers the same band along its top.
  const dome = ctx.createRadialGradient(0, BELL.shoulder + 0.02, 0.15, 0, BELL.shoulder + 0.02, 0.3);
  dome.addColorStop(0, "rgba(200,220,244,0)");
  dome.addColorStop(0.8, "rgba(200,220,244,0.05)");
  dome.addColorStop(1, "rgba(214,230,248,0.3)");
  ctx.fillStyle = dome;
  ctx.fillRect(-0.3, -1, 0.6, 1 + BELL.shoulder);
  // What is behind it bends at the edge: a dark line just inside the bright one.
  bellPath(ctx, 0.013);
  ctx.strokeStyle = "rgba(0,4,10,0.5)";
  ctx.lineWidth = 0.011;
  ctx.stroke();
  bellPath(ctx, 0.034);
  ctx.strokeStyle = "rgba(226,238,252,0.1)";
  ctx.lineWidth = 0.006;
  ctx.stroke();
  ctx.restore();
  // The edge itself catches the light.
  bellPath(ctx);
  const edge = ctx.createLinearGradient(-0.2, -0.9, 0.2, 0);
  edge.addColorStop(0, "rgba(244,250,255,0.95)");
  edge.addColorStop(0.5, "rgba(214,230,248,0.55)");
  edge.addColorStop(1, "rgba(190,210,236,0.7)");
  ctx.strokeStyle = edge;
  ctx.lineWidth = 0.0065;
  ctx.lineJoin = "round";
  ctx.stroke();
  // Its foot: the ring of thick glass on the plinth, brightest at the front.
  for (const [a0, a1, a, w] of [
    [Math.PI, Math.PI * 2, 0.22, 0.005],
    [0, Math.PI, 0.85, 0.008],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(0, BELL.foot, BELL.half, 0.03, 0, a0, a1);
    ctx.strokeStyle = `rgba(232,242,255,${a})`;
    ctx.lineWidth = w;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(0, BELL.foot - 0.012, BELL.half - 0.004, 0.028, 0, 0.2, Math.PI - 0.2);
  ctx.strokeStyle = "rgba(0,4,10,0.45)";
  ctx.lineWidth = 0.008;
  ctx.stroke();

  // The knob: a solid ball of glass on a short neck. It turns the room upside down in itself.
  const ky = BELL.top - 0.044;
  ctx.beginPath();
  ctx.moveTo(-0.016, BELL.top + 0.004);
  ctx.quadraticCurveTo(-0.008, BELL.top - 0.012, -0.012, ky + 0.02);
  ctx.lineTo(0.012, ky + 0.02);
  ctx.quadraticCurveTo(0.008, BELL.top - 0.012, 0.016, BELL.top + 0.004);
  ctx.closePath();
  ctx.fillStyle = "rgba(190,212,240,0.3)";
  ctx.fill();
  ctx.strokeStyle = "rgba(240,248,255,0.7)";
  ctx.lineWidth = 0.004;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, ky, 0.036, 0, Math.PI * 2);
  const ball = ctx.createRadialGradient(-0.012, ky - 0.014, 0.002, 0, ky, 0.036);
  ball.addColorStop(0, "rgba(255,255,255,0.95)");
  ball.addColorStop(0.25, "rgba(200,220,244,0.35)");
  ball.addColorStop(0.7, "rgba(40,54,76,0.35)");
  ball.addColorStop(1, "rgba(226,238,252,0.75)");
  ctx.fillStyle = ball;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0.008, ky + 0.016, 0.018, 0.008, -0.3, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,206,190,0.55)";
  ctx.fill();
}

/** What the room puts on the glass: a tall window on the left, its echo on the right, a spark on the shoulder. */
export function paintShine(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  bellPath(ctx, 0.012);
  ctx.clip();
  // The window: two panes with the bar between them, bent by the wall of the bell.
  const pane = (x0: number, x1: number, y0: number, y1: number, a: number) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 - 0.012, (y0 + y1) / 2, x0 + 0.006, y1);
    ctx.quadraticCurveTo((x0 + x1) / 2 + 0.01, y1 - 0.03, x1 + 0.016, y1 - 0.012);
    ctx.quadraticCurveTo(x1 - 0.008, (y0 + y1) / 2, x1, y0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, y1, 0, y0);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.45, `rgba(236,244,255,${a * 0.5})`);
    g.addColorStop(1, `rgba(220,234,255,${a * 0.14})`);
    ctx.fillStyle = g;
    ctx.fill();
  };
  pane(-0.168, -0.142, -0.16, -0.66, 0.62);
  pane(-0.134, -0.118, -0.16, -0.69, 0.4);
  // The cross bar of the window.
  ctx.clearRect(-0.19, -0.43, 0.1, 0.014);
  // The echo on the far wall, and a long soft sheen between.
  pane(0.156, 0.166, -0.2, -0.6, 0.34);
  const sheen = ctx.createLinearGradient(-0.1, -0.8, 0.12, -0.2);
  sheen.addColorStop(0, "rgba(255,255,255,0)");
  sheen.addColorStop(0.45, "rgba(236,244,255,0.07)");
  sheen.addColorStop(0.55, "rgba(236,244,255,0.07)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(-0.2, -0.9, 0.4, 0.8);
  // The dome's shoulder: a bright comma of light.
  ctx.beginPath();
  ctx.ellipse(-0.012, BELL.shoulder - 0.06, 0.15, 0.2, 0, Math.PI * 1.12, Math.PI * 1.36);
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 0.011;
  ctx.lineCap = "round";
  ctx.stroke();
  const spark = ctx.createRadialGradient(-0.1, -0.745, 0, -0.1, -0.745, 0.03);
  spark.addColorStop(0, "rgba(255,255,255,0.95)");
  spark.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = spark;
  ctx.fillRect(-0.14, -0.78, 0.08, 0.07);
  ctx.restore();
}
