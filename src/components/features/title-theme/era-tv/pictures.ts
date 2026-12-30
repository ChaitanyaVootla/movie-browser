/** What is on: our own test cards and silhouettes, one card and one scene a decade, drawn small. */
import { couple, pair } from "./figures";

type Ctx = CanvasRenderingContext2D;
export const PIC = { w: 176, h: 132 };
const TAU = Math.PI * 2;

const disc = (c: Ctx, x: number, y: number, r: number, color: string) => {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
};
const ring = (c: Ctx, x: number, y: number, r: number, width: number, color: string) => {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.stroke();
};
const hex = (c: Ctx, x: number, y: number, r: number) => {
  c.beginPath();
  for (let i = 0; i < 6; i++) c.lineTo(x + r * Math.cos((i * TAU) / 6), y + r * Math.sin((i * TAU) / 6));
  c.closePath();
};
const cast = (c: Ctx, x: number, floor: number, height: number, color: string, draw: () => void) => {
  c.save();
  c.translate(x, floor);
  c.scale(height / 100, height / 100);
  c.translate(-50, -100);
  c.fillStyle = color;
  draw();
  c.restore();
};

/** A plain card of lines, circles and greys, no letters. `hues` for the colour bars. */
function card(c: Ctx, paper: string, line: string, hues: string[] | null): void {
  const { w, h } = PIC;
  c.fillStyle = paper;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = line;
  c.lineWidth = 0.9;
  c.beginPath();
  for (let x = w / 2 % 14.6; x < w; x += 14.6) c.rect(x, -2, 0, h + 4);
  for (let y = (h / 2) % 14.6; y < h; y += 14.6) c.rect(-2, y, w + 4, 0);
  c.stroke();
  for (const [x, y] of [[24, 22], [w - 24, 22], [24, h - 22], [w - 24, h - 22]]) {
    disc(c, x, y, 13, paper);
    ring(c, x, y, 13, 1.6, line);
    ring(c, x, y, 7.5, 1.2, line);
    disc(c, x, y, 2.6, line);
  }
  const [x, y] = [w / 2, h / 2];
  disc(c, x, y, 52, paper);
  c.save();
  c.beginPath();
  c.arc(x, y, 52, 0, TAU);
  c.clip();
  const bars = hues ?? ["#e9e9e4", "#bdbdb8", "#92928e", "#696966", "#434341", "#1d1d1c"];
  bars.forEach((b, i) => {
    c.fillStyle = b;
    c.fillRect(x - 52 + (i * 104) / bars.length, hues ? y - 34 : y + 13, 104 / bars.length + 0.5, hues ? 46 : 17);
  });
  c.fillStyle = line;
  // Wedges of closing lines, above and below; how fine it still shows is how good the set is.
  for (let i = -4; i <= 4; i++) {
    c.beginPath();
    c.moveTo(x + i * 1.5 - 0.5, y - 14);
    c.lineTo(x + i * 1.5 + 0.5, y - 14);
    c.lineTo(x + i * 3.6 + 1.1, y - 52);
    c.lineTo(x + i * 3.6 - 1.1, y - 52);
    if (!hues) c.fill();
  }
  for (let i = 0; i < 17; i++) c.fillRect(x - 52 + i * 6.2, y + 34, 1 + i * 0.16, 9);
  c.restore();
  ring(c, x, y, 52, 2.2, line);
  c.fillStyle = paper;
  hex(c, x, y, 16);
  c.fill();
  c.strokeStyle = line;
  c.lineWidth = 2;
  c.stroke();
  hex(c, x, y, 9);
  c.lineWidth = 1.4;
  c.stroke();
}

const SCENES: ((c: Ctx, t: number) => void)[] = [
  // Fifties: a spotlight on a curtain, the two of them dancing in it.
  (c, t) => {
    const { w, h } = PIC;
    for (let i = 0; i < 22; i++) {
      const k = 0.5 + 0.5 * Math.sin(i * 2.1 + Math.sin(t * 0.7 + i) * 0.12);
      const v = Math.round(52 + 40 * k);
      c.fillStyle = `rgb(${v},${v},${v})`;
      c.fillRect((i * w) / 22, 0, w / 22 + 1, h);
    }
    const x = w / 2 + Math.sin(t * 0.9) * 3;
    disc(c, x, h * 0.5, 63, "rgba(255,255,250,0.24)");
    disc(c, x, h * 0.5, 58, "#e8e8e2");
    c.fillStyle = "#777773";
    c.beginPath();
    c.ellipse(w / 2, h * 0.94, 78, 13, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#cfcfc9";
    c.beginPath();
    c.ellipse(x, h * 0.935, 52, 8, 0, 0, TAU);
    c.fill();
    cast(c, x + 1, h * 0.94, 98, "#0b0b0c", () => couple(c, t, false));
  },
  // Sixties: a little house under a cut-out moon; someone is in.
  (c, t) => {
    const { w, h } = PIC;
    c.fillStyle = "#6a6a70";
    c.fillRect(0, 0, w, h);
    disc(c, 44, 40, 30, "#85858b");
    disc(c, 44, 40, 24, "#efefe9");
    disc(c, 54, 34, 20, "#7b7b81");
    for (let i = 0; i < 19; i++) {
      const [x, y] = [(i * 61.8) % w, 6 + ((i * 37.7) % 66)];
      const s = 1.2 + 2.3 * Math.max(0, Math.sin(t * 2.2 + i * 1.9)) ** 3;
      c.fillStyle = "#f4f4ee";
      c.beginPath();
      for (let k = 0; k < 8; k++) c.lineTo(x + Math.cos((k * TAU) / 8) * (k % 2 ? s * 0.3 : s), y + Math.sin((k * TAU) / 8) * (k % 2 ? s * 0.3 : s));
      c.fill();
    }
    c.fillStyle = "#29292c";
    c.beginPath();
    c.ellipse(w / 2, h * 1.18, 140, 48, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#0a0a0b";
    c.fill(new Path2D("M64 116 L64 68 L56 71 L98 34 L112 46 L112 37 L121 37 L121 54 L148 76 L139 74 L139 116Z"));
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.22 + i / 3) % 1;
      disc(c, 117 + Math.sin(k * 5 + i) * 4 + k * 12, 33 - k * 30, 2.5 + k * 6, `rgba(150,150,155,${0.5 * (1 - k)})`);
    }
    c.fillStyle = "#f2f2ea";
    c.fillRect(78, 70, 46, 34);
    c.save();
    c.beginPath();
    c.rect(78, 70, 46, 34);
    c.clip();
    cast(c, 101, 126, 62, "#101012", () => couple(c, t * 0.7, false));
    c.restore();
    c.fillStyle = "#0a0a0b";
    c.fillRect(100, 70, 2, 34);
    c.fillRect(78, 86, 46, 1.8);
  },
  // Seventies: a sunburst that turns, warm bands, wide trousers.
  (c, t) => {
    const { w, h } = PIC;
    c.fillStyle = "#e8a53a";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#cf5a1f";
    for (let i = 0; i < 12; i++) {
      const a = t * 0.16 + (i * TAU) / 12;
      c.beginPath();
      c.moveTo(w / 2, h * 0.6);
      c.lineTo(w / 2 + Math.cos(a) * 150, h * 0.6 + Math.sin(a) * 150);
      c.lineTo(w / 2 + Math.cos(a + TAU / 24) * 150, h * 0.6 + Math.sin(a + TAU / 24) * 150);
      c.fill();
    }
    ["#6d2a16", "#b8371c", "#e87a24", "#f3c14b", "#f6e3b0"].forEach((color, i) => disc(c, w / 2, h * 0.62, 62 - i * 8, color));
    c.fillStyle = "#4a1c10";
    c.fillRect(0, h * 0.91, w, h * 0.1);
    cast(c, w / 2, h * 0.94, 99, "#210c08", () => couple(c, t * 1.15, true));
  },
  // Eighties: opening titles that never come to a name: the hill, the fence, the evening.
  (c, t) => {
    const { w, h } = PIC;
    ["#2b2f7d", "#5a3f96", "#9b4a97", "#d95b80", "#f58566", "#fbb765", "#fde08a"].forEach((color, i) => {
      c.fillStyle = color;
      c.fillRect(0, (i * h) / 8.4, w, h);
    });
    const y = h * 0.6 + Math.sin(t * 0.25) * 3;
    disc(c, w * 0.6, y, 37, "#fff2b8");
    c.fillStyle = "#fbb765";
    for (let i = 0; i < 4; i++) c.fillRect(w * 0.6 - 40, y + 5 + i * 8.5, 80, 1.6 + i * 1.1);
    c.fillStyle = "#31255a";
    c.beginPath();
    c.ellipse(w * 0.2, h * 1.12, 100, 52, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#150f2c";
    c.beginPath();
    c.ellipse(w * 0.62, h * 1.24, 130, 52, 0, 0, TAU);
    c.fill();
    for (let i = 0; i < 9; i++) {
      const x = 4 + i * 9 - ((t * 1.5) % 9);
      c.fill(new Path2D(`M${x} 132 L${x} 106 L${x + 2.6} 102 L${x + 5.2} 106 L${x + 5.2} 132Z`));
    }
    c.fillRect(0, 112, 84, 2.6);
    cast(c, w * 0.62, h * 0.87, 72, "#0d0920", () => pair(c, t));
  },
];
const CARDS: ((c: Ctx) => void)[] = [
  (c) => card(c, "#c9c9c4", "#121212", null),
  (c) => card(c, "#5e5e60", "#f0f0ea", null),
  (c) => card(c, "#b9ab8c", "#2a1a12", ["#e9e2cf", "#d9b23a", "#4fa39a", "#5d8f3e", "#c4543c", "#8b3a62", "#2f4a80"]),
  (c) => card(c, "#6f7480", "#f4f6ff", ["#f1f1f1", "#e8e337", "#35d6dc", "#36c94a", "#d23fd0", "#e23a34", "#3148d8"]),
];

const SCENE_S = 9;
const CARD_S = 5;
/** Which picture `t` seconds after it came on, and how long since the last change of picture. */
export function programme(t: number): { card: boolean; since: number } {
  const k = t % (SCENE_S + CARD_S);
  return k < SCENE_S ? { card: false, since: k } : { card: true, since: k - SCENE_S };
}
export function drawPicture(c: Ctx, era: number, t: number): void {
  if (programme(t).card) CARDS[era](c);
  else SCENES[era](c, t);
}
/** Our tubes flicker with the picture; roughly how bright each one is. */
export const lumaOf = (era: number, isCard: boolean): number => (isCard ? [0.78, 0.55, 0.72, 0.62] : [0.72, 0.42, 0.82, 0.7])[era];
