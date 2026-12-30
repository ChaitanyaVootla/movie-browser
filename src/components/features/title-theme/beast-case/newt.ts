/** Newt as he stands in the pinned still, traced in shares of the picture: what unfolds in the street behind him stays behind him. */
import { readPixels } from "../kit";

const OUTLINE: readonly (readonly [number, number])[] = [
  [0.5641, 0.1472], [0.5594, 0.1556], [0.5594, 0.1625], [0.5531, 0.1694], [0.5484, 0.1847], [0.5375, 0.2028], [0.5336, 0.2375], [0.5328, 0.2792], [0.5375, 0.2944], [0.5375, 0.3167], [0.5391, 0.3222], [0.5437, 0.325],
  [0.5437, 0.3458], [0.5453, 0.3472], [0.5484, 0.3722], [0.5578, 0.3917], [0.5687, 0.4], [0.5719, 0.4194], [0.575, 0.4264], [0.575, 0.4417], [0.5539, 0.4778], [0.5312, 0.5028], [0.5148, 0.5306], [0.4938, 0.5472],
  [0.4805, 0.55], [0.4727, 0.5625], [0.4664, 0.5819], [0.4641, 0.5958], [0.4664, 0.6458], [0.4633, 0.6569], [0.4602, 0.7583], [0.4562, 0.775], [0.4562, 0.7931], [0.45, 0.8236], [0.4492, 0.8417], [0.4445, 0.8625],
  [0.4445, 0.8819], [0.4367, 0.9014], [0.4352, 0.9292], [0.4281, 0.9542], [0.4258, 1], [0.882, 1], [0.8836, 0.9542], [0.8789, 0.9028], [0.8742, 0.8806], [0.8695, 0.8694], [0.8664, 0.8472], [0.8578, 0.8236],
  [0.8562, 0.8111], [0.8539, 0.8083], [0.85, 0.7861], [0.8438, 0.7722], [0.8375, 0.7319], [0.8187, 0.6889], [0.8203, 0.6681], [0.818, 0.6597], [0.818, 0.6431], [0.8164, 0.6361], [0.8039, 0.6181], [0.8031, 0.5708],
  [0.8, 0.5681], [0.7992, 0.5611], [0.7937, 0.5514], [0.7828, 0.55], [0.7719, 0.5361], [0.7594, 0.5319], [0.7547, 0.525], [0.7469, 0.5222], [0.7375, 0.5], [0.7312, 0.4944], [0.7258, 0.4833], [0.7039, 0.4681],
  [0.675, 0.4153], [0.6758, 0.3722], [0.6773, 0.3708], [0.675, 0.3444], [0.6766, 0.3319], [0.6789, 0.3278], [0.6828, 0.25], [0.6797, 0.2361], [0.675, 0.2292], [0.6742, 0.2125], [0.6703, 0.1958], [0.6656, 0.185],
  [0.6555, 0.169], [0.6523, 0.16], [0.644, 0.15], [0.632, 0.14], [0.6258, 0.1361], [0.5977, 0.1333], [0.5938, 0.1375], [0.5844, 0.1361],
];
/** Between his arm and his coat the street shows. */
const GAP: readonly (readonly [number, number])[] = [[0.757, 0.822], [0.768, 0.85], [0.775, 0.9], [0.782, 0.965], [0.784, 1], [0.754, 1], [0.752, 0.93], [0.754, 0.87]];
export const FACE = { u: 0.615, v: 0.27, r: 0.075 } as const;
export const STILL = { name: "2W42UdunNOojsPdvSqnrWRWjZkJ", width: 1920, height: 1080 } as const;
/** The part of the picture that holds him: left, top, right, bottom. */
export const NEWT_BOX = [0.415, 0.115, 0.895, 1] as const;

/** The still with him in its alpha. His hair is soft: what is as bright as the sky behind it is sky. */
export function cutNewt(still: HTMLImageElement, w: number, h: number): ImageData | null {
  const px = readPixels(still, w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!px || !ctx) return null;
  const trace = (shape: typeof OUTLINE) => {
    ctx.beginPath();
    for (const [u, v] of shape) ctx.lineTo(u * w, v * h);
    ctx.closePath();
  };
  // Two strengths in one drawing: 1 = surely him, a grey rim where the hair decides.
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgb(110,0,0)";
  ctx.fillStyle = "rgb(255,0,0)";
  ctx.filter = `blur(${w / 1100}px)`;
  trace(OUTLINE);
  ctx.lineWidth = w / 130;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h * 0.36);
  ctx.clip();
  trace(OUTLINE);
  ctx.stroke();
  ctx.restore();
  trace(OUTLINE);
  ctx.fill();
  ctx.globalCompositeOperation = "destination-out";
  trace(GAP);
  ctx.fill();
  const mask = ctx.getImageData(0, 0, w, h).data;
  const out = new ImageData(new Uint8ClampedArray(px), w, h);
  for (let i = 0; i < px.length; i += 4) {
    const inside = (mask[i] * mask[i + 3]) / 65025;
    const light = (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / 255;
    const dark = Math.min(1, Math.max(0, (0.62 - light) / 0.2));
    // Near the outline's rim only dark hair counts; well inside everything is his.
    out.data[i + 3] = 255 * Math.min(1, inside > 0.85 ? inside : inside * dark * 1.5);
  }
  return out;
}
