import { createRng, type Rect } from "../kit";

/** Everything on the wall that never moves by itself, in the cartoon's own terms: ink outlines, flat colour, one cel shadow. The chalk on it is real chalk. */
export const INK = "#2a1412";
/** Margins round the board's box, in units of its height: wire above, tray and wall shadow below and beside. */
export const MARGIN = { top: 0.2, right: 0.09, bottom: 0.14, left: 0.05 };
export const FRAME = 0.056;

export const slateOf = (w: number, h: number): Rect => ({ left: h * FRAME, top: h * FRAME, width: w - 2 * h * FRAME, height: h * (1 - 2 * FRAME) });

type Ctx = CanvasRenderingContext2D;
function poly(c: Ctx, pts: readonly (readonly [number, number])[]): void {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
}

/** `w` x `h` = the frame's outer box, its top left at 0,0. */
export function paintBoard(c: Ctx, w: number, h: number): void {
  const rng = createRng(456);
  const f = h * FRAME;
  const line = Math.max(1.1, h * 0.0098);
  c.lineJoin = "round";
  c.lineCap = "round";
  // Its shadow on the pink wall, thrown right and down a little, hard-edged like the family's.
  const cast = c.createLinearGradient(0, 0, w, 0);
  cast.addColorStop(0, "rgba(0,0,4,0.3)");
  cast.addColorStop(0.45, "rgba(70,10,36,0.3)");
  cast.addColorStop(1, "rgba(134,22,66,0.27)");
  c.fillStyle = cast;
  c.beginPath();
  c.roundRect(h * 0.045, h * 0.035, w + h * 0.012, h * 1.055, h * 0.012);
  c.fill();
  // Wire and nail.
  const nail = [w * 0.5, -h * 0.145] as const;
  c.strokeStyle = INK;
  c.lineWidth = line * 0.72;
  c.beginPath();
  c.moveTo(w * 0.33, h * 0.01);
  c.lineTo(...nail);
  c.lineTo(w * 0.67, h * 0.01);
  c.stroke();
  c.fillStyle = "#5d6a6b";
  c.beginPath();
  c.arc(nail[0], nail[1], h * 0.021, 0, 7);
  c.fill();
  c.stroke();
  // Frame: four mitred boards, the light from above.
  const o = [[0, 0], [w, 0], [w, h], [0, h]] as const;
  const n = [[f, f], [w - f, f], [w - f, h - f], [f, h - f]] as const;
  const tone = ["#c98f45", "#a56d31", "#b07735", "#b98040"];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    poly(c, [o[i], o[j], n[j], n[i]]);
    c.fillStyle = tone[i];
    c.fill();
  }
  // Cel shade: the inner lip of the top and left boards, the outer edge of the others.
  c.fillStyle = "rgba(96,48,18,0.42)";
  poly(c, [[f * 0.72, f * 0.72], [w - f * 0.72, f * 0.72], n[1], n[0]]);
  c.fill();
  poly(c, [[f * 0.72, f * 0.72], n[0], n[3], [f * 0.72, h - f * 0.72]]);
  c.fill();
  poly(c, [[w, 0], [w, h], [w - f * 0.34, h - f * 0.3], [w - f * 0.34, f * 0.3]]);
  c.fill();
  // Two scuffs and the grain, as few strokes as an animator would allow himself.
  c.strokeStyle = "rgba(92,46,18,0.55)";
  c.lineWidth = line * 0.5;
  for (const [x, y, l] of [[0.14, 0.5, 0.1], [0.56, 0.42, 0.13], [0.8, 0.6, 0.06]] as const) {
    c.beginPath();
    c.moveTo(w * x, f * y);
    c.lineTo(w * (x + l), f * (y + 0.06));
    c.stroke();
  }
  c.strokeStyle = INK;
  c.lineWidth = line * 0.62;
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    c.moveTo(o[i][0], o[i][1]);
    c.lineTo(n[i][0], n[i][1]);
  }
  c.stroke();
  paintSlate(c, slateOf(w, h), h, rng);
  c.strokeStyle = INK;
  c.lineWidth = line;
  c.strokeRect(f, f, w - 2 * f, h - 2 * f);
  c.beginPath();
  c.roundRect(0, 0, w, h, h * 0.012);
  c.stroke();
  paintTray(c, w, h, line, rng);
}

function paintSlate(c: Ctx, s: Rect, h: number, rng: () => number): void {
  c.save();
  c.beginPath();
  c.rect(s.left, s.top, s.width, s.height);
  c.clip();
  c.fillStyle = "#2c6a52";
  c.fillRect(s.left, s.top, s.width, s.height);
  // Years of wiping: long pale swipes in the direction of an arm, and clouds where the cloth stopped.
  for (let i = 0; i < 26; i++) {
    const x = s.left + s.width * rng();
    const y = s.top + s.height * rng();
    const r = h * (0.1 + 0.26 * rng());
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(214,232,214,${0.03 + 0.05 * rng()})`);
    g.addColorStop(1, "rgba(214,232,214,0)");
    c.save();
    c.translate(x, y);
    c.rotate(-0.16 + 0.3 * rng());
    c.scale(2.6, 0.62);
    c.fillStyle = g;
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.restore();
  }
  for (let i = 0; i < 70; i++) {
    const y = s.top + s.height * rng();
    const x = s.left + s.width * (rng() * 0.8 - 0.05);
    const l = s.width * (0.1 + 0.3 * rng());
    c.strokeStyle = `rgba(222,238,222,${0.015 + 0.045 * rng()})`;
    c.lineWidth = 0.5 + rng() * h * 0.012;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + l * 0.5, y - h * 0.03 * rng(), x + l, y + h * 0.02 * (rng() - 0.5));
    c.stroke();
  }
  // The frame's cel shadow on the slate.
  c.fillStyle = "rgba(8,34,30,0.42)";
  poly(c, [[s.left, s.top], [s.left + s.width, s.top], [s.left + s.width, s.top + h * 0.03], [s.left + h * 0.026, s.top + h * 0.03], [s.left + h * 0.026, s.top + s.height], [s.left, s.top + s.height]]);
  c.fill();
  c.restore();
}

function paintTray(c: Ctx, w: number, h: number, line: number, rng: () => number): void {
  const [x, y, tw] = [w * 0.025, h * 0.985, w * 0.95];
  const [lip, face] = [h * 0.02, h * 0.046];
  c.fillStyle = "#dca45a";
  c.fillRect(x, y, tw, lip);
  c.fillStyle = "#b07535";
  c.fillRect(x, y + lip, tw, face);
  c.fillStyle = "rgba(96,48,18,0.42)";
  c.fillRect(x, y + lip + face * 0.62, tw, face * 0.38);
  // Chalk dust along the ledge.
  for (let i = 0; i < 90; i++) {
    c.fillStyle = `rgba(250,250,244,${0.12 + 0.4 * rng()})`;
    c.fillRect(x + tw * (0.02 + 0.96 * rng()), y + lip * (0.35 + rng() * 0.65), 0.5 + rng() * h * 0.012, 0.6);
  }
  c.strokeStyle = INK;
  c.lineWidth = line;
  c.beginPath();
  c.roundRect(x, y, tw, lip + face, h * 0.008);
  c.stroke();
  c.lineWidth = line * 0.5;
  c.beginPath();
  c.moveTo(x, y + lip);
  c.lineTo(x + tw, y + lip);
  c.stroke();
  // Two stubs that nobody uses.
  stub(c, w * 0.2, y - h * 0.002, h * 0.075, h * 0.03, "#f2c2cf", line);
  stub(c, w * 0.262, y - h * 0.001, h * 0.045, h * 0.028, "#f6e9a4", line);
}

function stub(c: Ctx, x: number, bottom: number, l: number, d: number, fill: string, line: number): void {
  c.fillStyle = fill;
  c.strokeStyle = INK;
  c.lineWidth = line * 0.72;
  c.beginPath();
  c.roundRect(x, bottom - d, l, d, d * 0.3);
  c.fill();
  c.fillStyle = "rgba(90,60,90,0.18)";
  c.fillRect(x, bottom - d * 0.42, l, d * 0.42);
  c.stroke();
}

/** The still is dark on the logo's side: the board stands in the same dark. */
export function paintDusk(c: Ctx, w: number, h: number, share: number): void {
  if (share <= 0) return;
  c.save();
  c.globalCompositeOperation = "source-atop";
  const g = c.createLinearGradient(-h * 0.05, 0, w * 0.75, 0);
  g.addColorStop(0, `rgba(10,6,16,${share})`);
  g.addColorStop(0.4, `rgba(10,6,16,${share * 0.52})`);
  g.addColorStop(1, "rgba(10,6,16,0)");
  c.fillStyle = g;
  c.fillRect(-h, -h, w + 2 * h, h * 3);
  c.restore();
}

/** The stick in use: `l` long, tip at 0,0, lying along +x. */
export function paintChalk(c: Ctx, l: number, d: number): void {
  const line = Math.max(0.9, d * 0.2);
  c.lineJoin = "round";
  c.fillStyle = "#fbfaf3";
  c.beginPath();
  c.moveTo(0, -d * 0.18);
  c.lineTo(d * 0.42, -d * 0.5);
  c.lineTo(l, -d * 0.5);
  c.lineTo(l, d * 0.5);
  c.lineTo(d * 0.2, d * 0.5);
  c.closePath();
  c.fill();
  c.fillStyle = "rgba(120,130,170,0.32)";
  c.fillRect(d * 0.2, d * 0.1, l - d * 0.2, d * 0.4);
  c.strokeStyle = INK;
  c.lineWidth = line;
  c.stroke();
}

/** The felt eraser, seen from its side: wood back, felt sole down. */
export function paintEraser(c: Ctx, w: number, h: number): void {
  const line = Math.max(1, h * 0.09);
  c.lineJoin = "round";
  c.strokeStyle = INK;
  c.lineWidth = line;
  c.fillStyle = "#4d4a5c";
  c.beginPath();
  c.roundRect(w * 0.02, h * 0.44, w * 0.96, h * 0.56, h * 0.1);
  c.fill();
  c.stroke();
  c.fillStyle = "rgba(244,246,240,0.75)";
  c.fillRect(w * 0.05, h * 0.82, w * 0.9, h * 0.13);
  c.lineWidth = line * 0.5;
  for (let i = 1; i < 7; i++) {
    c.beginPath();
    c.moveTo(w * (i / 7), h * 0.52);
    c.lineTo(w * (i / 7), h * 0.96);
    c.stroke();
  }
  c.lineWidth = line;
  c.fillStyle = "#d9503c";
  c.beginPath();
  c.roundRect(0, 0, w, h * 0.48, h * 0.14);
  c.fill();
  c.fillStyle = "rgba(255,220,190,0.45)";
  c.fillRect(w * 0.08, h * 0.09, w * 0.6, h * 0.1);
  c.stroke();
}
