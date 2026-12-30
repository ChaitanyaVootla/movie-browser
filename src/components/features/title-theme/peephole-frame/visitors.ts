/** Who may be in the hallway. Painted flat in a 400 x 400 picture, the lens bends them afterwards; the middle is seen nearly twice as large. */
type Ctx = CanvasRenderingContext2D;
type Rng = () => number;

function blob(c: Ctx, x: number, y: number, rx: number, ry: number, turn = 0): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
}
function shade(c: Ctx, x: number, y: number, r: number, stops: readonly [number, string][], fx = 0, fy = 0): CanvasGradient {
  const g = c.createRadialGradient(x + fx, y + fy, r * 0.05, x, y, r);
  for (const [o, s] of stops) g.addColorStop(o, s);
  return g;
}
function floorShadow(c: Ctx, x: number, y: number, rx: number, ry: number): void {
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  c.fillStyle = shade(c, 0, 0, rx, [[0, "rgba(14,8,4,0.7)"], [0.6, "rgba(14,8,4,0.4)"], [1, "rgba(14,8,4,0)"]]);
  blob(c, 0, 0, rx, rx);
  c.fill();
  c.restore();
}

const SKIN: readonly [number, string][] = [[0, "#fdebcd"], [0.3, "#f0c896"], [0.68, "#cd8c58"], [1, "#74401f"]];
/** A raw turkey, dressed for the party: sunglasses and a fez. */
export function paintTurkey(c: Ctx, rng: Rng): void {
  c.save();
  c.translate(200, 218);
  // Drumsticks thrown up like arms.
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    c.translate(38, -6);
    c.rotate(0.66);
    c.fillStyle = "#f4ead2";
    blob(c, -6, -101, 7.6, 8.4);
    c.fill();
    blob(c, 6.5, -100, 7.2, 8);
    c.fill();
    c.fillRect(-5, -98, 10.5, 24);
    c.fillStyle = "rgba(120,84,48,0.35)";
    c.fillRect(1.5, -92, 4, 18);
    c.fillStyle = shade(c, 0, -36, 52, SKIN, -9, -10);
    c.beginPath();
    c.moveTo(-8, -80);
    c.bezierCurveTo(-10, -62, -33, -50, -29, -14);
    c.bezierCurveTo(-24, 16, 22, 16, 28, -12);
    c.bezierCurveTo(33, -48, 12, -62, 9, -80);
    c.quadraticCurveTo(0, -85, -8, -80);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(120,54,40,0.55)";
    c.lineWidth = 1.2;
    c.stroke();
    c.restore();
  }
  // The bird: broad breast to the front.
  c.fillStyle = shade(c, 0, 8, 78, SKIN, -20, -30);
  c.beginPath();
  c.moveTo(0, -50);
  c.bezierCurveTo(30, -52, 50, -28, 58, 10);
  c.bezierCurveTo(66, 54, 36, 74, 0, 74);
  c.bezierCurveTo(-36, 74, -66, 54, -58, 10);
  c.bezierCurveTo(-50, -28, -30, -52, 0, -50);
  c.fill();
  c.strokeStyle = "rgba(110,48,36,0.6)";
  c.lineWidth = 1.4;
  c.stroke();
  // Wings folded at the sides.
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    c.translate(-7, 14);
    c.fillStyle = shade(c, 62, 22, 34, SKIN, -10, -14);
    c.beginPath();
    c.moveTo(52, -10);
    c.bezierCurveTo(78, -8, 86, 18, 72, 40);
    c.bezierCurveTo(62, 52, 50, 46, 54, 32);
    c.bezierCurveTo(60, 16, 50, 6, 52, -10);
    c.fill();
    c.strokeStyle = "rgba(110,48,36,0.6)";
    c.stroke();
    c.restore();
  }
  // Breastbone crease and goose bumps.
  c.strokeStyle = "rgba(140,70,54,0.4)";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(1, 22);
  c.quadraticCurveTo(-2, 44, 1, 62);
  c.stroke();
  for (let i = 0; i < 520; i++) {
    const a = rng() * 6.283;
    const r = Math.sqrt(rng());
    const [x, y] = [Math.cos(a) * r * 52, 16 + Math.sin(a) * r * 54];
    c.fillStyle = "rgba(128,58,44,0.3)";
    c.fillRect(x, y, 1.3, 1.1);
    c.fillStyle = "rgba(255,240,226,0.4)";
    c.fillRect(x - 0.8, y - 0.9, 1.1, 0.9);
  }
  for (const [x, y, rx, ry, t] of [[-34, -26, 11, 4, -0.7], [30, 30, 9, 3, -0.6], [-30, 40, 13, 3, 0.4]] as const) {
    c.fillStyle = "rgba(255,248,240,0.4)";
    blob(c, x, y, rx, ry, t);
    c.fill();
  }
  // Fez.
  c.save();
  c.translate(3, -43);
  c.rotate(0.13);
  c.scale(0.92, 0.92);
  const felt = c.createLinearGradient(-24, 0, 24, 0);
  felt.addColorStop(0, "#7c1420");
  felt.addColorStop(0.35, "#c02c34");
  felt.addColorStop(1, "#520a14");
  c.fillStyle = felt;
  c.beginPath();
  c.moveTo(-25, 3);
  c.lineTo(-18, -35);
  c.quadraticCurveTo(0, -40, 18, -35);
  c.lineTo(25, 3);
  c.quadraticCurveTo(0, 11, -25, 3);
  c.fill();
  c.fillStyle = "#d04a4c";
  blob(c, 0, -35.6, 18, 3.6);
  c.fill();
  c.strokeStyle = "#191014";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, -36);
  c.quadraticCurveTo(20, -42, 24, -24);
  c.stroke();
  for (let i = -3; i <= 3; i++) {
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(24, -26);
    c.lineTo(24.5 + i * 1.5, -8 + (i % 2));
    c.stroke();
  }
  c.restore();
  // Sunglasses, far too big.
  c.save();
  c.translate(0, -4);
  c.rotate(-0.05);
  c.scale(0.8, 0.8);
  c.fillStyle = "rgba(90,34,24,0.35)";
  for (const s of [-1, 1]) {
    blob(c, s * 28 + 2, 5, 28, 26);
    c.fill();
  }
  for (const s of [-1, 1]) {
    c.fillStyle = "#e8b414";
    blob(c, s * 28, 0, 28, 25);
    c.fill();
    c.strokeStyle = "#8c6206";
    c.lineWidth = 1.4;
    c.stroke();
    c.strokeStyle = "rgba(255,240,170,0.9)";
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(s * 28, 0, 25, 22, 0, Math.PI * 1.05, Math.PI * 1.7);
    c.stroke();
    const glass = c.createLinearGradient(0, -18, 0, 18);
    glass.addColorStop(0, "#151019");
    glass.addColorStop(1, "#4b3140");
    c.fillStyle = glass;
    blob(c, s * 28, 0, 20, 17.5);
    c.fill();
    c.fillStyle = "rgba(255,244,214,0.75)";
    blob(c, s * 28 - 8, -8, 5.5, 2.6, -0.6);
    c.fill();
  }
  c.fillStyle = "#e8b414";
  c.fillRect(-6, -8, 12, 7);
  c.restore();
  c.restore();
}

/** Short strokes that follow a body's roundness: feathers and down. */
function plumage(c: Ctx, rng: Rng, n: number, x: number, y: number, rx: number, ry: number, len: number, dir: number, tones: readonly string[]): void {
  for (let i = 0; i < n; i++) {
    const a = rng() * 6.283;
    const r = Math.sqrt(rng());
    const [px, py] = [x + Math.cos(a) * r * rx, y + Math.sin(a) * r * ry];
    const d = dir + (rng() - 0.5) * 0.8;
    const l = len * (0.5 + rng());
    c.strokeStyle = tones[(rng() * tones.length) | 0];
    c.lineWidth = 0.7 + rng() * 0.8;
    c.beginPath();
    c.moveTo(px, py);
    c.quadraticCurveTo(px + Math.cos(d) * l * 0.5, py + Math.sin(d) * l * 0.5 + 1, px + Math.cos(d + 0.25) * l, py + Math.sin(d + 0.25) * l);
    c.stroke();
  }
}

const DOWN = ["rgba(255,255,252,0.75)", "rgba(196,206,214,0.55)", "rgba(228,232,232,0.7)", "rgba(150,160,176,0.35)"] as const;
/** A white duck, looking up at the lens. */
export function paintDuck(c: Ctx, rng: Rng): void {
  c.save();
  c.translate(176, 246);
  floorShadow(c, 4, 46, 62, 11);
  c.strokeStyle = "#d9711c";
  c.lineWidth = 5;
  for (const x of [-10, 14]) {
    c.beginPath();
    c.moveTo(x, 26);
    c.lineTo(x + 2, 43);
    c.stroke();
    c.fillStyle = "#e6812a";
    c.beginPath();
    c.moveTo(x - 1, 40);
    c.lineTo(x + 18, 47);
    c.lineTo(x + 1, 49);
    c.lineTo(x - 8, 47);
    c.fill();
  }
  const white: readonly [number, string][] = [[0, "#ffffff"], [0.5, "#e9ebe6"], [0.8, "#b5bcc0"], [1, "#737a86"]];
  // Body with the tail cocked.
  c.fillStyle = shade(c, 0, 6, 66, white, -8, -30);
  c.beginPath();
  c.moveTo(-66, -18);
  c.bezierCurveTo(-52, -14, -44, -24, -14, -26);
  c.bezierCurveTo(24, -28, 48, -10, 46, 10);
  c.bezierCurveTo(44, 32, 14, 38, -14, 34);
  c.bezierCurveTo(-46, 30, -56, 6, -66, -18);
  c.fill();
  // Neck and head, up.
  c.fillStyle = shade(c, 32, -30, 46, white, -8, -14);
  c.beginPath();
  c.moveTo(12, -12);
  c.bezierCurveTo(26, -26, 18, -44, 19, -58);
  c.bezierCurveTo(20, -78, 52, -78, 53, -57);
  c.bezierCurveTo(54, -40, 44, -30, 47, -8);
  c.bezierCurveTo(46, 14, 14, 12, 12, -12);
  c.fill();
  plumage(c, rng, 460, -10, 6, 50, 24, 11, Math.PI - 0.1, DOWN);
  plumage(c, rng, 230, 33, -34, 14, 34, 7, 1.9, DOWN);
  // Wing.
  c.strokeStyle = "rgba(120,130,146,0.7)";
  c.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.moveTo(18 - i * 7, -8 + i * 2);
    c.bezierCurveTo(8 - i * 8, 18 - i, -20 - i * 7, 18 - i * 2, -38 - i * 4, 4 - i * 3);
    c.stroke();
  }
  // Bill, seen from a little above, and the eye.
  const bill = c.createLinearGradient(44, -64, 60, -44);
  bill.addColorStop(0, "#f8ab3c");
  bill.addColorStop(1, "#c45e12");
  c.fillStyle = bill;
  c.beginPath();
  c.moveTo(48, -66);
  c.bezierCurveTo(62, -68, 78, -72, 82, -66);
  c.bezierCurveTo(84, -58, 66, -51, 50, -51);
  c.closePath();
  c.fill();
  c.strokeStyle = "rgba(110,46,8,0.8)";
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(50, -57);
  c.quadraticCurveTo(66, -57, 81, -64);
  c.stroke();
  c.fillStyle = "#120c10";
  blob(c, 40, -62, 4.2, 4.6);
  c.fill();
  c.fillStyle = "#ffffff";
  blob(c, 38.6, -63.6, 1.4, 1.4);
  c.fill();
  c.restore();
}

/** The chick beside it. */
export function paintChick(c: Ctx, rng: Rng): void {
  c.save();
  c.translate(262, 262);
  c.scale(1.3, 1.3);
  floorShadow(c, 0, 25, 30, 6);
  c.strokeStyle = "#cf7a24";
  c.lineWidth = 2.6;
  for (const x of [-6, 6]) {
    c.beginPath();
    c.moveTo(x, 12);
    c.lineTo(x, 24);
    c.lineTo(x + 6, 25.5);
    c.moveTo(x, 24);
    c.lineTo(x - 5, 25.5);
    c.stroke();
  }
  const fluff: readonly [number, string][] = [[0, "#fff3a0"], [0.5, "#f7cf3e"], [1, "#a8720e"]];
  c.fillStyle = shade(c, 0, 0, 24, fluff, -5, -9);
  blob(c, 0, 1, 22, 18);
  c.fill();
  c.fillStyle = shade(c, 4, -20, 17, fluff, -4, -6);
  blob(c, 4, -20, 15, 14);
  c.fill();
  const tones = ["rgba(255,244,168,0.8)", "rgba(240,196,50,0.7)", "rgba(190,132,20,0.45)"] as const;
  for (let i = 0; i < 420; i++) {
    const head = i % 3 === 0;
    const a = rng() * 6.283;
    const [x, y, rx, ry] = head ? [4, -20, 14, 13] : [0, 1, 21, 17];
    const r = 0.55 + 0.45 * rng();
    c.strokeStyle = tones[(rng() * 3) | 0];
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r);
    c.lineTo(x + Math.cos(a + 0.12) * (rx * r + 4.4), y + Math.sin(a + 0.12) * (ry * r + 4.4));
    c.stroke();
  }
  c.fillStyle = "#e88a24";
  c.beginPath();
  c.moveTo(14, -24);
  c.lineTo(25, -20);
  c.lineTo(14, -16);
  c.fill();
  c.fillStyle = "#140d08";
  blob(c, 9, -23, 2.8, 3);
  c.fill();
  c.fillStyle = "#ffffff";
  blob(c, 8, -24, 0.9, 0.9);
  c.fill();
  c.restore();
}

/** The new couch, on end, wedged between the wall and the banister. */
export function paintCouch(c: Ctx, rng: Rng): void {
  c.save();
  c.translate(204, 204);
  c.rotate(-0.86);
  const cloth = (x: number, y: number, w: number, h: number, r: number, from: string, to: string) => {
    const g = c.createLinearGradient(x, y, x + w * 0.2, y + h);
    g.addColorStop(0, from);
    g.addColorStop(1, to);
    c.fillStyle = g;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
    c.strokeStyle = "rgba(48,16,8,0.8)";
    c.lineWidth = 1.6;
    c.stroke();
  };
  c.fillStyle = "#24160c";
  for (const x of [-76, 66]) c.fillRect(x, 36, 9, 15);
  cloth(-84, -44, 168, 62, 12, "#b8674a", "#6d3222"); // back
  cloth(-84, 12, 168, 28, 5, "#8e4630", "#431c12"); // base
  cloth(-68, -34, 66, 44, 9, "#cf8160", "#8b4630"); // back cushions
  cloth(2, -34, 66, 44, 9, "#ca7a5a", "#84412c");
  cloth(-68, 6, 66, 18, 7, "#d98d6c", "#8e4a33"); // seats
  cloth(2, 6, 66, 18, 7, "#d48766", "#88452f");
  cloth(-94, -16, 28, 56, 12, "#c47252", "#612c1d"); // arms
  cloth(66, -16, 28, 56, 12, "#b66547", "#562618");
  c.fillStyle = "rgba(70,48,28,0.8)";
  for (const [x, y] of [[-48, -14], [-22, -14], [22, -14], [48, -14]] as const) {
    blob(c, x, y, 2, 2);
    c.fill();
  }
  for (let i = 0; i < 700; i++) {
    c.fillStyle = rng() < 0.5 ? "rgba(255,246,222,0.16)" : "rgba(60,40,22,0.16)";
    c.fillRect(-90 + 180 * rng(), -42 + 82 * rng(), 2.4, 0.8);
  }
  c.restore();
}
