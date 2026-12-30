/** The one frame that does not belong: a penguin in an ice cave, as dark, as blue and as soft as film shot in the cold. */
import { createRng } from "../kit";

type Ctx = CanvasRenderingContext2D;
const W = 640;
const H = 360;

const surface = (w: number, h: number): Ctx | null => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext("2d", { willReadFrequently: true });
};

const fade = (g: CanvasGradient, stops: readonly (readonly [number, string])[]) => {
  stops.forEach(([at, colour]) => g.addColorStop(at, colour));
  return g;
};

/** Draws at a fraction of the size and enlarges it: out of focus, at none of the price of a blur. */
function soft(c: Ctx, scale: number, draw: (c: Ctx) => void): void {
  const s = surface(Math.round(W * scale), Math.round(H * scale));
  if (!s) return;
  s.scale(scale, scale);
  draw(s);
  c.imageSmoothingQuality = "high";
  c.drawImage(s.canvas, 0, 0, W, H);
}

function shape(c: Ctx, fill: string | CanvasGradient, path: () => void): void {
  c.fillStyle = fill;
  c.beginPath();
  path();
  c.fill();
}
const oval = (c: Ctx, x: number, y: number, rx: number, ry: number, turn: number, fill: string | CanvasGradient) => shape(c, fill, () => c.ellipse(x, y, rx, ry, turn, 0, 6.284));

/** The bird, three quarters turned to the light: one body line, belly lost in shadow on our left. */
function bird(c: Ctx): void {
  shape(c, fade(c.createLinearGradient(236, 0, 366, 0), [[0, "#04090c"], [0.62, "#0b171d"], [0.9, "#2c4c57"], [1, "#5d8b96"]]), () => {
    c.moveTo(300, 82);
    c.bezierCurveTo(334, 82, 340, 112, 334, 132);
    c.bezierCurveTo(358, 160, 366, 220, 350, 268);
    c.bezierCurveTo(342, 294, 322, 304, 296, 304);
    c.bezierCurveTo(262, 304, 242, 288, 240, 246);
    c.bezierCurveTo(238, 196, 254, 158, 272, 134);
    c.bezierCurveTo(262, 108, 272, 82, 300, 82);
  });
  shape(c, fade(c.createLinearGradient(268, 0, 352, 0), [[0, "rgba(40,66,74,0)"], [0.4, "#54767e"], [0.85, "#b4cbcc"], [1, "#d8e6e3"]]), () => {
    c.moveTo(318, 142);
    c.bezierCurveTo(346, 172, 352, 226, 338, 266);
    c.bezierCurveTo(330, 288, 308, 294, 292, 284);
    c.bezierCurveTo(272, 262, 272, 188, 290, 150);
    c.bezierCurveTo(298, 140, 310, 136, 318, 142);
  });
  oval(c, 262, 212, 11, 54, 0.16, "#060d11");
  oval(c, 354, 208, 8, 50, -0.2, fade(c.createLinearGradient(344, 0, 366, 0), [[0, "#0a151a"], [1, "#4c7681"]]));
  oval(c, 322, 122, 7, 14, -0.5, "#b98a3c");
  shape(c, "#8a6330", () => {
    c.moveTo(326, 102);
    c.quadraticCurveTo(346, 104, 358, 114);
    c.quadraticCurveTo(342, 114, 328, 113);
  });
  oval(c, 320, 101, 2.6, 2.6, 0, "#cfe2e2");
  oval(c, 282, 304, 17, 5, 0, "#5a4122");
  oval(c, 320, 304, 18, 5, 0, "#87602c");
}

export function paintOtherFrame(w: number, h: number): Uint8ClampedArray | null {
  const c = surface(w, h);
  if (!c) return null;
  const rng = createRng(1999);
  c.scale(w / W, h / H);
  c.fillStyle = "#050d12";
  c.fillRect(0, 0, W, H);

  // Light from the mouth of the cave, then icicles and ribs of ice around it, darker and sharper toward us.
  c.fillStyle = fade(c.createRadialGradient(392, 128, 6, 372, 150, 300), [[0, "#7fb4bd"], [0.22, "#477c8b"], [0.6, "#173743"], [1, "rgba(5,13,18,0)"]]);
  c.fillRect(0, 0, W, H);
  for (const [n, reach, dark, scale] of [[70, 150, 0.35, 0.12], [60, 215, 0.62, 0.2], [46, 290, 0.9, 0.34]] as const) {
    soft(c, scale, (s) => {
      for (let i = 0; i < n; i++) {
        const a = rng() * 6.283;
        const [x, y] = [378 + Math.cos(a) * reach * (1.05 + rng() * 0.5), 150 + Math.sin(a) * reach * (0.62 + rng() * 0.4)];
        const [long, wide] = [40 + rng() * 110, 7 + rng() * 22];
        const lit = (1 - dark) * (0.5 + rng() * 0.8);
        shape(s, `rgba(${Math.round(12 + 120 * lit)},${Math.round(30 + 160 * lit)},${Math.round(38 + 168 * lit)},${(0.3 + rng() * 0.4).toFixed(2)})`, () => {
          s.moveTo(x - wide, y - long * 0.5);
          s.quadraticCurveTo(x - wide * 0.2, y, x + (rng() - 0.5) * 10, y + long * 0.5);
          s.quadraticCurveTo(x + wide * 0.5, y, x + wide, y - long * 0.5);
        });
      }
    });
  }
  soft(c, 0.25, (s) =>
    shape(s, fade(s.createLinearGradient(0, 256, 0, 360), [[0, "#3f6f7c"], [0.3, "#1c3f4b"], [1, "#050f14"]]), () => {
      s.moveTo(-10, 300);
      s.bezierCurveTo(140, 262, 420, 252, 650, 292);
      s.lineTo(650, 370);
      s.lineTo(-10, 370);
    })
  );
  soft(c, 0.1, (s) => oval(s, 286, 306, 82, 10, 0, "rgba(1,6,9,0.85)"));
  soft(c, 0.5, bird);

  c.fillStyle = fade(c.createRadialGradient(330, 170, 120, 330, 180, 390), [[0, "rgba(2,7,10,0)"], [1, "rgba(2,7,10,0.88)"]]);
  c.fillRect(0, 0, W, H);
  const frame = c.getImageData(0, 0, w, h).data;
  for (let i = 0; i < frame.length; i += 4) {
    const n = (rng() - 0.5) * 15;
    for (let k = 0; k < 3; k++) frame[i + k] += n;
  }
  return frame;
}
