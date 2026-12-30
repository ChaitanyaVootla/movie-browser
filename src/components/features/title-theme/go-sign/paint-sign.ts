/** The sign's two faces: house paint and a wide brush on a cardboard box. Our own lettering, stroke by stroke. */
import { createRng } from "../kit";
import { textWidth, writeLine } from "../harley-bat/letters";

/** One face; the sheet holds the front above the back. */
export const FACE_W = 1024;
export const FACE_H = 717;

type P = readonly [number, number];

export function paintSign(canvas: HTMLCanvasElement): void {
  canvas.width = FACE_W;
  canvas.height = FACE_H * 2;
  const c = canvas.getContext("2d");
  if (!c) return;
  const rng = createRng(1981);
  const between = (a: number, b: number) => a + (b - a) * rng();
  c.lineCap = "round";
  c.lineJoin = "round";

  /** Bare board: brown, with the flutes pressing through in faint upright lines. */
  const board = (top: number) => {
    c.fillStyle = "rgb(158,120,76)";
    c.fillRect(0, top, FACE_W, FACE_H);
    for (let x = 0; x < FACE_W; x += 9) {
      c.fillStyle = `rgba(${rng() < 0.5 ? "70,44,20" : "205,168,120"},${between(0.04, 0.13)})`;
      c.fillRect(x + between(-1, 1), top, 4, FACE_H);
    }
    for (let i = 0; i < 900; i++) {
      c.fillStyle = `rgba(${rng() < 0.6 ? "60,38,18" : "214,180,134"},${between(0.05, 0.2)})`;
      c.fillRect(between(0, FACE_W), top + between(0, FACE_H), between(2, 20), between(1, 2.5));
    }
  };
  /** One pull of a loaded brush: many bristles side by side, running dry towards the end. */
  const brush = (pts: readonly P[], width: number, rgb: P3, load = 1) => {
    const bristles = Math.round(width / 1.7);
    let length = 0;
    const at = pts.map((p, i) => (length += i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0));
    for (let b = 0; b < bristles; b++) {
      const across = (b / (bristles - 1) - 0.5) * width;
      const dries = length * (load * between(0.72, 1.35) - 0.12 * Math.abs(across / width));
      const shade = between(0.82, 1.14);
      c.strokeStyle = `rgba(${rgb.map((v) => Math.min(255, Math.round(v * shade))).join(",")},${between(0.7, 0.95)})`;
      c.lineWidth = between(1.8, 3.6);
      c.beginPath();
      let pen = false;
      pts.forEach((p, i) => {
        const q = pts[Math.min(pts.length - 1, i + 1)];
        const o = pts[Math.max(0, i - 1)];
        const [tx, ty] = [q[0] - o[0], q[1] - o[1]];
        const l = Math.hypot(tx, ty) || 1;
        const [x, y] = [p[0] - (ty / l) * across + between(-0.7, 0.7), p[1] + (tx / l) * across + between(-0.7, 0.7)];
        if (at[i] > dries && rng() < 0.6) pen = false;
        else if (pen) c.lineTo(x, y);
        else {
          c.moveTo(x, y);
          pen = true;
        }
      });
      c.stroke();
    }
  };
  /** Long strokes need points along them for the bristles to break off between. */
  const fill = (pts: readonly P[], step = 14): P[] =>
    pts.flatMap((p, i) => {
      const q = pts[i + 1];
      if (!q) return [p];
      const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
      return Array.from({ length: n }, (_, k): P => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
    });
  const letter = (text: string, x: number, y: number, w: number, h: number, width: number, rgb: P3, drips: number) => {
    const wide = textWidth(text, 0.2);
    for (const run of writeLine(text, rng, 0.045, 0.2)) {
      const pts = fill(run.points.map(([px, py]): P => [x + (px / wide) * w, y + py * h]));
      brush(pts, width * between(0.9, 1.1), rgb, 1.25);
      brush(pts, width * 0.62, rgb.map((v) => v * 0.86) as unknown as P3, 1.1);
      if (rng() < drips) {
        // Too much paint: it ran before it dried.
        const low = pts.reduce((a, b) => (b[1] > a[1] ? b : a));
        const len = between(24, 74);
        c.fillStyle = `rgba(${rgb.join(",")},0.92)`;
        const t = between(3, 5);
        c.fillRect(low[0] - t / 2, low[1], t, len);
        c.beginPath();
        c.arc(low[0], low[1] + len, t * 0.85, 0, 7);
        c.fill();
      }
    }
  };
  const stain = (x: number, y: number, r: number, rgb: string, a: number) => {
    for (let k = 0; k < 9; k++) {
      const [px, py, pr] = [x + between(-r, r) * 0.55, y + between(-r, r) * 0.4, r * between(0.35, 0.85)];
      const g = c.createRadialGradient(px, py, 0, px, py, pr);
      g.addColorStop(0, `rgba(${rgb},${a * 0.5})`);
      g.addColorStop(0.82, `rgba(${rgb},${a * 0.42})`);
      g.addColorStop(0.94, `rgba(${rgb},${a})`); // a tide line where it dried
      g.addColorStop(1, `rgba(${rgb},0)`);
      c.fillStyle = g;
      c.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }
  };
  const crease = (pts: readonly P[]) => {
    for (const [dx, color, w] of [[2.5, "rgba(52,32,10,0.6)", 5], [-2, "rgba(250,232,168,0.55)", 3], [0, "rgba(150,112,68,0.95)", 2.5]] as const) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      pts.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x + dx, y + dx));
      c.stroke();
    }
  };

  // Front.
  c.save();
  c.beginPath();
  c.rect(0, 0, FACE_W, FACE_H);
  c.clip();
  board(0);
  // Yellow slapped on this way and that, thin where the brush ran out.
  for (let i = 0; i < 78; i++) {
    const [x, y, a, l] = [between(-60, FACE_W), between(-10, FACE_H + 10), between(-0.5, 0.5) + (rng() < 0.3 ? 1.3 : 0), between(240, 620)];
    const mid: P = [x + Math.cos(a) * l * 0.5 + between(-20, 20), y + Math.sin(a) * l * 0.5 + between(-24, 24)];
    const tone = between(0.86, 1.06);
    brush(fill([[x, y], mid, [x + Math.cos(a) * l, y + Math.sin(a) * l]], 34), between(44, 78), [214 * tone, 160 * tone, 36 * tone], between(0.7, 1.3));
  }
  c.strokeStyle = "rgba(60,52,40,0.28)"; // the pencil line it was meant to follow
  c.lineWidth = 2;
  for (const y of [318, 622]) {
    c.beginPath();
    c.moveTo(40, y + between(-4, 4));
    c.lineTo(FACE_W - 50, y + between(-8, 8));
    c.stroke();
  }
  letter("EVERYTHING", 62, 92, 900, 214, 31, [30, 24, 24], 0.1);
  letter("MUST GO", 92, 368, 838, 250, 47, [176, 28, 22], 0.36);
  brush(fill([[120, 664], [430, 652], [900, 668]]), 15, [176, 28, 22], 0.95);
  stain(880, 610, 190, "64,42,16", 0.2);
  stain(110, 70, 150, "72,46,16", 0.18);
  stain(520, 700, 150, "40,28,12", 0.16);
  crease([[655, -5], [640, 150], [668, 320], [646, 520], [660, FACE_H + 5]]);
  crease([[1030, 470], [905, 560], [842, 722]]);
  crease([[-5, 170], [90, 96], [150, -5]]);
    for (let i = 0; i < 26; i++) {
    // Paint gone in flakes round the corners and the fold.
    const [x, y] = rng() < 0.55 ? [between(0, 1) < 0.5 ? between(0, 90) : between(FACE_W - 110, FACE_W), between(0, FACE_H)] : [650 + between(-34, 34), between(0, FACE_H)];
    c.fillStyle = `rgba(${rng() < 0.7 ? "164,126,82" : "120,86,50"},0.92)`;
    c.beginPath();
    for (let k = 0; k < 9; k++) {
      const r = between(4, 19);
      c[k ? "lineTo" : "moveTo"](x + Math.cos(k * 0.7) * r * 1.5, y + Math.sin(k * 0.7) * r);
    }
    c.fill();
  }
  for (let i = 0; i < 90; i++) {
    // Scraped to the board, most along the edges.
    const edge = rng() < 0.7;
    const [x, y] = [between(0, FACE_W), edge ? (rng() < 0.5 ? between(0, 26) : FACE_H - between(0, 30)) : between(0, FACE_H)];
    c.strokeStyle = `rgba(${rng() < 0.6 ? "158,118,72" : "58,38,18"},${between(0.35, 0.85)})`;
    c.lineWidth = between(1, 5);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + between(-46, 46), y + between(-12, 12));
    c.stroke();
  }
  // Someone's shoe.
  c.globalAlpha = 0.3;
  c.translate(300, 560);
  c.rotate(-0.5);
  c.fillStyle = "rgb(36,26,16)";
  for (let i = 0; i < 9; i++) c.fillRect(-120 + i * 27, -34 + Math.abs(i - 5) * 3, 15, 68 - Math.abs(i - 5) * 6);
  c.restore();
  c.globalAlpha = 1;

  // Back: the box it was, tape over the stick, damp.
  c.save();
  c.beginPath();
  c.rect(0, FACE_H, FACE_W, FACE_H);
  c.clip();
  board(FACE_H);
  stain(260, FACE_H + 560, 220, "58,36,14", 0.16);
  stain(820, FACE_H + 180, 190, "58,36,14", 0.12);
  crease([[1024 - 655, FACE_H], [1024 - 640, FACE_H + 330], [1024 - 660, FACE_H * 2]]);
  for (const y of [118, 530]) {
    c.fillStyle = "rgba(196,178,138,0.82)";
    c.save();
    c.translate(490, FACE_H + y);
    c.rotate(between(-0.06, 0.06));
    c.fillRect(-150, -32, 300, 64);
    c.fillStyle = "rgba(120,98,62,0.35)";
    for (let i = 0; i < 6; i++) c.fillRect(-150, -32 + i * 11 + between(-2, 2), 300, 2);
    c.restore();
  }
  c.restore();
}
type P3 = readonly [number, number, number];
