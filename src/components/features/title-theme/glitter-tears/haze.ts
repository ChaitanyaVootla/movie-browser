/** Blue and magenta club haze round the word, the two lights on her face: two clouds painted once, drifting by CSS alone. */
import { cloudTexture } from "@/lib/title-fx/particles/sprites";
import type { Rect } from "../kit";

const W = 288, H = 128;
const LOOKS = [
  { color: [70, 96, 222], seed: 31, scale: 2.4 },
  { color: [178, 80, 184], seed: 58, scale: 1.9 },
] as const;

export function paintHaze(clouds: readonly HTMLCanvasElement[]): void {
  clouds.forEach((c, i) => {
    const { color, seed, scale } = LOOKS[i % LOOKS.length];
    c.width = W;
    c.height = H;
    const g = c.getContext("2d");
    if (!g) return;
    g.drawImage(cloudTexture({ w: W, h: H, color: [...color], shade: [30, 34, 128], seed, scale, stretch: 1.8, threshold: 0.24, softness: 0.6, warp: 0.6, light: 0.35, octaves: 4 }), 0, 0);
    // No edges: it thins out to nothing all round.
    g.globalCompositeOperation = "destination-in";
    g.setTransform(W / 2, 0, 0, H / 2, W / 2, H / 2);
    const soft = g.createRadialGradient(0, 0, 0.1, 0, 0, 1);
    for (const [at, a] of [[0, 1], [0.45, 0.8], [0.75, 0.3], [1, 0]]) soft.addColorStop(at, `rgba(0,0,0,${a})`);
    g.fillStyle = soft;
    g.fillRect(-1, -1, 2, 2);
  });
}
/** Round the letters and over them, ending above the tagline; on a phone lower, since her face is right above. */
export function placeHaze(clouds: readonly HTMLCanvasElement[], ink: Rect, phone: boolean): void {
  clouds.forEach((c, i) => {
    const up = ink.height * (phone ? 0.3 : 1.05), wide = ink.width * (phone ? 0.95 : 0.98);
    c.style.left = `${ink.left + (i ? ink.width * (phone ? 0.2 : 0.42) : -ink.width * 0.14)}px`;
    c.style.top = `${ink.top - up * (i ? 1 : 0.8)}px`;
    c.style.width = `${wide}px`;
    c.style.height = `${up + ink.height * (i ? 0.75 : 0.7)}px`;
  });
}
