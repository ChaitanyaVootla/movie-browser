/** A sheet of yesterday's paper, painted once and blown along the street by the browser itself. */
import { createRng } from "../kit";

export function paintNewspaper(canvas: HTMLCanvasElement): void {
  const [w, h] = [160, 208];
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext("2d");
  if (!c) return;
  const rng = createRng(1812);
  // A limp sheet: no straight side, one corner folded in.
  c.beginPath();
  c.moveTo(10, 16);
  c.bezierCurveTo(50, 2, 96, 22, 148, 8);
  c.bezierCurveTo(156, 60, 140, 120, 152, 176);
  c.lineTo(122, 200);
  c.bezierCurveTo(80, 188, 52, 206, 12, 196);
  c.bezierCurveTo(2, 140, 20, 76, 10, 16);
  c.closePath();
  c.fillStyle = "rgb(146,138,114)";
  c.fill();
  c.save();
  c.clip();
  // Headline, a picture, columns: strokes, not words.
  c.fillStyle = "rgba(30,27,22,0.82)";
  for (let x = 22; x < 138; ) {
    const l = 7 + rng() * 15;
    c.fillRect(x, 26 + Math.sin(x * 0.05) * 3, l, 11);
    x += l + 4;
  }
  c.fillStyle = "rgba(48,44,36,0.62)";
  c.fillRect(24, 50, 58, 46);
  c.fillStyle = "rgba(112,104,84,0.8)";
  c.beginPath();
  c.arc(52, 70, 11, 0, 7);
  c.fill();
  c.fillRect(38, 82, 28, 14);
  c.fillStyle = "rgba(44,40,32,0.5)";
  for (let col = 0; col < 3; col++)
    for (let y = col === 2 ? 50 : 104; y < 194; y += 5) c.fillRect(24 + col * 39, y + Math.sin(col + y * 0.06) * 1.4, 22 + rng() * 12, 1.7);
  // Folds and wet.
  const fold = c.createLinearGradient(0, 0, w, 60);
  for (const [at, a] of [[0, 0.38], [0.24, 0], [0.45, 0.3], [0.52, 0.02], [0.78, 0.34], [1, 0.05]] as const) fold.addColorStop(at, `rgba(14,12,8,${a})`);
  c.fillStyle = fold;
  c.fillRect(0, 0, w, h);
  c.restore();
  c.beginPath();
  c.moveTo(122, 200);
  c.lineTo(152, 176);
  c.lineTo(124, 172);
  c.closePath();
  c.fillStyle = "rgb(108,101,82)";
  c.fill();
}

/** Skids, catches the wind, tumbles over and skids on: left to right along the ground. */
export function blowPast(sheet: HTMLElement, street: { from: number; to: number; y: number; size: number }, rng: () => number): Animation {
  const wide = street.to - street.from;
  const lift = street.size * (0.9 + rng() * 0.9);
  const step = (k: number, up: number, turn: readonly [number, number, number], opacity = 1) => ({
    offset: k,
    opacity,
    transform: `translate3d(${(street.from + wide * k ** 1.15).toFixed(1)}px,${(street.y - street.size * 0.8 - up * lift).toFixed(1)}px,0) perspective(420px) rotateX(${turn[0]}deg) rotateY(${turn[1]}deg) rotateZ(${turn[2]}deg)`,
  });
  return sheet.animate(
    [
      step(0, 0, [72, 0, -18], 0),
      step(0.1, 0.05, [66, 10, 4], 0.9),
      step(0.26, 0.7, [20, 60, 40], 0.95),
      step(0.42, 1.25, [-30, 150, 95], 0.95),
      step(0.58, 0.35, [48, 215, 150], 0.95),
      step(0.7, 0.05, [70, 260, 185], 0.95),
      step(0.86, 0.8, [10, 330, 260], 0.95),
      step(1, 0.4, [40, 380, 300], 0.9),
    ],
    { duration: 5200 + rng() * 1800, easing: "linear" },
  );
}
