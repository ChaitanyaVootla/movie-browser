/** Smooth curves through a few keys. Between two keys that do not turn back there is no overshoot: what overshoots is a key of its own. */
export type Key = readonly [t: number, v: number, slope?: number];
export interface Track {
  t: number[];
  v: number[];
  s: number[];
}

/** Starts at time 0 with the value and the speed the thing has now, so nothing ever jumps or jerks. */
export function track(v0: number, s0: number, keys: readonly Key[]): Track {
  const t = [0];
  const v = [v0];
  const s = [s0];
  const n = keys.length;
  for (let i = 0; i < n; i++) {
    const [kt, kv, ks] = keys[i];
    if (kt <= t[t.length - 1] + 1e-4) continue;
    let slope = ks;
    if (slope === undefined) {
      slope = 0;
      const next = keys[i + 1];
      if (next) {
        const [h0, h1] = [kt - t[t.length - 1], next[0] - kt];
        const [d0, d1] = [(kv - v[v.length - 1]) / h0, (next[1] - kv) / Math.max(h1, 1e-4)];
        if (d0 * d1 > 0) slope = (3 * (h0 + h1)) / ((2 * h1 + h0) / d0 + (h1 + 2 * h0) / d1);
      }
    }
    t.push(kt);
    v.push(kv);
    s.push(slope);
  }
  return { t, v, s };
}

/** Value and speed at a time; before the first and after the last key it holds. */
export function readTrack(k: Track, time: number, out: [number, number]): void {
  const n = k.t.length - 1;
  if (time >= k.t[n]) {
    out[0] = k.v[n];
    out[1] = k.s[n];
    return;
  }
  let i = 0;
  while (time > k.t[i + 1]) i++;
  const h = k.t[i + 1] - k.t[i];
  const x = Math.max(0, time - k.t[i]) / h;
  const [a, b, m0, m1] = [k.v[i], k.v[i + 1], k.s[i] * h, k.s[i + 1] * h];
  const [x2, x3] = [x * x, x * x * x];
  out[0] = (2 * x3 - 3 * x2 + 1) * a + (x3 - 2 * x2 + x) * m0 + (3 * x2 - 2 * x3) * b + (x3 - x2) * m1;
  out[1] = ((6 * x2 - 6 * x) * a + (3 * x2 - 4 * x + 1) * m0 + (6 * x - 6 * x2) * b + (3 * x2 - 2 * x) * m1) / h;
}
