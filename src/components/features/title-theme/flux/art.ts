/**
 * The flux capacitor, drawn by us (no studio art, no readable text): a scuffed
 * grey steel junction box with a glass window; inside, three glass tubes meet
 * in a Y at a small hub, each tube ending in a round connector. Rivets, a
 * crooked strip of label tape with illegible pen marks, rubber hoses off the
 * sides. Painted ONCE into a canvas; the light (`light.ts`) is drawn over it.
 *
 * Coordinates: box space, origin at the box's top-left, S = the box's height.
 */

import { PAINTED_ONCE } from "../kit/link";
import { createRng } from "./chase";

export interface Pt {
  x: number;
  y: number;
}

export interface Tube {
  /** Outer end (at the connector's edge) and inner end (at the hub's edge). */
  from: Pt;
  to: Pt;
  /** The connector's centre. */
  tip: Pt;
}

export interface FluxGeometry {
  S: number;
  W: number;
  /** The window opening. */
  win: { x0: number; y0: number; x1: number; y1: number };
  hub: Pt;
  hubR: number;
  connR: number;
  /** Glass tube outer width. */
  tubeW: number;
  tubes: [Tube, Tube, Tube];
}

export function fluxGeometry(S: number, W: number): FluxGeometry {
  const win = { x0: W * 0.1, y0: S * 0.2, x1: W * 0.9, y1: S * 0.905 };
  const ww = win.x1 - win.x0;
  const wh = win.y1 - win.y0;
  const hub = { x: W / 2, y: win.y0 + wh * 0.5 };
  const hubR = S * 0.058;
  const connR = S * 0.05;
  const tips: [Pt, Pt, Pt] = [
    { x: win.x0 + ww * 0.15, y: win.y0 + wh * 0.15 },
    { x: win.x1 - ww * 0.15, y: win.y0 + wh * 0.15 },
    { x: W / 2, y: win.y1 - wh * 0.12 },
  ];
  const tube = (tip: Pt): Tube => {
    const dx = hub.x - tip.x;
    const dy = hub.y - tip.y;
    const len = Math.hypot(dx, dy);
    const ux = dx / len;
    const uy = dy / len;
    return {
      tip,
      from: { x: tip.x + ux * connR * 0.85, y: tip.y + uy * connR * 0.85 },
      to: { x: hub.x - ux * hubR * 0.9, y: hub.y - uy * hubR * 0.9 },
    };
  };
  return { S, W, win, hub, hubR, connR, tubeW: S * 0.078, tubes: [tube(tips[0]), tube(tips[1]), tube(tips[2])] };
}

type Ctx = CanvasRenderingContext2D;

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A rubber hose leaving a side fitting, fading into the dark. */
function hose(ctx: Ctx, S: number, pts: [Pt, Pt, Pt, Pt]): void {
  const [a, b, c, d] = pts;
  const fade = ctx.createLinearGradient(a.x, a.y, d.x, d.y);
  fade.addColorStop(0, "rgba(30,31,35,1)");
  fade.addColorStop(0.55, "rgba(24,25,28,0.85)");
  fade.addColorStop(1, "rgba(20,20,24,0)");
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.bezierCurveTo(b.x, b.y, c.x, c.y, d.x, d.y);
  };
  ctx.lineCap = "round";
  path();
  ctx.strokeStyle = fade;
  ctx.lineWidth = S * 0.09;
  ctx.stroke();
  // Ribs.
  const ribs = ctx.createLinearGradient(a.x, a.y, d.x, d.y);
  ribs.addColorStop(0, "rgba(8,8,10,0.7)");
  ribs.addColorStop(0.6, "rgba(8,8,10,0.35)");
  ribs.addColorStop(1, "rgba(8,8,10,0)");
  path();
  ctx.setLineDash([S * 0.012, S * 0.03]);
  ctx.strokeStyle = ribs;
  ctx.lineWidth = S * 0.088;
  ctx.lineCap = "butt";
  ctx.stroke();
  ctx.setLineDash([]);
  // A dull sheen along the top of the rubber.
  const sheen = ctx.createLinearGradient(a.x, a.y, d.x, d.y);
  sheen.addColorStop(0, "rgba(120,126,140,0.45)");
  sheen.addColorStop(0.5, "rgba(110,116,130,0.18)");
  sheen.addColorStop(1, "rgba(110,116,130,0)");
  ctx.save();
  ctx.translate(0, -S * 0.022);
  path();
  ctx.strokeStyle = sheen;
  ctx.lineWidth = S * 0.012;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
  // The fitting where it meets the box.
  ctx.fillStyle = "#6d737b";
  ctx.beginPath();
  ctx.ellipse(a.x, a.y, S * 0.03, S * 0.058, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(a.x, a.y + S * 0.012, S * 0.03, S * 0.045, 0, 0, Math.PI);
  ctx.fill();
}

function rivet(ctx: Ctx, x: number, y: number, r: number): void {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, "#b9bec4");
  g.addColorStop(0.5, "#737981");
  g.addColorStop(1, "#2e3136");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.45)";
  ctx.lineWidth = Math.max(0.5, r * 0.25);
  ctx.stroke();
}

/** The crooked strip of label tape with pen marks that are not letters. */
function labelTape(ctx: Ctx, S: number, W: number, rng: () => number): void {
  const x0 = W * 0.17;
  const x1 = W * 0.79;
  const cy = S * 0.098;
  const h = S * 0.074;
  ctx.save();
  ctx.translate((x0 + x1) / 2, cy);
  ctx.rotate(-0.035);
  const half = (x1 - x0) / 2;
  // Torn ends.
  ctx.beginPath();
  ctx.moveTo(-half, -h / 2);
  ctx.lineTo(half, -h / 2);
  for (let i = 1; i <= 4; i++) ctx.lineTo(half + (i % 2 ? S * 0.012 : -S * 0.004) * rng(), -h / 2 + (h * i) / 4);
  ctx.lineTo(-half, h / 2);
  for (let i = 3; i >= 0; i--) ctx.lineTo(-half - (i % 2 ? S * 0.012 : 0) * rng(), -h / 2 + (h * i) / 4);
  ctx.closePath();
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = S * 0.02;
  ctx.shadowOffsetY = S * 0.006;
  const paper = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  paper.addColorStop(0, "#cfc4a2");
  paper.addColorStop(1, "#b3a682");
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.shadowColor = "transparent";
  // Grime on the tape.
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = `rgba(80,64,40,${0.06 + rng() * 0.12})`;
    ctx.beginPath();
    ctx.arc(-half + rng() * half * 2, (rng() - 0.5) * h, S * (0.004 + rng() * 0.01), 0, Math.PI * 2);
    ctx.fill();
  }
  // Pen marks: little loops and hooks in clusters, sized like handwriting, spelling nothing.
  ctx.strokeStyle = "rgba(28,26,30,0.88)";
  ctx.lineWidth = Math.max(0.6, S * 0.0085);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  let x = -half + S * 0.03;
  while (x < half - S * 0.05) {
    const n = 2 + Math.floor(rng() * 4);
    for (let k = 0; k < n; k++) {
      ctx.beginPath();
      const steps = 3 + Math.floor(rng() * 3);
      let px = x;
      let py = (rng() - 0.5) * h * 0.4;
      ctx.moveTo(px, py);
      for (let s = 0; s < steps; s++) {
        px += S * (0.004 + rng() * 0.011);
        py = (rng() - 0.5) * h * 0.52;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
      x = px + S * 0.006;
    }
    x += S * (0.025 + rng() * 0.02);
  }
  ctx.restore();
}

function tubeGlass(ctx: Ctx, g: FluxGeometry, t: Tube): void {
  const { S, tubeW } = g;
  const dx = t.to.x - t.from.x;
  const dy = t.to.y - t.from.y;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(t.from.x, t.from.y);
  ctx.rotate(ang);
  // The glass body: clear, catching a little light on its edges.
  const body = ctx.createLinearGradient(0, -tubeW / 2, 0, tubeW / 2);
  body.addColorStop(0, "rgba(190,200,212,0.42)");
  body.addColorStop(0.22, "rgba(120,128,140,0.16)");
  body.addColorStop(0.7, "rgba(70,76,86,0.22)");
  body.addColorStop(1, "rgba(160,170,182,0.38)");
  ctx.fillStyle = body;
  roundRect(ctx, 0, -tubeW / 2, len, tubeW, tubeW * 0.35);
  ctx.fill();
  // The element inside (a coil on a rod), so the unlit tube reads as a part.
  ctx.strokeStyle = "rgba(150,112,72,0.85)";
  ctx.lineWidth = Math.max(0.5, S * 0.008);
  ctx.beginPath();
  ctx.moveTo(S * 0.02, 0);
  ctx.lineTo(len - S * 0.02, 0);
  ctx.stroke();
  ctx.strokeStyle = "rgba(176,132,84,0.7)";
  ctx.lineWidth = Math.max(0.5, S * 0.0055);
  const turns = Math.max(4, Math.round(len / (S * 0.022)));
  ctx.beginPath();
  for (let i = 1; i < turns; i++) {
    const x = (len * i) / turns;
    ctx.moveTo(x - S * 0.005, -tubeW * 0.24);
    ctx.lineTo(x + S * 0.005, tubeW * 0.24);
  }
  ctx.stroke();
  // Specular line along the glass.
  ctx.strokeStyle = "rgba(235,240,248,0.5)";
  ctx.lineWidth = Math.max(0.5, S * 0.0065);
  ctx.beginPath();
  ctx.moveTo(S * 0.03, -tubeW * 0.3);
  ctx.lineTo(len - S * 0.03, -tubeW * 0.3);
  ctx.stroke();
  // Metal ferrules at both ends.
  for (const x of [0, len - S * 0.035]) {
    const f = ctx.createLinearGradient(0, -tubeW / 2, 0, tubeW / 2);
    f.addColorStop(0, "#a9afb6");
    f.addColorStop(0.5, "#5b6168");
    f.addColorStop(1, "#2a2d31");
    ctx.fillStyle = f;
    ctx.fillRect(x, -tubeW * 0.56, S * 0.035, tubeW * 1.12);
  }
  ctx.restore();
}

function connector(ctx: Ctx, g: FluxGeometry, p: Pt): void {
  const r = g.connR;
  const ring = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
  ring.addColorStop(0, "#c2c7cd");
  ring.addColorStop(0.55, "#6a7078");
  ring.addColorStop(1, "#24272b");
  ctx.fillStyle = ring;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#17181b";
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.56, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(210,215,222,0.55)";
  ctx.beginPath();
  ctx.arc(p.x - r * 0.18, p.y - r * 0.2, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

function hubBlock(ctx: Ctx, g: FluxGeometry): void {
  const { hub, hubR } = g;
  const b = ctx.createRadialGradient(hub.x - hubR * 0.4, hub.y - hubR * 0.4, hubR * 0.1, hub.x, hub.y, hubR * 1.1);
  b.addColorStop(0, "#c8cdd2");
  b.addColorStop(0.6, "#6e747c");
  b.addColorStop(1, "#2b2e33");
  ctx.fillStyle = b;
  ctx.beginPath();
  // A rounded triangle, points towards the three tubes' gaps.
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 3 + Math.PI;
    const x = hub.x + Math.cos(a) * hubR * 1.12;
    const y = hub.y + Math.sin(a) * hubR * 1.12;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.lineWidth = hubR * 0.7;
  ctx.strokeStyle = b;
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = "#121315";
  ctx.beginPath();
  ctx.arc(hub.x, hub.y, hubR * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

/** Short insulated wires from each connector into the back of the box. */
function wires(ctx: Ctx, g: FluxGeometry): void {
  const { S, win, tubes } = g;
  const ends: Pt[] = [
    { x: win.x0 + S * 0.01, y: win.y0 + S * 0.02 },
    { x: win.x1 - S * 0.01, y: win.y0 + S * 0.02 },
    { x: g.W / 2 + S * 0.16, y: win.y1 },
  ];
  const colors = ["#6e1d18", "#1c1d20", "#6e1d18"];
  tubes.forEach((t, i) => {
    const e = ends[i];
    if (!e) return;
    ctx.strokeStyle = colors[i] ?? "#1c1d20";
    ctx.lineWidth = S * 0.02;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(t.tip.x, t.tip.y);
    ctx.quadraticCurveTo((t.tip.x + e.x) / 2 + S * 0.03, (t.tip.y + e.y) / 2 + S * 0.05, e.x, e.y);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = S * 0.006;
    ctx.stroke();
  });
}

/**
 * Paints the box into `canvas` (sized here): box space offset by `pad`, at `dpr`.
 * Deterministic (a fixed seed): the same scuffs on every visit.
 */
export function paintBox(canvas: HTMLCanvasElement, g: FluxGeometry, pad: number, dpr: number): void {
  const { S, W, win } = g;
  const cw = W + pad * 2;
  const ch = S + pad * 2;
  canvas.width = Math.max(1, Math.round(cw * dpr));
  canvas.height = Math.max(1, Math.round(ch * dpr));
  const ctx = canvas.getContext("2d", PAINTED_ONCE);
  if (!ctx) return;
  const rng = createRng(1985);
  ctx.setTransform(dpr, 0, 0, dpr, pad * dpr, pad * dpr);
  ctx.clearRect(-pad, -pad, cw, ch);

  // Hoses off both sides, behind the box.
  hose(ctx, S, [
    { x: S * 0.01, y: S * 0.64 },
    { x: -S * 0.16, y: S * 0.66 },
    { x: -S * 0.2, y: S * 0.86 },
    { x: -S * 0.13, y: S * 1.22 },
  ]);
  hose(ctx, S, [
    { x: W - S * 0.01, y: S * 0.5 },
    { x: W + S * 0.2, y: S * 0.47 },
    { x: W + S * 0.26, y: S * 0.72 },
    { x: W + S * 0.42, y: S * 0.98 },
  ]);

  const r = S * 0.035;
  // A soft drop shadow: the box hangs in front of the dark.
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.75)";
  ctx.shadowBlur = S * 0.12;
  ctx.shadowOffsetY = S * 0.04;
  roundRect(ctx, 0, 0, W, S, r);
  ctx.fillStyle = "#3c4047";
  ctx.fill();
  ctx.restore();

  // Painted steel: grey, darker low down.
  roundRect(ctx, 0, 0, W, S, r);
  const steel = ctx.createLinearGradient(0, 0, W * 0.3, S);
  steel.addColorStop(0, "#5a6068");
  steel.addColorStop(0.45, "#43474e");
  steel.addColorStop(1, "#2a2d32");
  ctx.fillStyle = steel;
  ctx.fill();

  ctx.save();
  roundRect(ctx, 0, 0, W, S, r);
  ctx.clip();
  // Wear: speckle, scratches, chips down to bare metal, grime at the bottom.
  for (let i = 0; i < 260; i++) {
    const light = rng() < 0.5;
    ctx.fillStyle = light ? `rgba(200,205,212,${0.04 + rng() * 0.08})` : `rgba(10,10,12,${0.06 + rng() * 0.12})`;
    ctx.fillRect(rng() * W, rng() * S, S * (0.004 + rng() * 0.008), S * (0.004 + rng() * 0.008));
  }
  ctx.lineCap = "round";
  for (let i = 0; i < 22; i++) {
    const x = rng() * W;
    const y = rng() * S;
    const a = (rng() - 0.5) * 1.2 + (rng() < 0.5 ? 0 : Math.PI / 2);
    const l = S * (0.03 + rng() * 0.12);
    ctx.strokeStyle = `rgba(215,220,226,${0.08 + rng() * 0.16})`;
    ctx.lineWidth = Math.max(0.4, S * 0.004);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    // Chips along the edges and corners.
    const edge = rng();
    const x = edge < 0.5 ? (rng() < 0.5 ? rng() * S * 0.06 : W - rng() * S * 0.06) : rng() * W;
    const y = edge < 0.5 ? rng() * S : rng() < 0.5 ? rng() * S * 0.05 : S - rng() * S * 0.05;
    ctx.fillStyle = `rgba(160,166,172,${0.35 + rng() * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(x, y, S * (0.008 + rng() * 0.016), S * (0.005 + rng() * 0.01), rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const grime = ctx.createLinearGradient(0, S * 0.55, 0, S);
  grime.addColorStop(0, "rgba(28,22,16,0)");
  grime.addColorStop(1, "rgba(28,22,16,0.45)");
  ctx.fillStyle = grime;
  ctx.fillRect(0, 0, W, S);
  // A cool rim on the right edge: the blue of the scene's light.
  const rim = ctx.createLinearGradient(W - S * 0.07, 0, W, 0);
  rim.addColorStop(0, "rgba(120,140,220,0)");
  rim.addColorStop(1, "rgba(130,150,230,0.32)");
  ctx.fillStyle = rim;
  ctx.fillRect(W - S * 0.07, 0, S * 0.07, S);
  ctx.restore();

  // The body's edge: a lit top-left lip, a dark bottom-right one.
  roundRect(ctx, 0.5, 0.5, W - 1, S - 1, r);
  ctx.strokeStyle = "rgba(190,196,204,0.35)";
  ctx.lineWidth = Math.max(0.75, S * 0.008);
  ctx.stroke();

  // The window: a recess with a bevel, the back panel deep inside.
  const ww = win.x1 - win.x0;
  const wh = win.y1 - win.y0;
  const bev = S * 0.03;
  roundRect(ctx, win.x0 - bev, win.y0 - bev, ww + bev * 2, wh + bev * 2, S * 0.02);
  const bevel = ctx.createLinearGradient(win.x0, win.y0 - bev, win.x1, win.y1 + bev);
  bevel.addColorStop(0, "#23262a");
  bevel.addColorStop(0.5, "#3b3f45");
  bevel.addColorStop(1, "#7b8189");
  ctx.fillStyle = bevel;
  ctx.fill();
  ctx.save();
  roundRect(ctx, win.x0, win.y0, ww, wh, S * 0.012);
  ctx.clip();
  const back = ctx.createRadialGradient(g.hub.x, g.hub.y, S * 0.05, g.hub.x, g.hub.y, S * 0.55);
  back.addColorStop(0, "#22232a");
  back.addColorStop(1, "#0d0e11");
  ctx.fillStyle = back;
  ctx.fillRect(win.x0, win.y0, ww, wh);
  // The recess's shadow under the top and left edges.
  const sh = ctx.createLinearGradient(win.x0, win.y0, win.x0 + S * 0.08, win.y0 + S * 0.08);
  sh.addColorStop(0, "rgba(0,0,0,0.6)");
  sh.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sh;
  ctx.fillRect(win.x0, win.y0, ww, wh);
  // Mounting bolts on the back panel.
  for (const [u, v] of [
    [0.08, 0.6],
    [0.92, 0.6],
    [0.3, 0.92],
    [0.7, 0.92],
  ] as const) {
    rivet(ctx, win.x0 + ww * u, win.y0 + wh * v, S * 0.012);
  }
  wires(ctx, g);
  for (const t of g.tubes) tubeGlass(ctx, g, t);
  for (const t of g.tubes) connector(ctx, g, t.tip);
  hubBlock(ctx, g);
  // The glass pane: a faint tint, a smear and its edge.
  ctx.fillStyle = "rgba(150,170,200,0.05)";
  ctx.fillRect(win.x0, win.y0, ww, wh);
  ctx.strokeStyle = "rgba(220,228,240,0.07)";
  ctx.lineWidth = S * 0.05;
  ctx.beginPath();
  ctx.moveTo(win.x0 + ww * 0.55, win.y0 - S * 0.02);
  ctx.lineTo(win.x0 + ww * 0.15, win.y1 + S * 0.02);
  ctx.stroke();
  ctx.restore();
  roundRect(ctx, win.x0, win.y0, ww, wh, S * 0.012);
  ctx.strokeStyle = "rgba(205,215,228,0.22)";
  ctx.lineWidth = Math.max(0.6, S * 0.006);
  ctx.stroke();

  // Rust run down from two of the rivets.
  const rr = S * 0.017;
  const m = S * 0.045;
  for (const [x, y, l] of [
    [m, m, 0.16],
    [W - m, S * 0.38, 0.22],
  ] as const) {
    const run = ctx.createLinearGradient(0, y, 0, y + S * l);
    run.addColorStop(0, "rgba(120,62,28,0.55)");
    run.addColorStop(1, "rgba(120,62,28,0)");
    ctx.fillStyle = run;
    ctx.beginPath();
    ctx.moveTo(x - rr * 0.8, y);
    ctx.quadraticCurveTo(x - rr * 0.3, y + S * l * 0.6, x + rr * 0.1, y + S * l);
    ctx.quadraticCurveTo(x + rr * 0.6, y + S * l * 0.5, x + rr * 0.8, y);
    ctx.closePath();
    ctx.fill();
  }
  // Rivets round the frame.
  for (const [x, y] of [
    [m, m],
    [W - m, m],
    [m, S - m],
    [W - m, S - m],
    [m, S * 0.55],
    [W - m, S * 0.38],
    [W / 2, S - m * 0.75],
  ] as const) {
    rivet(ctx, x, y, rr);
  }
  labelTape(ctx, S, W, rng);
}
