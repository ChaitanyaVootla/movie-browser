/**
 * The drawing: every line of a huge round station of our own, as pieces in space (radius 1, y up, we look from +z).
 * A part of the hull towards us is left out, so one sees decks, shafts and the core. Pure.
 */
import { between, type Rng } from "../kit/rng";

export const LAYERS = { hullUp: 0, hullLow: 1, frame: 2, decks: 3, shafts: 4, core: 5, girdle: 6, dials: 7, side: 8, way: 9, dust: 10 } as const;
export const LAYER_COUNT = 11;
/** a xyz + layer, b xyz + order (when it is drawn, 0..1; on the way: how far along), brightness, seed. */
export const LINE_FLOATS = 10;

const TAU = Math.PI * 2;
type V = readonly [number, number, number];

/** Longitudes (0 = towards us, right is positive) and latitudes that are cut open. */
export const CUT = { from: -0.5, to: 0.98, low: -0.5, high: 0.98 };
export const isOpen = (lon: number, lat: number): boolean => {
  const l = lon - TAU * Math.round(lon / TAU);
  return l > CUT.from && l < CUT.to && lat > CUT.low && lat < CUT.high;
};
export const onBall = (r: number, lon: number, lat: number): V => [r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat), r * Math.cos(lat) * Math.cos(lon)];

/** From the hatch in the hull straight in, along a deck and down the main shaft to the core. */
export const WAY: readonly V[] = [onBall(1.0, -0.62, 0.72), onBall(0.8, -0.62, 0.72), [-0.2, 0.528, 0.28], [-0.035, 0.528, 0.05], [-0.035, 0.12, 0.05], [0, 0, 0]];

export function drawPlans(rng: Rng): Float32Array<ArrayBuffer> {
  const out: number[] = [];
  let [layer, from, to]: [number, number, number] = [0, 0, 1];
  const line = (a: V, b: V, bright: number, order = between(rng, from, to)) => out.push(a[0], a[1], a[2], layer, b[0], b[1], b[2], order, bright, rng());
  const begin = (l: number, first: number, last: number) => ([layer, from, to] = [l, first, last]);
  /** A level circle or a part of it. */
  const ring = (r: number, y: number, bright: number, n: number, a = 0, b = TAU, broken = 0) => {
    const start = between(rng, from, to - (to - from) * 0.25);
    for (let i = 0; i < n; i++) {
      if (broken && rng() < broken) continue;
      const [p, q] = [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n];
      line([r * Math.sin(p), y, r * Math.cos(p)], [r * Math.sin(q), y, r * Math.cos(q)], bright, start + ((to - from) * 0.25 * i) / n);
    }
  };

  // The core first, so that it also builds itself up from the inside.
  begin(LAYERS.core, 0, 0.12);
  for (let i = 1; i < 9; i++) {
    const lat = -Math.PI / 2 + (Math.PI * i) / 9;
    ring(0.13 * Math.cos(lat), 0.13 * Math.sin(lat), 0.8, 22);
  }
  for (let i = 0; i < 14; i++) for (let j = 0; j < 9; j++) line(onBall(0.13, (TAU * i) / 14, -Math.PI / 2 + (Math.PI * j) / 9), onBall(0.13, (TAU * i) / 14, -Math.PI / 2 + (Math.PI * (j + 1)) / 9), 0.7);
  [[0.185, 1.45, 0.12], [0.235, 1.75, -0.16], [0.285, 1.62, 0.3]].forEach(([r, tip, turn]) => {
    const at = (w: number, rr: number, lift: number): V => {
      const [x, y, z] = [rr * Math.cos(w), lift, rr * Math.sin(w)];
      const [y1, z1] = [y * Math.cos(tip) - z * Math.sin(tip), y * Math.sin(tip) + z * Math.cos(tip)];
      return [x * Math.cos(turn) - y1 * Math.sin(turn), x * Math.sin(turn) + y1 * Math.cos(turn), z1];
    };
    for (let i = 0; i < 64; i++) {
      const [p, q] = [(TAU * i) / 64, (TAU * (i + 1)) / 64];
      for (const [rr, lift] of [[r, 0.012], [r, -0.012], [r + 0.018, 0]]) line(at(p, rr, lift), at(q, rr, lift), 0.5);
      if (i % 2 === 0) line(at(p, r, -0.012), at(p, r, 0.012), 0.4);
    }
  });

  begin(LAYERS.shafts, 0.1, 0.3);
  const pipe = (x: number, z: number, r: number, low: number, high: number, staves: number, step: number, bright: number) => {
    for (let i = 0; i < staves; i++) {
      const [dx, dz] = [r * Math.sin((TAU * i) / staves), r * Math.cos((TAU * i) / staves)];
      const n = Math.ceil((high - low) / 0.16);
      for (let j = 0; j < n; j++) line([x + dx, low + ((high - low) * j) / n, z + dz], [x + dx, low + ((high - low) * (j + 1)) / n, z + dz], bright);
    }
    for (let y = low; y <= high; y += step) for (let i = 0; i < 12; i++) {
      const [p, q] = [(TAU * i) / 12, (TAU * (i + 1)) / 12];
      line([x + r * Math.sin(p), y, z + r * Math.cos(p)], [x + r * Math.sin(q), y, z + r * Math.cos(q)], bright * 0.75);
    }
  };
  pipe(0, 0, 0.075, 0.17, 0.985, 8, 0.045, 0.55);
  pipe(0, 0, 0.095, -0.97, -0.17, 8, 0.05, 0.5);
  for (let i = 0; i < 7; i++) {
    const w = (TAU * (i + 0.3)) / 7;
    pipe(0.52 * Math.sin(w), 0.52 * Math.cos(w), 0.026, -0.6, 0.62, 4, 0.1, 0.34);
  }
  for (let i = 0; i < 9; i++) {
    // Trusses from the core's chamber out to the girdle.
    const [s, c] = [Math.sin((TAU * i) / 9), Math.cos((TAU * i) / 9)];
    for (let j = 0; j < 11; j++) {
      const [p, q] = [0.32 + j * 0.05, 0.37 + j * 0.05];
      for (const y of [-0.028, 0.028]) line([p * s, y, p * c], [q * s, y, q * c], 0.55);
      line([p * s, j % 2 ? -0.028 : 0.028, p * c], [q * s, j % 2 ? 0.028 : -0.028, q * c], 0.4);
    }
  }

  // Decks like floor plans: rings, walls, rooms.
  for (let d = 0; d < 10; d++) {
    const y = -0.69 + d * 0.155;
    begin(LAYERS.decks, 0.25 + d * 0.028, 0.36 + d * 0.028);
    const wide = Math.sqrt(0.83 * 0.83 - y * y);
    const hole = Math.max(0.11, Math.sqrt(Math.max(0, 0.36 * 0.36 - y * y)));
    ring(wide, y, 0.72, 84);
    ring(wide * 0.985, y - 0.018, 0.4, 60);
    ring(hole, y, 0.5, 40);
    const rings = [hole, ...[0.36, 0.62, 0.82].map((k) => hole + (wide - hole) * (k + between(rng, -0.05, 0.05))), wide];
    for (let k = 1; k < rings.length; k++) {
      if (k < rings.length - 1) ring(rings[k], y, 0.24, 60, 0, TAU, 0.22);
      const walls = Math.round(between(rng, 12, 26) * (0.5 + rings[k]));
      for (let i = 0; i < walls; i++) {
        const w = (TAU * (i + between(rng, -0.2, 0.2))) / walls;
        const [p, q] = [rings[k - 1] + (rng() < 0.3 ? (rings[k] - rings[k - 1]) * 0.5 : 0), rings[k]];
        line([p * Math.sin(w), y, p * Math.cos(w)], [q * Math.sin(w), y, q * Math.cos(w)], 0.2);
        if (rng() < 0.42) {
          // A room, a little box standing on the deck.
          const [m, n, v] = [p + (q - p) * between(rng, 0.15, 0.4), p + (q - p) * between(rng, 0.55, 0.9), w + between(rng, 0.03, 0.11)];
          const high = between(rng, 0.015, 0.05);
          const at = (r: number, a: number, h: number): V => [r * Math.sin(a), y + h, r * Math.cos(a)];
          for (const h of [0, high]) {
            line(at(m, w, h), at(n, w, h), 0.26);
            line(at(m, v, h), at(n, v, h), 0.26);
            line(at(m, w, h), at(m, v, h), 0.26);
            line(at(n, w, h), at(n, v, h), 0.34);
          }
          line(at(n, w, 0), at(n, w, high), 0.26);
          line(at(n, v, 0), at(n, v, high), 0.26);
        }
      }
    }
  }

  begin(LAYERS.frame, 0.55, 0.68);
  for (let i = 0; i < 28; i++) for (let j = 1; j < 19; j++) {
    const [lon, lat, next] = [(TAU * i) / 28, -Math.PI / 2 + (Math.PI * j) / 20, -Math.PI / 2 + (Math.PI * (j + 1)) / 20];
    if (!isOpen(lon, lat)) line(onBall(0.89, lon, lat), onBall(0.89, lon, next), 0.24);
  }

  // The hull: plates in rows, each a little different, some with a hatch or a gully.
  const rows = 22;
  for (let i = 0; i < rows; i++) {
    const [low, high] = [-Math.PI / 2 + (Math.PI * i) / rows, -Math.PI / 2 + (Math.PI * (i + 1)) / rows];
    if (Math.abs(low + high) / 2 < 0.05) continue;
    begin(low >= -0.01 ? LAYERS.hullUp : LAYERS.hullLow, 0.62 + (0.24 * i) / rows, 0.72 + (0.24 * i) / rows);
    const n = Math.max(6, Math.round(46 * Math.cos((low + high) / 2)));
    const shift = rng();
    for (let j = 0; j < n; j++) {
      const [a, b] = [(TAU * (j + shift)) / n, (TAU * (j + 1 + shift)) / n];
      if (isOpen((a + b) / 2, (low + high) / 2)) continue;
      const mid = (a + b) / 2;
      line(onBall(1, a, high), onBall(1, mid, high), 0.55);
      line(onBall(1, mid, high), onBall(1, b, high), 0.55);
      if (rng() < 0.72) line(onBall(1, a, low), onBall(1, a, high), 0.5);
      const kind = rng();
      const [w, h] = [(b - a) * between(rng, 0.15, 0.3), (high - low) * between(rng, 0.16, 0.34)];
      if (kind < 0.34) {
        const corners = [onBall(1, a + w, low + h), onBall(1, b - w, low + h), onBall(1, b - w, high - h), onBall(1, a + w, high - h)];
        corners.forEach((c, k) => line(c, corners[(k + 1) % 4], 0.42));
        if (kind < 0.1) line(corners[0], corners[2], 0.25);
      } else if (kind < 0.62) {
        const y = low + (high - low) * between(rng, 0.25, 0.75);
        line(onBall(1, a, y), onBall(1, b, y), 0.4);
        const x = a + (b - a) * between(rng, 0.3, 0.7);
        line(onBall(1, x, y), onBall(1, x, high), 0.4);
      } else if (kind < 0.76) for (let k = 1; k < 5; k++) line(onBall(1, a + ((b - a) * k) / 5, low + h), onBall(1, a + ((b - a) * k) / 5, high - h), 0.3);
    }
  }
  // The cut faces: both edges of the hull with its ribs between them.
  const cut = (at: (r: number, t: number) => V, steps: number, up: (t: number) => boolean) => {
    for (let i = 0; i < steps; i++) {
      const [t, u] = [i / steps, (i + 1) / steps];
      begin(up((t + u) / 2) ? LAYERS.hullUp : LAYERS.hullLow, 0.86, 0.94);
      line(at(1, t), at(1, u), 1.15);
      line(at(0.9, t), at(0.9, u), 0.95);
      line(at(1, t), at(0.9, t), 0.7);
      if (i % 2) line(at(1, t), at(0.9, u), 0.45);
    }
  };
  const tall = CUT.high - CUT.low;
  const isUp = (t: number) => CUT.low + tall * t > 0;
  cut((r, t) => onBall(r, CUT.from, CUT.low + tall * t), 34, isUp);
  cut((r, t) => onBall(r, CUT.to, CUT.low + tall * t), 34, isUp);
  cut((r, t) => onBall(r, CUT.from + (CUT.to - CUT.from) * t, CUT.high), 26, () => true);
  cut((r, t) => onBall(r, CUT.from + (CUT.to - CUT.from) * t, CUT.low), 30, () => false);

  begin(LAYERS.girdle, 0.84, 0.93);
  for (const [r, y, b] of [[1.004, 0.05, 0.8], [0.968, 0.022, 0.5], [0.968, -0.022, 0.5], [1.004, -0.05, 0.8]]) ring(r, y, b, 150);
  for (let i = 0; i < 150; i++) {
    const w = (TAU * i) / 150;
    const [s, c] = [Math.sin(w), Math.cos(w)];
    line([1.004 * s, 0.05, 1.004 * c], [0.968 * s, 0.022, 0.968 * c], 0.35);
    line([1.004 * s, -0.05, 1.004 * c], [0.968 * s, -0.022, 0.968 * c], 0.35);
    if (rng() < 0.4) line([0.968 * s, -0.022, 0.968 * c], [0.968 * s, 0.022, 0.968 * c], 0.6);
  }

  // Measuring rings far round it, the widest only at the back, behind the title.
  begin(LAYERS.dials, 0.9, 1);
  ring(1.2, 0, 0.34, 150);
  ring(1.23, 0, 0.16, 110, 0.6, 5.2);
  for (let i = 0; i < 120; i++) {
    const w = (TAU * i) / 120;
    const long = i % 10 === 0 ? 0.075 : i % 5 === 0 ? 0.045 : 0.022;
    line([1.2 * Math.sin(w), 0, 1.2 * Math.cos(w)], [(1.2 + long) * Math.sin(w), 0, (1.2 + long) * Math.cos(w)], i % 10 ? 0.3 : 0.6);
  }
  for (const [r, a, b] of [[1.62, 1.75, 5.0], [2.15, 2.1, 5.1], [2.2, 3.2, 4.9]]) ring(r, 0, 0.24, 110, a, b);
  for (let i = 0; i < 70; i++) {
    const w = 2.1 + (3 * i) / 70;
    line([2.15 * Math.sin(w), 0, 2.15 * Math.cos(w)], [(2.15 + (i % 7 ? 0.02 : 0.05)) * Math.sin(w), 0, (2.15 + (i % 7 ? 0.02 : 0.05)) * Math.cos(w)], 0.3);
  }

  // The long drawing over the title: a piece of the shaft lying down (x 0..1).
  begin(LAYERS.side, 0.9, 1);
  const round = (x: number, r: number, n: number, bright: number) => {
    for (let i = 0; i < n; i++) line([x, r * Math.sin((TAU * i) / n), r * Math.cos((TAU * i) / n)], [x, r * Math.sin((TAU * (i + 1)) / n), r * Math.cos((TAU * (i + 1)) / n)], bright);
  };
  const tube = [[0, 0.02], [0.06, 0.05], [0.11, 0.05], [0.13, 0.085], [0.24, 0.085], [0.27, 0.04], [0.52, 0.04], [0.55, 0.07], [0.74, 0.07], [0.77, 0.1], [0.83, 0.1], [0.86, 0.045], [1, 0.045]] as const;
  tube.forEach(([x, r], i) => {
    round(x, r, 28, 0.42);
    if (r > 0.045) round(x, r * 0.55, 18, 0.3);
    if (i) {
      const [x0, r0] = tube[i - 1];
      for (let k = 0; k < 10; k++) {
        const [s, c] = [Math.sin((TAU * k) / 10), Math.cos((TAU * k) / 10)];
        line([x0, r0 * s, r0 * c], [x, r * s, r * c], 0.2);
      }
      if (x - x0 > 0.08) for (let k = 1; k < 7; k++) round(x0 + ((x - x0) * k) / 7, r, 20, 0.2);
    }
  });
  for (const y of [0.15, -0.15]) line([0, y, 0], [1, y, 0], 0.22);
  for (let i = 0; i <= 40; i++) line([i / 40, 0.15, 0], [i / 40, i % 5 ? 0.135 : 0.115, 0], 0.32);

  begin(LAYERS.way, 0, 1);
  const lengths = WAY.slice(1).map((p, i) => Math.hypot(p[0] - WAY[i][0], p[1] - WAY[i][1], p[2] - WAY[i][2]));
  const whole = lengths.reduce((a, b) => a + b, 0);
  let gone = 0;
  lengths.forEach((long, i) => {
    const n = Math.max(1, Math.round((long / whole) * 40));
    const at = (t: number): V => [0, 1, 2].map((k) => WAY[i][k] + (WAY[i + 1][k] - WAY[i][k]) * t) as unknown as V;
    for (let k = 0; k < n; k++) line(at(k / n), at((k + 1) / n), 1, (gone + (long * k) / n) / whole);
    gone += long;
  });

  // Dust in the beam: points; the shader lets them drift.
  begin(LAYERS.dust, 0, 0);
  for (let i = 0; i < 170; i++) {
    const r = 1.35 * Math.sqrt(rng());
    const w = TAU * rng();
    const p: V = [r * Math.sin(w), between(rng, -1.15, 1.1), r * Math.cos(w)];
    line(p, p, between(rng, 0.25, 1) ** 2);
  }
  return new Float32Array(out);
}
