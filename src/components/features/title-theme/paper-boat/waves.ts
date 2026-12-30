/** The water's surface as a small grid of heights (px): rings, wakes and splashes run over it, turn back at the letters and lift the boats. Pure. */

export interface Pool {
  /** World place of the first cell, and px between cells. */
  x0: number;
  d0: number;
  cell: number;
  nx: number;
  nd: number;
  h: Float32Array;
  v: Float32Array;
  /** 0 where a letter stands. */
  open: Uint8Array;
  /** Rough size of what still moves; under CALM the grid can sleep. */
  stir: number;
  /** Steps so far: tells the renderer whether there is anything new to send. */
  turn: number;
}
export const CALM = 0.03;

export function createPool(box: { x0: number; x1: number; d0: number; d1: number }, most = 9000): Pool {
  const [w, t] = [box.x1 - box.x0, box.d1 - box.d0];
  const cell = Math.max(6, Math.sqrt((w * t) / most));
  const nx = Math.ceil(w / cell) + 1;
  const nd = Math.ceil(t / cell) + 1;
  return { x0: box.x0, d0: box.d0, cell, nx, nd, h: new Float32Array(nx * nd), v: new Float32Array(nx * nd), open: new Uint8Array(nx * nd).fill(1), stir: 0, turn: 0 };
}

export function standIn(p: Pool, legs: readonly { x: number; r: number }[]): void {
  p.open.fill(1);
  for (const leg of legs)
    for (let j = 0; j < p.nd; j++)
      for (let i = 0; i < p.nx; i++) if (Math.hypot(p.x0 + i * p.cell - leg.x, p.d0 + j * p.cell) < leg.r + p.cell * 0.5) p.open[j * p.nx + i] = 0;
}

/** Pushes the surface up (or down) by about `amount` px/s in a soft spot of radius `r`. */
export function press(p: Pool, x: number, d: number, r: number, amount: number): void {
  const [ci, cj, cr] = [(x - p.x0) / p.cell, (d - p.d0) / p.cell, Math.max(1, r / p.cell)];
  const reach = Math.ceil(cr * 2);
  const [i0, i1] = [Math.max(1, Math.floor(ci - reach)), Math.min(p.nx - 2, Math.ceil(ci + reach))];
  const [j0, j1] = [Math.max(1, Math.floor(cj - reach)), Math.min(p.nd - 2, Math.ceil(cj + reach))];
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const q = ((i - ci) ** 2 + (j - cj) ** 2) / (cr * cr);
      if (q < 4) p.v[j * p.nx + i] += amount * Math.exp(-q);
    }
  p.stir = Math.max(p.stir, Math.abs(amount) * 0.02);
}

/** One step of `dt` (1/30 s): `speed` = how fast rings spread, `drift` = the current that carries them (px/s). */
export function stepPool(p: Pool, dt: number, speed: number, drift: number): void {
  const { nx, nd, h, v, open } = p;
  const c = Math.min(0.45, ((speed * dt) / p.cell) ** 2);
  const stiff = c / dt;
  const carry = Math.min(0.5, (drift * dt) / p.cell);
  const keep = Math.exp(-1.15 * dt);
  let most = 0;
  for (let j = 1; j < nd - 1; j++) {
    const edgeD = Math.min(j, nd - 1 - j);
    for (let i = 1, k = j * nx + 1; i < nx - 1; i++, k++) {
      if (!open[k]) continue;
      const here = h[k];
      const l = open[k - 1] ? h[k - 1] : here;
      const r = open[k + 1] ? h[k + 1] : here;
      const u = open[k - nx] ? h[k - nx] : here;
      const b = open[k + nx] ? h[k + nx] : here;
      const edge = Math.min(edgeD, i, nx - 1 - i);
      v[k] = (v[k] + stiff * (l + r + u + b - 4 * here) - carry * (v[k] - v[k - 1])) * (edge < 5 ? keep * (0.72 + edge * 0.056) : keep);
    }
  }
  for (let j = 1; j < nd - 1; j++)
    for (let i = nx - 2, k = j * nx + nx - 2; i > 0; i--, k--) {
      if (!open[k]) continue;
      const next = (h[k] - carry * (h[k] - h[k - 1]) + v[k] * dt) * 0.9985;
      h[k] = next;
      const size = next < 0 ? -next : next;
      if (size > most) most = size;
    }
  p.stir = most;
  p.turn++;
}

export function heightAt(p: Pool, x: number, d: number): number {
  const fx = (x - p.x0) / p.cell;
  const fd = (d - p.d0) / p.cell;
  if (fx < 0 || fd < 0 || fx >= p.nx - 1 || fd >= p.nd - 1) return 0;
  const [i, j] = [Math.floor(fx), Math.floor(fd)];
  const [a, b] = [fx - i, fd - j];
  const k = j * p.nx + i;
  return (p.h[k] * (1 - a) + p.h[k + 1] * a) * (1 - b) + (p.h[k + p.nx] * (1 - a) + p.h[k + p.nx + 1] * a) * b;
}
