/** What is outside: a winter forest, painted once, in pieces. Firs branch by branch with needles and the snow that lies on them, at three depths. */
import { between, type Rng } from "../kit/rng";

type Color = readonly [number, number, number];
const HAZE: Color = [172, 197, 238];
const css = (c: Color, haze: number, a = 1) => `rgba(${c.map((v, i) => Math.round(v + (HAZE[i] - v) * haze)).join(",")},${a})`;

interface Fir {
  x: number;
  foot: number;
  high: number;
  /** 0 before us .. 1 gone in the blizzard. */
  haze: number;
  /** Out of focus, css px. */
  soft: number;
}

/** One fir on its own sheet: foot in the middle of the lower edge. */
function* fir(c: CanvasRenderingContext2D, H: number, haze: number, rng: Rng): Generator<void, void, void> {
  c.lineCap = "round";
  c.fillStyle = css([26, 24, 30], haze);
  c.beginPath();
  c.moveTo(-H * 0.016, 0);
  c.lineTo(-H * 0.002, -H);
  c.lineTo(H * 0.002, -H);
  c.lineTo(H * 0.016, 0);
  c.fill();
  const tiers = Math.round(Math.min(38, Math.max(13, H / 12)));
  const lopsided = between(rng, -0.12, 0.12);
  for (let i = 0; i < tiers; i++) {
    const t = (i + 0.5) / tiers;
    const y0 = -H * (1 - t * 0.95) + between(rng, -0.4, 0.4) * (H / tiers);
    // Some branches are broken off or longer than the others.
    const wide = H * (0.018 + 0.225 * t ** 0.88) * between(rng, 0.74, 1.12);
    const n = Math.round(5 + 8 * t);
    const ways = Array.from({ length: n }, (_, j) => ((j + between(rng, 0.1, 0.9)) / n) * 2 - 1).sort((a, b) => Math.abs(b) - Math.abs(a));
    for (const way of ways) {
      const side = Math.abs(way);
      const reach = wide * between(rng, 0.72, 1.1) * (1 + lopsided * Math.sign(way));
      const [x1, y1] = [reach * way, reach * (0.3 * side + 0.46 * (1 - side)) + H * 0.012];
      const [xm, ym] = [x1 * 0.5, y1 * 0.24 - reach * 0.05];
      const at = (s: number): [number, number] => [2 * s * (1 - s) * xm + s * s * x1, y0 + 2 * s * (1 - s) * ym + s * s * y1];
      const steps = Math.max(4, Math.round(Math.hypot(x1, y1) / (H * 0.0095)));
      const needle = H * 0.027;
      // Needles hang from the twig; those towards us are lighter.
      for (const [tone, share] of [[[13, 24, 34], 1], [[31, 52, 60], 0.55]] as const) {
        c.strokeStyle = css(tone, haze);
        c.lineWidth = Math.max(0.55, H * 0.0034);
        c.beginPath();
        for (let k = 0; k <= steps; k++) {
          if (rng() > share) continue;
          const [x, y] = at(k / steps);
          const l = needle * between(rng, 0.5, 1.25) * (1 - (0.45 * k) / steps);
          c.moveTo(x, y);
          c.lineTo(x + way * l * 0.55 + between(rng, -0.4, 0.4) * l, y + l * between(rng, 0.35, 0.95));
        }
        c.stroke();
      }
      // Snow lies on it in lumps: blue below, white above.
      const from = rng() * 0.3;
      const load = between(rng, 0.3, 1);
      const lumps: [number, number, number][] = [];
      for (let k = Math.round(steps * from); k <= steps; k++) {
        if (rng() < 0.3) continue;
        const s = k / steps;
        const [x, y] = at(s);
        lumps.push([x + between(rng, -1, 1) * H * 0.004, y - H * 0.003, H * 0.0098 * load * between(rng, 0.55, 1.35) * (1 - 0.4 * s)]);
      }
      for (const [tone, dx, dy, size] of [[[92, 121, 172], 0.1, 0.3, 1], [[166, 190, 230], 0, -0.05, 0.9], [[226, 236, 252], -0.12, -0.42, 0.62]] as const) {
        c.fillStyle = css(tone, haze * 0.8);
        c.beginPath();
        for (const [x, y, r] of lumps) {
          c.moveTo(x + dx * r + r * size, y + dy * r);
          c.ellipse(x + dx * r, y + dy * r, r * size, r * size * 0.46, way * 0.6, 0, Math.PI * 2);
        }
        c.fill();
      }
    }
    if (i % 2) yield;
  }
}

/** A drift: its crest, bright where the light grazes it, going down into the blue. */
function drift(c: CanvasRenderingContext2D, w: number, h: number, y: number, wave: number, haze: number, rng: Rng): (x: number) => number {
  const [a, b, d] = [rng() * 6, rng() * 6, between(rng, -0.1, 0.1)];
  const line = (x: number) => y + wave * (Math.sin((x / w) * 4.2 + a) + 0.45 * Math.sin((x / w) * 10.5 + b)) + d * (x - w / 2);
  const shape = () => {
    c.beginPath();
    c.moveTo(-20, h + 20);
    for (let x = -20; x <= w + 20; x += 8) c.lineTo(x, line(x));
    c.lineTo(w + 20, h + 20);
    c.closePath();
  };
  const g = c.createLinearGradient(0, y - wave, 0, y + wave * 2 + h * 0.2);
  g.addColorStop(0, css([224, 234, 251], haze));
  g.addColorStop(0.3, css([176, 199, 236], haze));
  g.addColorStop(1, css([88, 116, 172], haze));
  c.fillStyle = g;
  shape();
  c.fill();
  // The wind has combed it.
  c.save();
  shape();
  c.clip();
  for (let i = 0; i < 46; i++) {
    const x = rng() * w;
    const q = line(x) + 5 + rng() ** 1.5 * h * 0.3;
    const l = between(rng, 24, 120);
    c.strokeStyle = rng() < 0.5 ? css([232, 240, 253], haze, 0.32) : css([84, 112, 170], haze, 0.24);
    c.lineWidth = between(rng, 0.8, 3.4);
    c.beginPath();
    c.moveTo(x, q);
    c.quadraticCurveTo(x + l * 0.5, q - between(rng, 1, 7), x + l, q + between(rng, -3, 5));
    c.stroke();
  }
  c.restore();
  return line;
}

/** Paints the view, w by h css px, on a context that is scaled to css px; `ratio`: device px a css px. */
export function* forest(c: CanvasRenderingContext2D, w: number, h: number, ratio: number, rng: Rng): Generator<void, void, void> {
  const u = Math.min(1.35, Math.max(0.5, h / 540));
  const ground = h * 0.63;
  const sky = c.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, "rgb(128,158,214)");
  sky.addColorStop(1, "rgb(188,209,244)");
  c.fillStyle = sky;
  c.fillRect(-20, -20, w + 40, h + 40);
  const soft = (px: number) => (c.filter = px > 0 ? `blur(${(px * ratio).toFixed(1)}px)` : "none");
  const sheet = document.createElement("canvas");
  const plant = function* (t: Fir): Generator<void, void, void> {
    const [a, b] = [Math.ceil(t.high * 0.62), Math.ceil(t.high * 1.06)];
    sheet.width = a * ratio;
    sheet.height = b * ratio;
    const s = sheet.getContext("2d");
    if (!s) return;
    s.setTransform(ratio, 0, 0, ratio, (a * ratio) / 2, (b - t.high * 0.03) * ratio);
    yield* fir(s, t.high, t.haze, rng);
    soft(t.soft);
    c.drawImage(sheet, t.x - a / 2, t.foot - b + t.high * 0.03, a, b);
    soft(0);
    yield;
  };
  /** What lies in shadow at a tree's foot, and the snow heaped against it. */
  const settle = (t: Fir) => {
    soft(t.high * 0.02);
    c.fillStyle = css([58, 82, 136], t.haze, 0.55);
    c.beginPath();
    c.ellipse(t.x + t.high * 0.05, t.foot + t.high * 0.012, t.high * 0.2, t.high * 0.026, 0.05, 0, Math.PI * 2);
    c.fill();
    soft(0);
  };
  const air = (y: number, high: number, a: number) => {
    const g = c.createLinearGradient(0, y - high, 0, y + high);
    g.addColorStop(0, css(HAZE, 0, 0));
    g.addColorStop(0.55, css([190, 211, 245], 0, a));
    g.addColorStop(1, css(HAZE, 0, 0));
    c.fillStyle = g;
    c.fillRect(-20, y - high, w + 40, high * 2);
  };
  const row = (n: number, foot: number, low: number, high: number, haze: number, blur: number): Fir[] =>
    Array.from({ length: n }, (_, i) => ({ x: ((i + between(rng, 0.15, 0.85)) / n) * (w + 60) - 30, foot: foot + between(rng, -4, 9) * u, high: between(rng, low, high) * u, haze: haze + between(rng, -0.05, 0.05), soft: blur * u }));

  // Far: a wall of them, hardly there.
  for (const t of row(Math.round(w / 34), ground - 4 * u, 150, 250, 0.8, 2.6)) yield* plant(t);
  air(ground - 30 * u, 130 * u, 0.5);
  for (const t of row(Math.round(w / 58), ground + 4 * u, 190, 300, 0.58, 1.7)) yield* plant(t);
  // Bare trunks between them, snow on their windward side.
  soft(1.2 * u);
  for (let i = 0; i < w / 130; i++) {
    const [x, wide, lean, bow] = [rng() * w, between(rng, 5, 10) * u, between(rng, -26, 26) * u, between(rng, -9, 9) * u];
    const [foot, up] = [ground + 8 * u, ground + 30 * u];
    const at = (t: number): [number, number] => [x + lean * t + bow * Math.sin(t * Math.PI), foot - up * t];
    const thick = (t: number) => wide * (1 - 0.55 * t) * (1 + 0.7 * Math.exp(-t * 26));
    const stem = (from: number, to: number, tone: string) => {
      c.fillStyle = tone;
      c.beginPath();
      for (let k = 0; k <= 12; k++) c.lineTo(at(k / 12)[0] + thick(k / 12) * from, at(k / 12)[1]);
      for (let k = 12; k >= 0; k--) c.lineTo(at(k / 12)[0] + thick(k / 12) * to, at(k / 12)[1]);
      c.fill();
    };
    stem(-0.5, 0.5, css([44, 46, 58], 0.46));
    // Dead branches, broken off, snow on them.
    c.lineCap = "round";
    for (let k = 0; k < 9; k++) {
      const [bx, by] = at(between(rng, 0.2, 0.98));
      const way = rng() < 0.5 ? -1 : 1;
      const l = between(rng, 9, 34) * u;
      for (const [tone, dy, size] of [[[44, 46, 58], 0, 1.5], [[226, 236, 252], -1.1, 1]] as const) {
        c.strokeStyle = css(tone, 0.46);
        c.lineWidth = size * u;
        c.beginPath();
        c.moveTo(bx, by + dy * u);
        c.quadraticCurveTo(bx + way * l * 0.5, by + (dy - 1) * u, bx + way * l, by + (dy + between(rng, 0, 9)) * u);
        c.stroke();
      }
    }
    stem(0.18, 0.52, css([222, 233, 251], 0.35));
  }
  soft(0);
  yield;
  soft(1.4 * u);
  drift(c, w, h, ground + 2 * u, 7 * u, 0.35, rng);
  soft(0);
  air(ground - 6 * u, 64 * u, 0.55);
  yield;
  // The middle: whole trees that one can look at.
  const middle: Fir[] = [[0.17, 300], [0.36, 250], [0.55, 285], [0.735, 330]].map(([x, high], i) => ({ x: w * x + between(rng, -14, 14) * u, foot: ground + (16 + 9 * (i % 3)) * u, high: high * u, haze: 0.33 + 0.05 * (i % 2), soft: 0.9 * u }));
  for (const t of middle.sort((a, b) => a.foot - b.foot)) {
    settle(t);
    yield* plant(t);
  }
  soft(1 * u);
  const crest = drift(c, w, h, ground + 48 * u, 10 * u, 0.16, rng);
  soft(0);
  air(ground + 24 * u, 46 * u, 0.42);
  yield;
  // Stakes with a rope lead away from the door into the white.
  const stakes = [0, 1, 2, 3, 4, 5].map((i) => {
    const q = 0.62 ** i;
    return { x: w * (0.47 + 0.36 * q), y: ground + (26 + 120 * q) * u, high: 78 * q * u + 5, q };
  });
  c.lineCap = "butt";
  for (let i = stakes.length - 1; i >= 0; i--) {
    const p = stakes[i];
    const next = stakes[i + 1];
    soft(0.5 + (1 - p.q) * 0.9);
    c.strokeStyle = css([30, 27, 30], 0.42 * (1 - p.q));
    c.lineWidth = Math.max(1, 6.5 * p.q * u);
    c.beginPath();
    c.moveTo(p.x, Math.max(p.y, crest(p.x) + 3));
    c.lineTo(p.x + 3 * p.q * u, p.y - p.high);
    c.stroke();
    c.fillStyle = css([226, 236, 252], 0.2);
    c.beginPath();
    c.ellipse(p.x + 3 * p.q * u, p.y - p.high - 1.5 * p.q * u, 6 * p.q * u + 0.6, 3.6 * p.q * u + 0.5, 0, 0, Math.PI * 2);
    c.fill();
    if (!next) continue;
    c.strokeStyle = css([44, 38, 38], 0.4 * (1 - p.q));
    c.lineWidth = Math.max(0.6, 1.9 * p.q * u);
    c.beginPath();
    c.moveTo(p.x, p.y - p.high * 0.86);
    c.quadraticCurveTo((p.x + next.x) / 2, (p.y - p.high * 0.86 + next.y - next.high * 0.86) / 2 + 17 * p.q * u, next.x, next.y - next.high * 0.86);
    c.stroke();
  }
  soft(0);
  // Near: two big ones at the sides, the right one fills the gap of the open door.
  for (const t of [{ x: w * 0.965, foot: ground + 92 * u, high: 445 * u, haze: 0.1, soft: 0.4 * u }, { x: w * 0.02, foot: ground + 110 * u, high: 520 * u, haze: 0.08, soft: 0.5 * u }]) {
    settle(t);
    yield* plant(t);
  }
  soft(1.2 * u);
  const near = drift(c, w, h, ground + 124 * u, 15 * u, 0, rng);
  soft(0);
  // Dry stalks stand out of it.
  for (let i = 0; i < w / 14; i++) {
    const x = rng() * w;
    const y = near(x) + between(rng, 0, 40) * u;
    c.strokeStyle = css([46, 42, 44], 0.1, 0.75);
    c.lineWidth = between(rng, 0.6, 1.5) * u;
    c.beginPath();
    c.moveTo(x, y + 4);
    c.quadraticCurveTo(x + 2, y - 10 * u, x + between(rng, -14, 6) * u, y - between(rng, 12, 34) * u);
    c.stroke();
  }
}
