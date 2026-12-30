/**
 * The engraving: two faces side by side (the sides', the top's), our own geometry. Red = height
 * (white = untouched metal), green = cuts the spell shows through, blue = scratches. Painted once.
 */
import { between, type Rng } from "../kit";

export const FACE_PX = 512;
type Pen = CanvasRenderingContext2D;

function ring(c: Pen, r: number, from = 0, to = Math.PI * 2) {
  c.beginPath();
  c.arc(0, 0, r, from, to);
  c.stroke();
}
function path(c: Pen, ...p: number[]) {
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.stroke();
}
/** One small sign out of a stave and a few strokes, never the same twice. */
function sign(c: Pen, x: number, y: number, s: number, turn: number, rng: Rng) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  path(c, 0, -s, 0, s);
  for (let k = 0; k < 3; k++) {
    const [y0, dir, kind] = [between(rng, -0.8, 0.6) * s, rng() < 0.5 ? -1 : 1, rng()];
    if (kind < 0.4) path(c, 0, y0, dir * s * 0.62, y0 + s * 0.42);
    else if (kind < 0.7) path(c, 0, y0, dir * s * 0.55, y0, dir * s * 0.55, y0 + s * 0.5);
    else {
      c.beginPath();
      c.arc(dir * s * 0.34, y0, s * 0.2, 0, 7);
      c.stroke();
    }
  }
  c.restore();
}
/** The cuts of one face in units of half a face (-1..1); `glow` = only those the light comes through. */
function face(c: Pen, top: boolean, glow: boolean, rng: Rng) {
  const quarter = (draw: () => void) => {
    for (let q = 0; q < 4; q++) {
      c.save();
      c.rotate((q * Math.PI) / 2);
      draw();
      c.restore();
    }
  };
  c.lineCap = c.lineJoin = "round";
  if (!glow) {
    c.lineWidth = 0.0125;
    for (const r of [0.315, 0.5, 0.52, 0.735, 0.755]) ring(c, r);
    quarter(() => {
      // A groove just inside the frame, and steps in its band.
      path(c, -0.8, 0.8, 0.8, 0.8);
      path(c, -0.86, 0.975, 0.86, 0.975);
      for (let i = -8; i <= 8; i++) path(c, i * 0.098 - 0.03, 0.87, i * 0.098, 0.945, i * 0.098 + 0.03, 0.87);
      // Corner fans.
      for (let i = 0; i < 6; i++) path(c, 0.79, 0.79, 0.79 - 0.21 * Math.cos((i / 5) * 1.571), 0.79 - 0.21 * Math.sin((i / 5) * 1.571));
      c.beginPath();
      c.arc(0.79, 0.79, 0.21, Math.PI, Math.PI * 1.5);
      c.stroke();
    });
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const r = i % 6 ? 0.708 : 0.69;
      path(c, Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * 0.735, Math.sin(a) * 0.735);
    }
  }
  // The signs between the rings, and a figure over all of it: these carry the light.
  c.lineWidth = 0.0135;
  const n = top ? 10 : 12;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    sign(c, Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.074, a + Math.PI / 2, rng);
  }
  c.lineWidth = 0.012;
  if (top) {
    const p: number[] = [];
    for (let i = 0; i <= 7; i++) p.push(Math.cos((i * 3 * Math.PI * 2) / 7) * 0.5, Math.sin((i * 3 * Math.PI * 2) / 7) * 0.5);
    path(c, ...p);
  } else
    quarter(() => {
      path(c, 0.32, 0, 0.41, 0.09, 0.5, 0, 0.41, -0.09, 0.32, 0);
      c.beginPath();
      c.arc(0.36, 0.36, 0.1, Math.PI * 0.6, Math.PI * 1.9);
      c.stroke();
    });
  // The medallion: six petals from circles, inside a ring.
  ring(c, 0.21);
  for (let i = 0; i < 6; i++) {
    c.save();
    c.rotate((i * Math.PI) / 3);
    c.beginPath();
    c.arc(0.12, 0, 0.12, Math.PI * 0.68, Math.PI * 1.32);
    c.stroke();
    path(c, 0.15, 0.03, 0.18, 0, 0.15, -0.03);
    c.restore();
  }
}

export function paintEngraving(seeded: () => Rng): HTMLCanvasElement | null {
  const make = () => {
    const canvas = document.createElement("canvas");
    canvas.width = FACE_PX * 2;
    canvas.height = FACE_PX;
    return { canvas, c: canvas.getContext("2d") };
  };
  const out = make();
  if (!out.c) return null;
  out.c.fillStyle = "#f00";
  out.c.fillRect(0, 0, FACE_PX * 2, FACE_PX);
  /** One channel: painted apart in white on black, then laid in. */
  const lay = (colour: string, mode: GlobalCompositeOperation, blur: number, paint: (c: Pen) => void) => {
    const { canvas, c } = make();
    if (!c || !out.c) return;
    c.filter = `blur(${blur}px)`;
    paint(c);
    c.filter = "none";
    c.globalCompositeOperation = "source-in";
    c.fillStyle = colour;
    c.fillRect(0, 0, FACE_PX * 2, FACE_PX);
    out.c.globalCompositeOperation = mode;
    out.c.drawImage(canvas, 0, 0);
  };
  const both = (glow: boolean) => (c: Pen) => {
    c.strokeStyle = c.fillStyle = "#fff";
    const rng = seeded();
    for (const top of [false, true]) {
      c.save();
      c.translate(FACE_PX * (top ? 1.5 : 0.5), FACE_PX / 2);
      c.scale(FACE_PX / 2, FACE_PX / 2);
      face(c, top, glow, rng);
      c.restore();
    }
  };
  lay("#000", "source-over", 0.45, both(false));
  lay("#0f0", "lighter", 0.6, both(true));
  lay("#00f", "lighter", 0.4, (c) => {
    const rng = seeded();
    c.strokeStyle = "#fff";
    for (let i = 0; i < 260; i++) {
      const [x, y, a, l] = [rng() * FACE_PX * 2, rng() * FACE_PX, between(rng, -0.5, 1.1), 6 + rng() ** 3 * 120];
      c.globalAlpha = between(rng, 0.15, 0.9);
      c.lineWidth = between(rng, 0.5, 1.3);
      path(c, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l);
    }
  });
  return out.canvas;
}
