/**
 * Rain on a window pane: the drop simulation. It paints a "water map" on a 2D
 * canvas that the GL pass reads per pixel:
 *   R, G = the drop surface normal (0.5 = flat), B = the drop's radius
 *   (over maxR), A = coverage.
 * plus a low-resolution "wipe map" (white where a sliding drop has cleared
 * the fog; it fogs over again slowly).
 *
 * Three populations, as on real glass:
 *   - beads: many tiny static droplets, accumulated on their own canvas;
 *   - drops: larger ones that sit still, grow when others hit them and, past
 *     a size, slide down in stop-go steps, swallowing what is in their path
 *     and leaving a cleared trail dotted with small droplets.
 *
 * The approach (normal-map sprites on a 2D canvas, refraction in a shader)
 * follows the technique described in Lucas Bebber's Codrops article "Rain &
 * Water Effect Experiments" (2015,
 * https://tympanus.net/codrops/2015/11/04/rain-water-effect-experiments/).
 * This is an independent implementation; no code is copied from it.
 */

import { rng } from "./gl";

const SPRITE = 64;
const BUCKETS = 8;
const SHAPES = 6;

export interface RainRegion {
  /** 0..1, how much glass effect at a point (css px). Rain only spawns where it is > 0. */
  weight(x: number, y: number): number;
  /** Bounding box of weight > 0, css px. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

interface Drop {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  target: number;
  stickT: number;
  moving: boolean;
  trailY: number;
  dead: boolean;
  /** Shape column and footprint (width, height multipliers). */
  shape: number;
  ax: number;
  ay: number;
}

export interface RainSim {
  readonly map: HTMLCanvasElement;
  readonly wipe: HTMLCanvasElement;
  readonly maxR: number;
  /** `size` multiplies drop sizes; `amount` (default 1) multiplies drop and bead counts. */
  resize(cssW: number, cssH: number, mapScale: number, region: RainRegion, size: number, amount?: number): void;
  step(dt: number): void;
  render(): void;
}

/**
 * Normal-map sprites: one row per radius bucket (B channel), one column per
 * shape. Real drops are not circles: each shape gets a few low harmonics on
 * its outline and a heavier, longer lower half (gravity). The normal is
 * -h * grad(h) of the drop's height field, which is (x, y) for a perfect
 * hemisphere, so the refraction stays a lens.
 */
function makeSprites(seed: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = SPRITE * SHAPES;
  c.height = SPRITE * BUCKETS;
  const g = c.getContext("2d");
  if (!g) return c;
  const rand = rng(seed ^ 0x5bd1e995);
  const img = g.createImageData(c.width, c.height);
  const half = SPRITE / 2;
  const R = half - 1.5;
  for (let v = 0; v < SHAPES; v++) {
    const a2 = v === 0 ? 0 : 0.03 + rand() * 0.05;
    const a3 = v === 0 ? 0 : 0.02 + rand() * 0.04;
    const p2 = rand() * Math.PI * 2;
    const p3 = rand() * Math.PI * 2;
    const sag = v === 0 ? 0.04 : 0.06 + rand() * 0.08;
    const norm = 1 + a2 + a3 + sag;
    const rad = (t: number) => (1 + a2 * Math.cos(2 * t + p2) + a3 * Math.cos(3 * t + p3) + sag * Math.max(0, Math.sin(t))) / norm;
    const height = (x: number, y: number) => {
      const d = Math.sqrt(x * x + y * y);
      const q = d / rad(Math.atan2(y, x));
      return q >= 1 ? 0 : Math.sqrt(1 - q * q);
    };
    const e = 0.5 / R;
    for (let b = 0; b < BUCKETS; b++) {
      const blue = Math.round(((b + 0.5) / BUCKETS) * 255);
      for (let y = 0; y < SPRITE; y++)
        for (let x = 0; x < SPRITE; x++) {
          const px = (x + 0.5 - half) / R;
          const py = (y + 0.5 - half) / R;
          const hh = height(px, py);
          const o = ((b * SPRITE + y) * c.width + v * SPRITE + x) * 4;
          if (hh <= 0) continue;
          let nx = (-(height(px + e, py) - height(px - e, py)) / (2 * e)) * hh;
          let ny = (-(height(px, py + e) - height(px, py - e)) / (2 * e)) * hh;
          const nl = Math.sqrt(nx * nx + ny * ny);
          if (nl > 1) {
            nx /= nl;
            ny /= nl;
          }
          // Coverage: soft over the last ~1.5 sprite px of the rim.
          const q = 1 - hh * hh;
          const cover = Math.max(0, Math.min(1, ((1 - Math.sqrt(q)) * R) / 1.5));
          img.data[o] = Math.round((0.5 + 0.5 * nx) * 255);
          img.data[o + 1] = Math.round((0.5 + 0.5 * ny) * 255);
          img.data[o + 2] = blue;
          img.data[o + 3] = Math.round(cover * 255);
        }
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function createRainSim(seed: number): RainSim {
  const rand = rng(seed);
  const sprites = makeSprites(seed);
  const map = document.createElement("canvas");
  const beads = document.createElement("canvas");
  const wipe = document.createElement("canvas");
  const mg = map.getContext("2d");
  const bg = beads.getContext("2d");
  const wg = wipe.getContext("2d");
  const fog = document.createElement("canvas");
  const fg = fog.getContext("2d");
  if (!mg || !bg || !wg || !fg) throw new Error("2d context unavailable");

  const maxR = 28; // css px, the B channel's full scale
  const wipeScale = 0.25;
  let w = 1;
  let h = 1;
  let s = 1; // map px per css px
  let k = 1; // size multiplier (smaller on phones)
  let region: RainRegion = { weight: () => 0, x0: 0, y0: 0, x1: 0, y1: 0 };
  let drops: Drop[] = [];
  let maxDrops = 60;
  let beadRate = 0;
  let dropRate = 0;
  let beadCarry = 0;
  let dropCarry = 0;
  let wipeFadeT = 0;

  const pick = (): [number, number] | null => {
    for (let i = 0; i < 12; i++) {
      const x = region.x0 + rand() * (region.x1 - region.x0);
      const y = region.y0 + rand() * (region.y1 - region.y0);
      if (rand() < region.weight(x, y)) return [x, y];
    }
    return null;
  };

  const sprite = (g: CanvasRenderingContext2D, x: number, y: number, r: number, shape = 0, ax = 1, ay = 1) => {
    const b = Math.max(0, Math.min(BUCKETS - 1, Math.round((r / maxR) * BUCKETS - 0.5)));
    const rw = r * s * ax;
    const rh = r * s * ay;
    // Anchored near the bottom: a stretched drop grows a tail upward.
    g.drawImage(sprites, shape * SPRITE, b * SPRITE, SPRITE, SPRITE, x * s - rw, y * s - rh * 2 + r * s, rw * 2, rh * 2);
  };

  const addBead = () => {
    const p = pick();
    if (!p) return;
    const r = (0.4 + Math.pow(rand(), 2.6) * 3.2) * k;
    sprite(bg, p[0], p[1], r, Math.floor(rand() * SHAPES), 0.9 + rand() * 0.15, 0.95 + rand() * 0.2);
  };

  const newDrop = (x: number, y: number, r: number): Drop => ({
    x, y, r, vy: 0, vx: 0, target: 0, stickT: 0, moving: false, trailY: y, dead: false,
    shape: Math.floor(rand() * SHAPES),
    ax: 0.84 + rand() * 0.18,
    ay: 1 + Math.pow(rand(), 2) * 0.3,
  });

  const addDrop = (initial: boolean) => {
    if (drops.length >= maxDrops) return;
    const p = pick();
    if (!p) return;
    const r = (1.8 + Math.pow(rand(), 1.35) * (initial ? 14 : 9)) * k;
    // A new drop landing on an old one feeds it: drops grow until they slide.
    for (const d of drops) {
      const dx = d.x - p[0];
      const dy = d.y - p[1];
      if (!d.dead && dx * dx + dy * dy < (d.r + r) * (d.r + r) * 0.6) {
        d.r = Math.min(maxR * 0.95, Math.sqrt(d.r * d.r + r * r));
        return;
      }
    }
    drops.push(newDrop(p[0], p[1], r));
  };

  const clearAt = (x: number, y: number, r: number) => {
    // Swallow the beads under the drop.
    bg.globalCompositeOperation = "destination-out";
    bg.beginPath();
    bg.ellipse(x * s, y * s, r * s * 0.95, r * s * 1.05, 0, 0, Math.PI * 2);
    bg.fill();
    bg.globalCompositeOperation = "source-over";
    // Wipe the fog.
    const rr = r * 1.5 * wipeScale;
    const grd = wg.createRadialGradient(x * wipeScale, y * wipeScale, 0, x * wipeScale, y * wipeScale, rr);
    grd.addColorStop(0, "rgba(255,255,255,0.75)");
    grd.addColorStop(0.55, "rgba(255,255,255,0.4)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    wg.fillStyle = grd;
    wg.fillRect(x * wipeScale - rr, y * wipeScale - rr, rr * 2, rr * 2);
  };

  const slideAt = 13; // css px radius (times k) past which a drop can slide

  const stepDrop = (d: Drop, dt: number) => {
    if (!d.moving) {
      const over = d.r / k - slideAt;
      if (over > 0 && rand() < dt * (0.2 + over * 0.4)) {
        d.moving = true;
        d.trailY = d.y;
        d.target = (28 + d.r * 7) * (0.6 + rand() * 0.6);
      } else return;
    }
    // Stop-go: glass friction catches the drop now and then.
    d.stickT -= dt;
    if (d.stickT <= 0) {
      const stick = rand() < 0.35;
      d.target = stick ? 2 + rand() * 6 : (30 + d.r * 7) * (0.6 + rand() * 0.7);
      d.stickT = stick ? 0.15 + rand() * 0.5 : 0.3 + rand() * 1.4;
    }
    d.vy += (d.target - d.vy) * Math.min(1, dt * 6);
    d.vx += ((rand() - 0.5) * 30 - d.vx * 2) * dt;
    d.vx = Math.max(-12, Math.min(12, d.vx));
    d.y += d.vy * dt;
    d.x += d.vx * dt * (d.vy / 60);
    clearAt(d.x, d.y, d.r);
    // Leave droplets behind.
    const gap = d.r * (0.9 + rand() * 1.6);
    if (d.y - d.trailY > gap) {
      d.trailY = d.y;
      const tr = d.r * (0.22 + rand() * 0.22);
      if (rand() < 0.8) drops.push(newDrop(d.x + (rand() - 0.5) * d.r * 0.3, d.y - d.r * (1.1 + rand() * 0.4), tr));
      d.r = Math.sqrt(Math.max(0, d.r * d.r - tr * tr * 0.55));
    }
    d.r -= dt * 0.15 * k;
    if (d.r < slideAt * k * 0.55) d.moving = false;
    if (d.y - d.r > h + 10 || d.r < 0.8) d.dead = true;
  };

  /** A heavy drop that has just let go near the top of the pane. */
  const runner = (): Drop | null => {
    const p = pick();
    if (!p) return null;
    const d = newDrop(p[0], region.y0 + (p[1] - region.y0) * 0.25, (10 + rand() * 6) * k);
    d.moving = true;
    d.target = 60 + rand() * 60;
    return d;
  };
  let runnerT = 1.5;

  const collide = () => {
    // Small n (< ~150): the plain O(n^2) pass is cheaper than a grid.
    for (let i = 0; i < drops.length; i++) {
      const a = drops[i];
      if (a.dead || !a.moving) continue;
      for (let j = 0; j < drops.length; j++) {
        if (i === j) continue;
        const b = drops[j];
        if (b.dead) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const lim = (a.r + b.r) * 0.75;
        if (dx * dx + dy * dy > lim * lim) continue;
        // Trail droplets just behind the drop are not swallowed.
        if (dy < -a.r * 0.6) continue;
        const r = Math.min(maxR * 0.95, Math.sqrt(a.r * a.r + b.r * b.r * 0.9));
        a.r = r;
        a.vy *= 0.8;
        b.dead = true;
      }
    }
  };

  return {
    map,
    wipe,
    maxR,
    resize(cssW, cssH, mapScale, reg, size, amount = 1) {
      const first = w === 1 && h === 1;
      w = cssW;
      h = cssH;
      s = mapScale;
      k = size;
      region = reg;
      const mw = Math.max(2, Math.round(w * s));
      const mh = Math.max(2, Math.round(h * s));
      if (map.width !== mw || map.height !== mh) {
        map.width = mw;
        map.height = mh;
        beads.width = mw;
        beads.height = mh;
        wipe.width = Math.max(2, Math.round(w * wipeScale));
        wipe.height = Math.max(2, Math.round(h * wipeScale));
        fog.width = wipe.width;
        fog.height = wipe.height;
        drops = [];
      }
      const area = Math.max(0, (reg.x1 - reg.x0) * (reg.y1 - reg.y0));
      const unit = (area / (900 * 540)) / (k * k);
      const more = Number.isFinite(amount) && amount > 0 ? amount : 1;
      maxDrops = Math.round(Math.min(230, Math.max(24, 190 * unit)) * more);
      beadRate = 80 * unit * more;
      dropRate = 2.2 * unit * more;
      if (first || drops.length === 0) {
        bg.clearRect(0, 0, mw, mh);
        wg.fillStyle = "#000";
        wg.fillRect(0, 0, wipe.width, wipe.height);
        // Fog is uneven: some patches of the pane are clearer than others.
        fg.clearRect(0, 0, fog.width, fog.height);
        fg.fillStyle = "#000";
        fg.fillRect(0, 0, fog.width, fog.height);
        fg.globalCompositeOperation = "lighter";
        for (let i = 0; i < 12; i++) {
          const cx = rand() * wipe.width;
          const cy = rand() * wipe.height;
          const rr = (0.06 + rand() * 0.14) * Math.max(wipe.width, wipe.height);
          const grd = wg.createRadialGradient(cx, cy, 0, cx, cy, rr);
          grd.addColorStop(0, `rgba(255,255,255,${(0.05 + rand() * 0.12).toFixed(3)})`);
          grd.addColorStop(1, "rgba(255,255,255,0)");
          fg.fillStyle = grd;
          fg.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
        }
        fg.globalCompositeOperation = "source-over";
        wg.drawImage(fog, 0, 0);
        for (let i = 0, n = Math.round(1700 * unit * more); i < n; i++) addBead();
        for (let i = 0, n = Math.round(maxDrops * 0.8); i < n; i++) addDrop(true);
        // Some old trails, so the first (or only) frame already reads as rain.
        for (let i = 0; i < Math.max(2, Math.round(5 * unit)); i++) {
          const d = runner();
          if (!d) continue;
          for (let t = 0, n = 30 + rand() * 120; t < n && !d.dead; t++) stepDrop(d, 1 / 30);
          if (!d.dead) drops.push(d);
        }
      }
    },
    step(dt) {
      beadCarry += beadRate * dt;
      while (beadCarry >= 1) {
        addBead();
        beadCarry -= 1;
      }
      dropCarry += dropRate * dt;
      while (dropCarry >= 1) {
        addDrop(false);
        dropCarry -= 1;
      }
      runnerT -= dt;
      if (runnerT <= 0) {
        const d = runner();
        if (d) drops.push(d);
        runnerT = (2.5 + rand() * 4) / Math.max(0.5, Math.min(2, Math.sqrt(beadRate / 80)));
      }
      const n = drops.length;
      for (let i = 0; i < n; i++) stepDrop(drops[i], dt);
      collide();
      drops = drops.filter((d) => !d.dead);
      // Fog creeps back over cleared trails (in coarse steps: 8-bit canvases
      // can't fade by tiny amounts).
      wipeFadeT += dt;
      if (wipeFadeT > 0.4) {
        // Old beads evaporate (alpha only, the normals survive), so the pane
        // settles at a steady density instead of filling up.
        bg.globalCompositeOperation = "destination-out";
        bg.fillStyle = "rgba(0,0,0,0.016)";
        bg.fillRect(0, 0, beads.width, beads.height);
        bg.globalCompositeOperation = "source-over";
        wipeFadeT = 0;
        wg.fillStyle = "rgba(0,0,0,0.045)";
        wg.fillRect(0, 0, wipe.width, wipe.height);
        // ...but never below the pane's own uneven fog.
        wg.globalCompositeOperation = "lighten";
        wg.drawImage(fog, 0, 0);
        wg.globalCompositeOperation = "source-over";
      }
    },
    render() {
      mg.clearRect(0, 0, map.width, map.height);
      mg.drawImage(beads, 0, 0);
      // Big ones last so they sit on top of droplets.
      drops.sort((a, b) => a.r - b.r);
      for (const d of drops) {
        const stretch = d.moving ? 1 + Math.min(0.4, d.vy / 220) : 1;
        sprite(mg, d.x, d.y, d.r, d.shape, d.moving ? d.ax * 0.92 : d.ax, d.ay * stretch);
      }
    },
  };
}
