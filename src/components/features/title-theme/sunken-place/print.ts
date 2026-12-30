/**
 * The blue print on the china: our own willow landscape, engraved in one ink. Painted as density (black = bare china, white = full
 * ink); the shader turns it into cobalt under glaze. The cup's sheet is `CUP_SHEET` wide = once round; its top rows are the outside
 * (lip at the top), the last ones the band inside the lip. The saucer's sheet is seen from above.
 */
import { createRng, type Rng } from "../kit";

export const CUP_SHEET = { w: 2048, h: 1024, outside: 820, inside: 860 };
export const SAUCER_SHEET = 1024;

type Ctx = CanvasRenderingContext2D;
const ink = (k: number) => `rgb(${Math.round(255 * k)} ${Math.round(255 * k)} ${Math.round(255 * k)})`;

function leaf(c: Ctx, x: number, y: number, a: number, l: number, w: number, k: number): void {
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  c.fillStyle = ink(k);
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + dx * l * 0.45 - dy * w, y + dy * l * 0.45 + dx * w, x + dx * l, y + dy * l);
  c.quadraticCurveTo(x + dx * l * 0.45 + dy * w, y + dy * l * 0.45 - dx * w, x, y);
  c.fill();
}
const line = (c: Ctx, points: readonly (readonly [number, number])[], w: number, k: number) => {
  c.strokeStyle = ink(k);
  c.lineWidth = w;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
};

/** A flower head seen from above: petals left white in the dark ground, veined. */
function bloom(c: Ctx, x: number, y: number, r: number, petals: number, turn: number): void {
  for (let i = 0; i < petals; i++) {
    const a = turn + (i / petals) * Math.PI * 2;
    leaf(c, x + Math.cos(a) * r * 0.18, y + Math.sin(a) * r * 0.18, a, r * 0.86, r * 0.42, 0.1);
    line(c, [[x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3], [x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8]], r * 0.07, 0.62);
  }
  c.fillStyle = ink(0.95);
  c.beginPath();
  c.arc(x, y, r * 0.2, 0, 7);
  c.fill();
  c.fillStyle = ink(0.2);
  c.beginPath();
  c.arc(x, y, r * 0.09, 0, 7);
  c.fill();
}

/** Crossed fine lines with a dot in each mesh. */
function lattice(c: Ctx, x: number, y: number, w: number, h: number, step: number, k: number): void {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  for (let t = -h; t < w; t += step) {
    line(c, [[x + t, y], [x + t + h, y + h]], step * 0.17, k);
    line(c, [[x + t + h, y], [x + t, y + h]], step * 0.17, k);
  }
  c.fillStyle = ink(k);
  for (let j = 0; j * step * 0.5 < h; j++) for (let i = 0; i * step < w + step; i++) c.fillRect(x + i * step + (j % 2 ? step / 2 : 0) - step * 0.09, y + j * step * 0.5 - step * 0.09, step * 0.18, step * 0.18);
  c.restore();
}

/** One repeat of the border: beads, lattice, a dark ground with white flowers and a key panel, and a scalloped edge hanging into the white. */
function repeat(c: Ctx, rng: Rng, x: number, each: number, h: number): void {
  const u = h / 100;
  const beads = Math.round(each / (7.4 * u));
  for (let i = 0; i < beads; i++) {
    c.strokeStyle = ink(0.86);
    c.lineWidth = 1.3 * u;
    c.beginPath();
    c.arc(x + ((i + 0.5) * each) / beads, 13 * u, 2.3 * u, 0, 7);
    c.stroke();
  }
  // A key panel: nested squares on fine hatching.
  const [px, pw] = [x + each * 0.06, each * 0.36];
  c.fillStyle = ink(0.16);
  c.fillRect(px, 37 * u, pw, 33 * u);
  lattice(c, px, 37 * u, pw, 33 * u, 5 * u, 0.66);
  for (const s of [0.42, 0.29, 0.15]) {
    c.strokeStyle = ink(0.95);
    c.lineWidth = 2.5 * u;
    c.strokeRect(px + pw * (0.5 - s), 53.5 * u - s * 32 * u, pw * s * 2, s * 64 * u);
  }
  bloom(c, x + each * 0.62, 53 * u, 17 * u, 7, 0.4);
  bloom(c, x + each * 0.87, 48 * u, 11 * u, 6, 1.1);
  for (let k = 0; k < 7; k++) leaf(c, x + each * (0.46 + 0.5 * rng()), (40 + 30 * rng()) * u, rng() * 6.3, 8 * u, 2.3 * u, 0.24);
  // The hanging edge: big and small scallops with a sprig under each.
  const n = 5;
  for (let k = 0; k < n; k++) {
    const [cx, r] = [x + (each * (k + 0.5)) / n, (k % 2 ? 0.42 : 0.56) * (each / n)];
    c.fillStyle = ink(0.92);
    c.beginPath();
    c.ellipse(cx, 77 * u, r, (k % 2 ? 7 : 13) * u, 0, 0, 7);
    c.fill();
    c.fillStyle = ink(0.12);
    c.beginPath();
    c.ellipse(cx, 78 * u, r * 0.45, (k % 2 ? 2.6 : 6) * u, 0, 0, 7);
    c.fill();
    for (const a of [-0.6, 0, 0.6]) leaf(c, cx + a * r * 0.7, (k % 2 ? 83 : 89) * u, Math.PI / 2 - a * 0.9, 8 * u, 2.6 * u, 0.88);
  }
}
/** The border along `w`, drawn once and printed `repeats` times, as the old transfers were. */
function border(c: Ctx, w: number, h: number, repeats: number): void {
  const each = w / repeats;
  const u = h / 100;
  const tile = sheet(each, h, FINE);
  if (!tile) return;
  tile.fillStyle = ink(0.95);
  tile.fillRect(0, 0, each, 5 * u);
  line(tile, [[-9, 8 * u], [each + 9, 8 * u]], 1.1 * u, 0.8);
  line(tile, [[-9, 18.2 * u], [each + 9, 18.2 * u]], 1.5 * u, 0.9);
  // The meshes have to meet at the seam.
  lattice(tile, 0, 19 * u, each, 13 * u, each / Math.round(each / (6.5 * u)), 0.82);
  tile.fillStyle = ink(0.92);
  tile.fillRect(0, 32 * u, each, 46 * u);
  for (const side of [-1, 0, 1]) repeat(tile, createRng(11), side * each, each, h);
  // A little over each other, so that no seam shows.
  for (let i = 0; i < repeats; i++) c.drawImage(tile.canvas, i * each - 1, 0, each + 2, h);
}

/** A tree of broad overlapping leaves, each with a thin bare edge and a vein: the shape one sees first on the cup. */
function tree(c: Ctx, rng: Rng, x: number, y: number, h: number, w: number): void {
  line(c, [[x + w * 0.02, y], [x - w * 0.03, y - h * 0.3], [x + w * 0.02, y - h * 0.7]], h * 0.035, 0.95);
  const rows = 9;
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1);
    // Wide in the lower middle, one leaf at the top.
    const half = w * 0.5 * Math.sin(Math.PI * (0.2 + 0.72 * t)) ** 0.8;
    const n = t > 0.94 ? 1 : 5 - Math.floor(t * 2.6);
    for (let k = 0; k < n; k++) {
      const side = n === 1 ? 0 : (k / (n - 1)) * 2 - 1;
      const long = h * (0.25 - 0.07 * t) * (0.85 + 0.3 * rng());
      const [px, py] = [x + side * half * 0.62 + (rng() - 0.5) * w * 0.05, y - h * (0.13 + 0.66 * t) + Math.abs(side) * h * 0.05];
      const a = -Math.PI / 2 + side * (1.05 - 0.45 * t) + (rng() - 0.5) * 0.22;
      leaf(c, px - Math.cos(a) * 3, py - Math.sin(a) * 3, a, long * 1.09, long * 0.42, 0.06);
      leaf(c, px, py, a, long, long * 0.35, 0.8 + 0.18 * rng());
      line(c, [[px + Math.cos(a) * long * 0.12, py + Math.sin(a) * long * 0.12], [px + Math.cos(a) * long * 0.74, py + Math.sin(a) * long * 0.74]], h * 0.007, 0.3);
    }
  }
}

/** The willow: a bent trunk and long hanging whips of small paired leaves. */
function willow(c: Ctx, rng: Rng, x: number, y: number, h: number): void {
  line(c, [[x, y], [x + h * 0.07, y - h * 0.3], [x - h * 0.03, y - h * 0.62], [x + h * 0.05, y - h * 0.93]], h * 0.05, 0.92);
  for (let i = 0; i < 17; i++) {
    const side = (i / 16) * 2 - 1;
    const [sx, sy] = [x + side * h * 0.2, y - h * (0.99 - 0.13 * Math.abs(side) - 0.06 * rng())];
    line(c, [[x, y - h * 0.86], [sx, sy]], h * 0.012, 0.85);
    let [px, py] = [sx, sy];
    const len = 11 + Math.floor(rng() * 7);
    for (let k = 0; k < len; k++) {
      const a = Math.PI / 2 - side * 0.75 * Math.exp(-k * 0.32) + (rng() - 0.5) * 0.12;
      const [nx, ny] = [px + Math.cos(a) * h * 0.042, py + Math.sin(a) * h * 0.042];
      line(c, [[px, py], [nx, ny]], h * 0.007, 0.8);
      leaf(c, nx, ny, a + 0.6, h * 0.045, h * 0.011, 0.86);
      leaf(c, nx, ny, a - 0.6, h * 0.045, h * 0.011, 0.86);
      [px, py] = [nx, ny];
    }
  }
}

/** The tea house: storeys with turned-up eaves, hatched roofs, pillars and a stair. */
function house(c: Ctx, x: number, y: number, h: number, storeys: number): void {
  let [top, w] = [y, h * 0.62];
  const s = h / (storeys + 0.35);
  c.fillStyle = ink(0.75);
  c.fillRect(x - w * 0.62, y, w * 1.24, h * 0.045);
  for (let i = 0; i < storeys; i++) {
    const wall = s * 0.56;
    c.fillStyle = ink(0.3);
    c.fillRect(x - w * 0.42, top - wall, w * 0.84, wall);
    for (let k = 0; k <= 5; k++) line(c, [[x - w * 0.42 + k * w * 0.168, top], [x - w * 0.42 + k * w * 0.168, top - wall]], h * 0.02, 0.92);
    c.fillStyle = ink(0.95);
    c.fillRect(x - w * 0.09, top - wall * 0.8, w * 0.18, wall * 0.8);
    const eave = top - wall;
    const ridge = eave - s * 0.44;
    c.fillStyle = ink(0.86);
    c.beginPath();
    c.moveTo(x - w * 0.68, eave - s * 0.13);
    c.quadraticCurveTo(x - w * 0.36, eave + s * 0.05, x - w * 0.24, ridge);
    c.lineTo(x + w * 0.24, ridge);
    c.quadraticCurveTo(x + w * 0.36, eave + s * 0.05, x + w * 0.68, eave - s * 0.13);
    c.quadraticCurveTo(x, eave + s * 0.16, x - w * 0.68, eave - s * 0.13);
    c.fill();
    for (let k = -5; k <= 5; k++) line(c, [[x + k * w * 0.043, ridge + s * 0.04], [x + k * w * 0.1, eave - s * 0.01]], h * 0.007, 0.28);
    line(c, [[x - w * 0.27, ridge], [x + w * 0.27, ridge]], h * 0.026, 0.98);
    top = ridge;
    w *= 0.72;
  }
  line(c, [[x, top], [x, top - h * 0.09]], h * 0.022, 0.95);
}

function bird(c: Ctx, x: number, y: number, s: number, flip: number): void {
  leaf(c, x - s * 0.5 * flip, y, flip > 0 ? 0.15 : Math.PI - 0.15, s, s * 0.16, 0.95);
  leaf(c, x, y, flip > 0 ? -2.2 : -0.94, s * 0.95, s * 0.2, 0.9);
  leaf(c, x + s * 0.1 * flip, y, flip > 0 ? -1.1 : -2.04, s * 0.7, s * 0.16, 0.9);
  leaf(c, x - s * 0.45 * flip, y, flip > 0 ? 2.9 : 0.24, s * 0.55, s * 0.07, 0.9);
}

/** Water and ground in short engraved strokes. */
function strokes(c: Ctx, rng: Rng, x: number, y: number, w: number, h: number, n: number, k: number): void {
  for (let i = 0; i < n; i++) {
    const [px, py, l] = [x + rng() * w, y + rng() * h, w * (0.03 + 0.09 * rng())];
    line(c, [[px, py], [px + l * 0.5, py + 1.5], [px + l, py]], 1.2 + 2 * rng(), k * (0.5 + 0.5 * rng()));
  }
}

function bridge(c: Ctx, x: number, y: number, w: number): void {
  c.strokeStyle = ink(0.9);
  c.lineWidth = w * 0.05;
  c.beginPath();
  c.ellipse(x, y + w * 0.1, w * 0.52, w * 0.3, 0, Math.PI, 0);
  c.stroke();
  for (const k of [-0.27, 0, 0.27]) {
    c.lineWidth = w * 0.035;
    c.beginPath();
    c.ellipse(x + k * w, y + w * 0.12, w * 0.1, w * 0.17, 0, Math.PI, 0);
    c.stroke();
    const top = y - w * (0.2 - 0.5 * k * k);
    leaf(c, x + k * w, top, -Math.PI / 2, w * 0.2, w * 0.055, 0.95);
    c.fillStyle = ink(0.95);
    c.beginPath();
    c.arc(x + k * w, top - w * 0.2, w * 0.03, 0, 7);
    c.fill();
  }
}

/** Drawn at `k` of the sizes above: finer than that no screen shows it. */
const sheet = (w: number, h: number, k = 1) => {
  const canvas = document.createElement("canvas");
  canvas.width = w * k;
  canvas.height = h * k;
  const c = canvas.getContext("2d");
  if (c) {
    c.fillStyle = "#000";
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.scale(k, k);
    c.lineCap = "round";
    c.lineJoin = "round";
  }
  return c;
};
/** Ink under glaze has run a little: a soft copy (shrunk and stretched again) over the sharp one. */
const bleed = (c: Ctx) => {
  const { width: w, height: h } = c.canvas;
  const small = sheet(w / 8, h / 8);
  if (!small) return;
  small.imageSmoothingQuality = "high";
  small.drawImage(c.canvas, 0, 0, w / 8, h / 8);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = "lighten";
  c.globalAlpha = 0.4;
  c.drawImage(small.canvas, 0, 0, w, h);
};
const FINE = 0.75;

type Job = () => void;
/** The sheet round the cup. It runs right to left for who looks at the cup; a quarter of the way round faces us. Adds its steps to `jobs`. */
export function paintCup(jobs: Job[]): HTMLCanvasElement | null {
  const { w, h, outside, inside } = CUP_SHEET;
  const c = sheet(w, h, FINE);
  const scene = sheet(w / 2, outside, FINE);
  if (!c || !scene) return null;
  const rng = createRng(1902);
  const ground = outside * 0.93;
  // The landscape goes round twice: painted once, over the seam too.
  jobs.push(
    () => {
      for (const from of [-w / 2, 0]) willow(scene, createRng(5), from + 120, ground - 4, 330);
      strokes(scene, rng, 0, ground - 8, w / 2, 46, 210, 0.92);
    },
    () => {
      house(scene, 760, ground - 26, 300, 2);
      tree(scene, rng, 560, ground - 8, 285, 220);
      tree(scene, rng, 330, ground, 360, 260);
    },
    () => {
      bridge(scene, 960, ground - 14, 130);
      bird(scene, 455, outside * 0.5, 46, 1);
      bird(scene, 660, outside * 0.49, 40, -1);
      for (let i = 0; i < 26; i++) leaf(scene, rng() * 1000, ground + 10 + rng() * 24, -Math.PI / 2 + (rng() - 0.5) * 1.8, 34, 7, 0.86);
      for (const from of [0, w / 2]) c.drawImage(scene.canvas, from, 0, w / 2, outside);
      c.fillStyle = ink(0.88);
      c.fillRect(0, outside - 14, w, 8);
    },
    () => {
      c.globalCompositeOperation = "lighten";
      border(c, w, outside * 0.4, 10);
    },
    () => {
      // Inside the lip: a dark band of lattice and flowers, fringed below.
      c.save();
      c.translate(0, inside);
      c.scale(1, 0.74);
      border(c, w, (h - inside) * 1.12, 12);
      c.restore();
      bleed(c);
    }
  );
  return c.canvas;
}

/** The saucer from above: the same border bent round its rim, a ring round the well. */
export function paintSaucer(jobs: Job[]): HTMLCanvasElement | null {
  const size = SAUCER_SHEET;
  const c = sheet(size, size, FINE);
  const strip = sheet(2400, 190, FINE);
  if (!c || !strip) return null;
  const R = size / 2;
  const n = 220;
  jobs.push(
    () => border(strip, 2400, 190, 11),
    () => {
      for (let i = 0; i < n; i++) {
        c.save();
        c.translate(R, R);
        c.rotate((i / n) * Math.PI * 2);
        // Each slice of the strip, its lip outwards; a touch wider than its share so that no seam shows.
        c.drawImage(strip.canvas, (i / n) * 2400 * FINE, 0, (2400 / n) * FINE, 190 * FINE, (-Math.PI * R) / n - 0.7, -R * 0.985, (2 * Math.PI * R) / n + 1.4, R * 0.335);
        c.restore();
      }
      c.strokeStyle = ink(0.8);
      c.lineWidth = 5;
      c.beginPath();
      c.arc(R, R, R * 0.47, 0, 7);
      c.stroke();
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        leaf(c, R + Math.cos(a) * R * 0.48, R + Math.sin(a) * R * 0.48, a + (i % 2 ? 0.7 : -0.7), 34, 8, 0.85);
      }
      bleed(c);
    }
  );
  return c.canvas;
}
