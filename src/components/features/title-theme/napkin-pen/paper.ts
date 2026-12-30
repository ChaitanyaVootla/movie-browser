/** The napkin and the table top it lies on, painted once. The napkin is lit from a height field: folds, crepe, a pressed border. */
import { clamp, smoothstep } from "../kit";
import { LIGHT, NAPKIN, onDesk, onScreen, SIN, type V3 } from "./table";

type Noise = (x: number, y: number) => number;
function noise(rng: () => number): Noise {
  const grid = Float32Array.from({ length: 4096 }, () => rng());
  const at = (x: number, y: number) => grid[((y & 63) << 6) | (x & 63)];
  return (x, y) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [f, g] = [x - i, y - j];
    const [u, v] = [f * f * (3 - 2 * f), g * g * (3 - 2 * g)];
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
    const low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
    return top + (low - top) * v;
  };
}

/** Height of the paper over the table at napkin shares, in sides. */
function height(a: number, b: number, n: Noise): number {
  // Folded twice in the holder: one crease rises, the other sinks, and neither lies flat again.
  const [x, y] = [a - 0.497 - 0.004 * n(b * 5, 3), b - 0.507 - 0.004 * n(a * 5, 9)];
  let h = 0.026 * Math.exp(-Math.abs(x) * 7) - 0.018 * Math.exp(-Math.abs(y) * 8);
  h += 0.0012 * Math.exp(-((x / 0.005) ** 2)) - 0.001 * Math.exp(-((y / 0.005) ** 2));
  h += 0.05 * n(a * 2.3 + 4, b * 2.3) + 0.011 * n(a * 5 + 9, b * 5 + 2) + 0.006 * n(a * 9 + b * 6, b * 11 - a * 5 + 20);
  // Crepe runs one way.
  h += 0.0007 * n(a * 62, b * 21) + 0.00045 * n(a * 130, b * 96);
  const edge = Math.min(a, b, 1 - a, 1 - b);
  if (edge < 0.075) {
    // Two rows of pressed dots.
    const along = a < 0.075 || a > 0.925 ? b : a;
    for (const row of [0.03, 0.055]) {
      const d = Math.hypot(edge - row, ((along * 46 + (row > 0.04 ? 0.5 : 0)) % 1) / 46 - 0.5 / 46);
      h -= 0.0013 * Math.exp(-((d / 0.006) ** 2));
    }
  }
  return h;
}

export function paintNapkin(ctx: CanvasRenderingContext2D, size: number, rng: () => number): void {
  const n = noise(rng);
  const image = ctx.createImageData(size, size);
  const field = new Float32Array((size + 1) * (size + 1));
  for (let j = 0; j <= size; j++) for (let i = 0; i <= size; i++) field[j * (size + 1) + i] = height(i / size, j / size, n);
  const [c, s] = [Math.cos(NAPKIN.turn), Math.sin(NAPKIN.turn)];
  const l = { a: c * LIGHT[0] + s * LIGHT[2], b: -s * LIGHT[0] + c * LIGHT[2] };
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const [a, b, k] = [i / size, j / size, j * (size + 1) + i];
      const ga = (field[k + 1] - field[k]) * size;
      const gb = (field[k + size + 1] - field[k]) * size;
      const lit = Math.max(0, (LIGHT[1] - ga * l.a - gb * l.b) / Math.sqrt(1 + ga * ga + gb * gb));
      // Thin paper: the dark table shows a little where it lies on it.
      const lying = 1 - smoothstep(0.02, 0.07, field[k]);
      const v = Math.min(1, (0.3 + 0.86 * lit ** 1.25) * (1 - 0.05 * lying) * (0.98 + 0.03 * n(a * 200, b * 200)) * (1 - 0.14 * smoothstep(0.35, 1.5, a + b)));
      // A glass has stood on it.
      const ring = Math.abs(Math.hypot(a - 0.83, (b - 0.74) * 1.02) - 0.155 - 0.006 * n(a * 7, b * 7));
      const stain = 0.3 * Math.exp(-((ring / 0.006) ** 2)) * smoothstep(0.25, 0.7, n(a * 5 + 1, b * 5)) + 0.07 * smoothstep(0.012, 0, ring);
      const rough = 0.003 + 0.0035 * n(a * 17, b * 17) + 0.05 * Math.max(0, 0.028 - Math.min(a, 1 - a) - Math.min(b, 1 - b));
      const alpha = smoothstep(rough - 0.004, rough + 0.003, Math.min(a, b, 1 - a, 1 - b));
      const o = (j * size + i) * 4;
      image.data[o] = 238 * v * (1 - stain * 0.25);
      image.data[o + 1] = 232 * v * (1 - stain * 0.52);
      image.data[o + 2] = 220 * v * (1 - stain * 0.85);
      image.data[o + 3] = 255 * alpha;
    }
  }
  ctx.putImageData(image, 0, 0);
}

export interface TableBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
  /** Inside these it is all there; from here to the box's sides it fades away. */
  solid: { left: number; right: number; bottom: number };
}
/** The table: dark polished wood out of the party's light, its far edge soft like the crowd behind it. Origin = the desk's middle. */
export function paintTable(ctx: CanvasRenderingContext2D, u: number, box: TableBox, rng: () => number): void {
  const [w, h] = [(box.right - box.left) * u, (box.bottom - box.top) * u];
  const [x0, y0] = [-box.left * u, -box.top * u];
  const edge = u * 0.13;
  const wood = ctx.createLinearGradient(0, edge, 0, h);
  wood.addColorStop(0, "rgb(58,37,24)");
  wood.addColorStop(0.35, "rgb(38,24,16)");
  wood.addColorStop(1, "rgb(16,10,7)");
  ctx.fillStyle = wood;
  ctx.fillRect(0, edge, w, h);
  // Grain runs across, closer together further away.
  for (let i = 0; i < 260; i++) {
    const k = rng();
    const y = edge + (h - edge) * k ** 1.5;
    const x = rng() * w * 1.1 - w * 0.1;
    ctx.strokeStyle = `rgba(${rng() < 0.6 ? "8,4,3" : "150,96,56"},${(0.05 + 0.15 * rng()).toFixed(3)})`;
    ctx.lineWidth = 0.4 + 1.1 * k;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + w * 0.12, y + (rng() - 0.5) * 4, x + w * 0.25, y + (rng() - 0.5) * 4, x + w * (0.3 + 0.3 * rng()), y + (rng() - 0.5) * 3);
    ctx.stroke();
  }
  const glow = (x: number, y: number, rx: number, ry: number, color: string, a: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(${color},${a})`);
    g.addColorStop(0.5, `rgba(${color},${a * 0.42})`);
    g.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  };
  // The room in the varnish: ceiling tubes and shirts, long and blurred.
  ctx.globalCompositeOperation = "lighter";
  glow(x0 + u * 0.95, edge + u * 0.32, u * 0.5, u * 0.5, "150,150,156", 0.2);
  glow(x0 + u * 1.5, edge + u * 0.4, u * 0.34, u * 0.62, "128,138,168", 0.2);
  glow(x0 - u * 0.5, edge + u * 0.12, u * 0.7, u * 0.2, "190,150,96", 0.16);
  ctx.globalCompositeOperation = "source-over";
  // The far edge: a rounded lip that catches light, over the dark behind.
  const lip = ctx.createLinearGradient(0, 0, 0, edge * 1.5);
  lip.addColorStop(0, "rgba(120,86,54,0)");
  lip.addColorStop(0.5, "rgba(74,50,32,0.6)");
  lip.addColorStop(0.68, "rgba(142,106,68,0.42)");
  lip.addColorStop(1, "rgba(58,37,24,0)");
  ctx.fillStyle = lip;
  ctx.fillRect(0, 0, w, edge * 1.5);

  // Confetti that has already come down.
  for (const [x, z, turn, gold] of [[0.98, 0.62, 0.4, 1], [1.22, -0.16, 1.3, 1], [0.72, 0.98, 2.2, 0], [1.42, 0.5, 0.9, 1], [-0.72, 1.06, 0.2, 1], [0.98, -0.72, 0.1, 0]]) {
    const at = onScreen([x, 0, z], u);
    const [cx, cy, r] = [x0 + at.x, y0 + at.y, u * 0.05];
    const piece = (dx: number, dy: number, color: string) => {
      ctx.save();
      ctx.translate(cx + dx, cy + dy);
      ctx.scale(1, SIN);
      ctx.rotate(turn);
      ctx.fillStyle = color;
      ctx.fillRect(-r, -r * 0.55, r * 2, r * 1.1);
      ctx.restore();
    };
    piece(1, 1.4, "rgba(3,2,1,0.65)");
    piece(0, 0, gold ? "rgb(176,132,48)" : "rgb(186,176,152)");
  }

  // Out of the light on all sides: only a pool of table is there.
  ctx.globalCompositeOperation = "destination-in";
  const fade = (g: CanvasGradient, from: number, to: number) => {
    // Eased at both ends, or the eye finds the line where it starts.
    for (let i = 0; i <= 8; i++) g.addColorStop(clamp(from + ((to - from) * i) / 8, 0, 1), `rgba(0,0,0,${smoothstep(0, 1, 1 - i / 8).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  };
  const across = (x: number) => (x - box.left) / (box.right - box.left);
  const down = (y: number) => (y - box.top) / (box.bottom - box.top);
  fade(ctx.createLinearGradient(0, 0, w, 0), across(box.solid.left), 0);
  if (box.solid.right < box.right) fade(ctx.createLinearGradient(0, 0, w, 0), across(box.solid.right), 1);
  fade(ctx.createLinearGradient(0, 0, 0, h), down(box.solid.bottom), 1);
  fade(ctx.createLinearGradient(0, 0, 0, h), edge / h, 0);
  ctx.globalCompositeOperation = "source-over";
}

/** The napkin's shadow, in the table's box: a dark line where it lies, wide and soft where its corners lift. */
export function paintSheetShadow(ctx: CanvasRenderingContext2D, u: number, box: TableBox): void {
  const [x0, y0] = [-box.left * u, -box.top * u];
  const corner = (a: number, b: number, up: number): V3 => {
    const d = onDesk(a, b);
    return [d.x - LIGHT[0] * up, 0, d.z - LIGHT[2] * up];
  };
  for (const [up, a] of [[0.008, 0.42], [0.022, 0.3], [0.042, 0.22], [0.068, 0.15], [0.1, 0.1], [0.14, 0.07]]) {
    ctx.fillStyle = `rgba(4,2,1,${a})`;
    ctx.beginPath();
    [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([p, q], i) => {
      const at = onScreen(corner(p, q, up), u);
      if (i) ctx.lineTo(x0 + at.x, y0 + at.y);
      else ctx.moveTo(x0 + at.x, y0 + at.y);
    });
    ctx.fill();
  }
}

/** The pen's shadow, `len` px long from its left end. Lying: even. Standing: sharp at the tip, wide and thin at the top. */
export function paintShadow(ctx: CanvasRenderingContext2D, len: number, half: number, standing: boolean): void {
  const steps = 60;
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    const end = Math.min(1, Math.min(k, 1 - k) * 14);
    const r = standing ? half * (0.12 + 0.88 * k) : half * (0.5 + 0.5 * end);
    const a = standing ? 0.16 * (1 - 0.8 * k) : 0.2 * end;
    const x = half + k * (len - half * 2);
    const g = ctx.createRadialGradient(x, half, 0, x, half, r);
    g.addColorStop(0, `rgba(10,6,8,${a.toFixed(3)})`);
    g.addColorStop(0.45, `rgba(10,6,8,${(a * 0.7).toFixed(3)})`);
    g.addColorStop(1, "rgba(10,6,8,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, half - r, r * 2, r * 2);
  }
}
