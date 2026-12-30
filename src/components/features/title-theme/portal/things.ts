/** What it burps out, and flying slime: drawn once as flat cartoon sprites with an ink line. */
type Ctx = CanvasRenderingContext2D;
export const THINGS = ["crystal", "sock", "bolt"] as const;
export type Thing = (typeof THINGS)[number];
const INK = "#071a10";

function sprite(size: number, dpr: number, draw: (c: Ctx) => void): HTMLCanvasElement {
  const el = document.createElement("canvas");
  el.width = el.height = Math.ceil(size * dpr);
  const c = el.getContext("2d");
  if (c) {
    // Every thing is authored on a 100 x 100 sheet.
    c.scale(el.width / 100, el.width / 100);
    c.lineJoin = c.lineCap = "round";
    draw(c);
  }
  return el;
}
const poly = (c: Ctx, pts: number[]) => {
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
};
const fill = (c: Ctx, color: string, pts?: number[]) => {
  if (pts) poly(c, pts);
  c.fillStyle = color;
  c.fill();
};
const ink = (c: Ctx, width: number, pts?: number[]) => {
  if (pts) poly(c, pts);
  c.strokeStyle = INK;
  c.lineWidth = width;
  c.stroke();
};
/** A dollop of what it came through, still on it. */
function slime(c: Ctx, path: Path2D, gloss: Path2D) {
  c.fillStyle = "#5fd824";
  c.fill(path);
  c.strokeStyle = INK;
  c.lineWidth = 3.4;
  c.stroke(path);
  c.strokeStyle = "#f3ffd0";
  c.lineWidth = 3;
  c.stroke(gloss);
}

function crystal(c: Ctx) {
  const shard = (o: number[], left: string, right: string, top: string) => {
    // o: base left, base right, shoulder left, shoulder right, tip, ridge foot, ridge shoulder
    const [ax, ay, bx, by, cx, cy, dx, dy, tx, ty, fx, fy, rx, ry] = o;
    fill(c, left, [ax, ay, cx, cy, rx, ry, fx, fy]);
    fill(c, right, [fx, fy, rx, ry, dx, dy, bx, by]);
    fill(c, top, [cx, cy, tx, ty, rx, ry]);
    fill(c, left, [rx, ry, tx, ty, dx, dy]);
    c.beginPath();
    c.moveTo(fx, fy);
    c.lineTo(rx, ry);
    c.moveTo(cx, cy);
    c.lineTo(rx, ry);
    c.lineTo(dx, dy);
    c.moveTo(rx, ry);
    c.lineTo(tx, ty);
    c.strokeStyle = "rgba(60,8,70,0.55)";
    c.lineWidth = 1.8;
    c.stroke();
    ink(c, 4.4, [ax, ay, cx, cy, tx, ty, dx, dy, bx, by, fx, fy]);
  };
  shard([24, 74, 42, 86, 9, 44, 26, 38, 11, 27, 34, 83, 19, 45], "#c23bd0", "#8a24ab", "#f29bf0");
  shard([58, 86, 78, 74, 74, 42, 92, 48, 88, 31, 66, 84, 84, 47], "#b531c6", "#7d1f9e", "#ec8cec");
  shard([32, 86, 68, 86, 30, 34, 66, 32, 50, 7, 47, 92, 45, 38], "#e25be4", "#a42fc0", "#ffc9fb");
  c.beginPath();
  c.moveTo(38, 44);
  c.lineTo(39, 66);
  c.strokeStyle = "#ffe6ff";
  c.lineWidth = 3.4;
  c.stroke();
  slime(c, new Path2D("M22 78 Q30 68 41 77 Q52 70 62 78 Q74 70 80 80 Q82 90 68 91 Q66 99 60 92 Q46 98 34 92 Q20 92 22 78Z"), new Path2D("M33 81 Q39 79 43 82"));
}
function sock(c: Ctx) {
  const body = new Path2D("M33 8 L64 11 L61 48 Q61 57 70 63 L86 74 Q95 82 87 90 Q80 96 68 91 L38 76 Q27 69 29 56 Z");
  c.save();
  c.clip(body);
  c.fillStyle = "#efe9d6";
  c.fillRect(0, 0, 100, 100);
  c.fillStyle = "#cfc6b4";
  c.fill(new Path2D("M25 8 L41 9 L38 56 Q38 66 48 72 L80 96 L30 96 Z"));
  c.fillStyle = "#e8542a";
  c.fill(new Path2D("M25 21 L70 25 L70 33 L25 29 Z M25 36 L70 39 L70 46 L25 43 Z"));
  c.fillStyle = "#b63a18";
  c.fill(new Path2D("M25 21 L40 22 L39 30 L25 29 Z M25 36 L39 37 L39 44 L25 43 Z"));
  c.fillStyle = "#8fa3b8";
  c.fill(new Path2D("M74 60 Q66 76 72 98 L100 98 L98 62 Z M24 58 Q40 58 46 80 L20 84 Z"));
  c.restore();
  c.strokeStyle = INK;
  c.lineWidth = 4.4;
  c.stroke(body);
  c.lineWidth = 2.4;
  c.stroke(new Path2D("M32 17 L63 20 M56 52 Q50 57 43 56 M59 60 Q55 65 49 65"));
  slime(c, new Path2D("M66 84 Q70 70 82 71 Q98 78 90 91 Q84 97 80 93 Q78 101 73 94 Q64 94 66 84Z"), new Path2D("M75 78 Q80 74 85 78"));
}
function bolt(c: Ctx) {
  c.translate(50, 50);
  c.rotate(-0.62);
  c.translate(-50, -50);
  fill(c, "#8f9db0", [38, 34, 62, 34, 62, 90, 57, 95, 43, 95, 38, 90]);
  fill(c, "#c6d2de", [42, 34, 50, 34, 50, 95, 43, 95, 42, 90]);
  fill(c, "#5d6b80", [56, 34, 62, 34, 62, 90, 57, 95, 56, 95]);
  ink(c, 4.2, [38, 34, 62, 34, 62, 90, 57, 95, 43, 95, 38, 90]);
  c.beginPath();
  for (let y = 46; y < 92; y += 7.6) {
    c.moveTo(37, y + 3);
    c.lineTo(63, y - 2);
  }
  c.strokeStyle = INK;
  c.lineWidth = 2.6;
  c.stroke();
  fill(c, "#aebccb", [24, 14, 76, 14, 80, 24, 76, 36, 24, 36, 20, 24]);
  fill(c, "#dbe5ee", [24, 14, 42, 14, 40, 36, 24, 36, 20, 24]);
  fill(c, "#71809a", [62, 14, 76, 14, 80, 24, 76, 36, 63, 36]);
  c.beginPath();
  c.moveTo(42, 14);
  c.lineTo(40, 36);
  c.moveTo(62, 14);
  c.lineTo(63, 36);
  c.lineWidth = 2.2;
  c.stroke();
  ink(c, 4.4, [24, 14, 76, 14, 80, 24, 76, 36, 24, 36, 20, 24]);
  slime(c, new Path2D("M46 12 Q50 2 64 7 Q80 8 79 19 Q77 25 73 22 Q71 33 66 24 Q58 26 55 20 Q45 21 46 12Z"), new Path2D("M55 11 Q60 8 66 11"));
}

export interface Sprites {
  things: Record<Thing, HTMLCanvasElement>;
  drop: HTMLCanvasElement;
}
export function makeSprites(thing: number, dpr: number): Sprites {
  return {
    things: { crystal: sprite(thing, dpr, crystal), sock: sprite(thing, dpr, sock), bolt: sprite(thing, dpr, bolt) },
    drop: sprite(26, dpr, (c) => {
      const d = new Path2D("M50 8 Q58 34 74 52 Q88 76 68 90 Q50 99 32 90 Q12 76 26 52 Q42 34 50 8Z");
      c.fillStyle = "#5fd824";
      c.fill(d);
      c.save();
      c.clip(d);
      c.fillStyle = "#279a1c";
      c.fill(new Path2D("M62 30 Q84 60 60 78 Q44 90 20 82 L20 104 L96 104 L96 40Z"));
      c.restore();
      c.strokeStyle = INK;
      c.lineWidth = 11;
      c.stroke(d);
      c.strokeStyle = "#f3ffd0";
      c.lineWidth = 9;
      c.stroke(new Path2D("M37 58 Q34 66 37 72"));
    }),
  };
}
