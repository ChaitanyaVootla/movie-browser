/**
 * The track the orbs roll on: the path of a ball's CENTRE resting on the
 * logo's letter tops. Pure (unit-tested on synthetic profiles).
 *
 * `tops` is, per layer column, the y of the first letter stroke (Infinity
 * where there is none; kit `letterTops`). A ball of radius r over column x is
 * held up by every stroke within r of it, so its centre sits at
 * min over |k| <= r of (tops[x + k] - sqrt(r^2 - k^2)): gaps narrower than the
 * ball are bridged, real pockets between letters remain dips.
 *
 * The track is then resampled by ARC LENGTH, so motion along it is in px
 * travelled (a drop off a tall letter takes its real distance, and the
 * ball's turn is distance / radius).
 */

export interface Track {
  /** Layer x of the first sample. */
  x0: number;
  /** Arc-length step between samples (px). */
  step: number;
  /** Sample positions (layer px), one per `step` of arc length. */
  xs: Float32Array;
  ys: Float32Array;
  /** Total arc length (px). */
  length: number;
}

/** Centre heights per column for a ball of radius r (NaN where nothing holds it). */
export function centrePath(tops: ArrayLike<number>, r: number): Float32Array {
  const w = tops.length;
  const out = new Float32Array(w).fill(NaN);
  const R = Math.max(1, Math.round(r));
  const lift = new Float32Array(2 * R + 1);
  for (let k = -R; k <= R; k++) lift[k + R] = Math.sqrt(Math.max(0, r * r - k * k));
  for (let x = 0; x < w; x++) {
    let best = Infinity;
    for (let k = -R; k <= R; k++) {
      const t = tops[x + k];
      if (t === undefined || !Number.isFinite(t)) continue;
      const c = t - lift[k + R];
      if (c < best) best = c;
    }
    if (Number.isFinite(best)) out[x] = best;
  }
  return out;
}

/** The first and last columns with ink (or null when none). */
export function inkSpan(tops: ArrayLike<number>): { first: number; last: number } | null {
  let first = -1;
  let last = -1;
  for (let x = 0; x < tops.length; x++) {
    if (!Number.isFinite(tops[x])) continue;
    if (first < 0) first = x;
    last = x;
  }
  return first < 0 ? null : { first, last };
}

/**
 * The track over columns [from, to] of a centre path (layer x = `left` + column),
 * resampled every `step` px of arc length. Null when shorter than 2 samples.
 */
export function buildTrack(path: Float32Array, left: number, from: number, to: number, step = 1): Track | null {
  const pts: number[] = [];
  for (let x = Math.max(0, from); x <= Math.min(path.length - 1, to); x++) {
    if (Number.isFinite(path[x])) pts.push(left + x, path[x]);
  }
  if (pts.length < 4) return null;
  const xs: number[] = [pts[0]];
  const ys: number[] = [pts[1]];
  let carry = 0;
  for (let i = 2; i < pts.length; i += 2) {
    const ax = pts[i - 2];
    const ay = pts[i - 1];
    const seg = Math.hypot(pts[i] - ax, pts[i + 1] - ay);
    let at = step - carry;
    while (at <= seg) {
      const t = at / seg;
      xs.push(ax + (pts[i] - ax) * t);
      ys.push(ay + (pts[i + 1] - ay) * t);
      at += step;
    }
    carry = seg - (at - step);
  }
  return { x0: xs[0], step, xs: Float32Array.from(xs), ys: Float32Array.from(ys), length: (xs.length - 1) * step };
}

/** A straight track (no readable logo: the top edge of the logo box). */
export function flatTrack(left: number, right: number, y: number): Track {
  const n = Math.max(2, Math.round(right - left) + 1);
  const xs = new Float32Array(n);
  const ys = new Float32Array(n).fill(y);
  for (let i = 0; i < n; i++) xs[i] = left + i;
  return { x0: left, step: 1, xs, ys, length: n - 1 };
}

/** The point at arc length s (clamped to the track), interpolated. */
export function pointAt(track: Track, s: number): { x: number; y: number } {
  const n = track.xs.length;
  const f = Math.min(n - 1, Math.max(0, s / track.step));
  const i = Math.min(n - 2, Math.floor(f));
  const t = f - i;
  return { x: track.xs[i] + (track.xs[i + 1] - track.xs[i]) * t, y: track.ys[i] + (track.ys[i + 1] - track.ys[i]) * t };
}

/** The arc length of the sample nearest to layer x (the track is monotonic in x). */
export function arcAtX(track: Track, x: number): number {
  const xs = track.xs;
  let lo = 0;
  let hi = xs.length - 1;
  if (x <= xs[lo]) return 0;
  if (x >= xs[hi]) return track.length;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= x) lo = mid;
    else hi = mid;
  }
  return (x - xs[lo] < xs[hi] - x ? lo : hi) * track.step;
}

/** How many orbs of what diameter fit: `want` at most, shrinking the count before the size drops under `min`. */
export function fitOrbs(length: number, want: number, ideal: number, min: number): { n: number; d: number } {
  for (let n = Math.max(1, want); n >= 2; n--) {
    // n orbs nearly touching plus one free seat and a little margin at the ends.
    const d = Math.min(ideal, length / (n + 1.35));
    if (d >= min) return { n, d };
  }
  return { n: Math.min(2, Math.max(1, want)), d: Math.max(4, Math.min(ideal, length / 3.35)) };
}

/**
 * Seats: `count` resting places along the track, evenly spread between the
 * ends (kept `margin` in), each slid to the lowest point within `snap` px of
 * arc length so they fall into the letters' real dips. Never closer than `gap`.
 */
export function seatsOn(track: Track, count: number, margin: number, snap: number, gap: number): number[] {
  const from = Math.min(track.length / 2, margin);
  const to = Math.max(from, track.length - margin);
  const seats: number[] = [];
  for (let i = 0; i < count; i++) {
    const base = count === 1 ? (from + to) / 2 : from + ((to - from) * i) / (count - 1);
    let best = base;
    let bestY = -Infinity;
    for (let s = Math.max(from, base - snap); s <= Math.min(to, base + snap); s += track.step) {
      const y = pointAt(track, s).y;
      // Lowest = largest y; prefer the base on ties (within 0.5px).
      if (y > bestY + 0.5 || (Math.abs(y - bestY) <= 0.5 && Math.abs(s - base) < Math.abs(best - base))) {
        bestY = y;
        best = s;
      }
    }
    const prev = seats[seats.length - 1];
    seats.push(prev === undefined ? best : Math.max(best, prev + gap));
  }
  // Pushed past the end by the gap rule: pull back from the end, keeping the gap.
  for (let i = seats.length - 1; i >= 0; i--) {
    const limit = i === seats.length - 1 ? to : seats[i + 1] - gap;
    if (seats[i] > limit) seats[i] = limit;
  }
  return seats;
}
