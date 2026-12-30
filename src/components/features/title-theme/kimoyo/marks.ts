/** The marks etched into the beads: eight of our own, from rings, steps, ribs and dots. White on black, one atlas of 4 x 2 cells. */
export const MARKS = 8;
const CELL = 128;

type Pen = CanvasRenderingContext2D;
const line = (c: Pen, ...p: number[]) => {
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.stroke();
};
const arc = (c: Pen, x: number, y: number, r: number, a: number, b: number) => {
  c.beginPath();
  c.arc(x, y, r, a, b);
  c.stroke();
};
const dot = (c: Pen, x: number, y: number, r = 4) => {
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
};
/** Each draws around (0, 0), within about 44. */
const DRAW: readonly ((c: Pen) => void)[] = [
  (c) => {
    for (const y of [-22, -4, 14]) line(c, -26, y + 13, 0, y - 7, 26, y + 13);
    dot(c, 0, 36);
  },
  (c) => {
    arc(c, 0, 0, 36, 0.5, 2.7);
    arc(c, 0, 0, 36, 3.6, 5.8);
    arc(c, 0, 0, 22, 2, 4.4);
    arc(c, 0, 0, 22, 5.2, 7.5);
    dot(c, 0, 0, 7);
  },
  (c) => {
    line(c, 0, -38, 0, 38);
    for (const y of [-26, -9, 8]) line(c, -22, y + 12, 0, y, 22, y + 12);
    line(c, -13, 38, 13, 38);
  },
  (c) => {
    line(c, -34, 22, -34, 4, -12, 4, -12, -14, 10, -14, 10, -32, 34, -32);
    line(c, -12, 30, 10, 30, 10, 8, 34, 8);
    dot(c, 26, 28);
    dot(c, -28, -22);
  },
  (c) => {
    arc(c, -12, 0, 28, 1.75, 4.5);
    arc(c, 12, 0, 28, -1.4, 1.4);
    line(c, 0, -34, 0, 34);
    dot(c, -14, 0, 4);
    dot(c, 14, 0, 4);
  },
  (c) => {
    line(c, -34, 28, 0, -32, 34, 28, -34, 28);
    line(c, -14, 28, 0, 3, 14, 28);
    dot(c, -28, -22, 4);
    dot(c, 28, -22, 4);
  },
  (c) => {
    line(c, 28, 28, -28, 28, -28, -28, 28, -28, 28, 10, -10, 10, -10, -10, 10, -10);
  },
  (c) => {
    for (let i = 0; i < 8; i++) dot(c, Math.cos(i * 0.785) * 34, Math.sin(i * 0.785) * 34, 4.5);
    line(c, -17, 0, 17, 0);
    line(c, 0, -17, 0, 17);
    arc(c, 0, 0, 20, 0, 7);
  },
];
export function paintMarks(): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = CELL * 4;
  canvas.height = CELL * 2;
  const c = canvas.getContext("2d");
  if (!c) return null;
  c.fillStyle = "#000";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.filter = "blur(0.9px)"; // a cut has sloping sides
  c.strokeStyle = c.fillStyle = "#fff";
  c.lineWidth = 5;
  c.lineJoin = c.lineCap = "round";
  DRAW.forEach((draw, i) => {
    c.save();
    c.translate(CELL * ((i % 4) + 0.5), CELL * (Math.floor(i / 4) + 0.5));
    draw(c);
    c.restore();
  });
  return canvas;
}
