import { describe, expect, it, vi } from "vitest";
import { createRng, type Rect } from "../kit";
import { CHARGE, chargeAt, DARK, fuseAt, gloomAt, pause } from "./acts";
import { BREAKS, buildBody, STRIDE } from "./body";
import { MAX_STROKES, newChannel, newStrokes, writeBolt } from "./bolt";
import { book, MOST_RISES, newDesk, stepDesk, type Desk, type Want } from "./flash";
import { hangCable, strandAt } from "./cable";
import { hang } from "./layout";
import { crown, findLetters, haloOf, nearestRim } from "./letters";
import { catchUp, newNap, sleptFor } from "./nap";
import { alongCurve, kick, newRod, NODES, stepRod } from "./rod";
import { spit, stepSparks, type Spark } from "./sparks";

// Long simulations: seconds alone, more with every other test beside them.
vi.setConfig({ testTimeout: 30_000 });

const rect = (left: number, top: number, width: number, height: number): Rect => ({ left, top, width, height });
/** The hero as measured: size, title, the two helmets, the foot of the words' top. */
const ROOMS = {
  1920: { width: 1920, height: 648, phone: false, ink: rect(48, 306, 500, 104), faces: [rect(945, 123, 166, 240), rect(1425, 0, 230, 343)], words: 442 },
  1440: { width: 1440, height: 540, phone: false, ink: rect(48, 198, 500, 104), faces: [rect(637, 102, 138, 200), rect(1027, 0, 192, 286)], words: 334 },
  1024: { width: 1024, height: 461, phone: false, ink: rect(48, 118, 500, 104), faces: [rect(340, 88, 118, 170), rect(672, 0, 164, 244)], words: 254 },
  820: { width: 820, height: 708, phone: false, ink: rect(32, 382, 500, 104), faces: [rect(-270, 134, 181, 262), rect(285, 0, 252, 375)], words: 510 },
  390: { width: 390, height: 441, phone: true, ink: rect(65, 187, 260, 54), faces: [rect(65, 42, 55, 80), rect(212, 5, 77, 115)], words: 253 },
} as const;

const bodies = BREAKS.map((br) => {
  const work = buildBody(br);
  let r = work.next();
  while (!r.done) r = work.next();
  return r.value;
});

/** A wide window's hero: 60% of the window high, the picture 16:9 on its right, the title 342 px above its foot. */
function wide(w: number, h: number) {
  const height = h * 0.6;
  const pic = { width: (height * 16) / 9, left: w - (height * 16) / 9 };
  const head = (u: number, v: number, rx: number, ry: number) => rect(pic.left + (u - rx) * pic.width, (v - ry) * height, 2 * rx * pic.width, 2 * ry * height);
  return { width: w, height, phone: false, ink: rect(48, height - 342, 500, 104), faces: [head(0.236, 0.375, 0.072, 0.185), head(0.67, 0.264, 0.1, 0.265)], words: height - 206 };
}

/** How deep a point is inside a box (px, 0 outside). */
const within = (p: { x: number; y: number }, b: Rect) => Math.max(0, Math.min(p.x - b.left, b.left + b.width - p.x, p.y - b.top, b.top + b.height - p.y));

function check(name: string, room: (typeof ROOMS)[keyof typeof ROOMS] | ReturnType<typeof wide>) {
  const all = hang({ ...room, size: 1 });
  expect(all.length).toBeGreaterThanOrEqual(2);
  // A head behind the title is already covered by the title.
  const heads = room.faces.filter((f) => f.left + f.width > 0);
  for (const spec of all) {
    const c = hangCable(spec);
    c.tips = bodies[spec.body].tips;
    const { p } = alongCurve(spec.curve, 40);
    for (let i = 0; i < 40; i++) {
      const at = { x: p[i * 2], y: p[i * 2 + 1] };
      if (at.y < 0) continue;
      expect(at.x, name).toBeGreaterThan(0);
      expect(at.x, name).toBeLessThan(room.width);
      for (const f of [...heads, room.ink]) {
        const [dx, dy] = [Math.max(f.left - at.x, 0, at.x - f.left - f.width), Math.max(f.top - at.y, 0, at.y - f.top - f.height)];
        expect(Math.hypot(dx, dy), `${name}: ${Math.round(at.x)},${Math.round(at.y)}`).toBeGreaterThan(spec.d * 0.35);
      }
    }
    for (let i = 0; i < c.tips.length / 4; i++) {
      const q = strandAt(c, i);
      expect(q.y, name).toBeLessThan(room.words);
      for (const f of heads) expect(within(q, f), `${name}: strand at ${Math.round(q.x)},${Math.round(q.y)} on a head`).toBeLessThan(f.width * 0.08);
    }
  }
}

describe("where they hang", () => {
  for (const [name, room] of Object.entries(ROOMS)) it(`stays off the heads, the title and the words at ${name}`, () => check(name, room));
  it("does so in every wide window between those", () => {
    const bad: string[] = [];
    for (let w = 1024; w <= 2560; w += 32)
      for (const h of [720, 768, 800, 864, 900, 1000, 1080, 1200, 1440]) {
        if (w / h < 1.2 || w / h > 2.4) continue;
        try {
          check(`${w}x${h}`, wide(w, h));
        } catch (error: unknown) {
          bad.push(error instanceof Error ? error.message.split("\n")[0] : String(error));
        }
      }
    expect(bad.join("\n")).toBe("");
  }, 30_000); // A long simulation: seconds alone, more with every other test beside it.
});

describe("the rod", () => {
  const curve = hang({ ...ROOMS[1440], size: 1 })[0].curve;
  it("hangs still in the curve it was given", () => {
    const rod = newRod(curve);
    const was = Float64Array.from(rod.p);
    for (let i = 0; i < 180; i++) stepRod(rod, 1 / 60);
    for (let i = 0; i < NODES * 2; i++) expect(Math.abs(rod.p[i] - was[i])).toBeLessThan(1.5);
  });
  it("swings slowly after a kick, keeps its length and comes back", () => {
    const rod = newRod(curve);
    const end = NODES * 2 - 2;
    const x0 = rod.p[end];
    kick(rod, 420, -80);
    let far = 0;
    let turns = 0;
    let side = 1;
    for (let i = 0; i < 120; i++) {
      stepRod(rod, 1 / 60);
      const dx = rod.p[end] - x0;
      far = Math.max(far, Math.abs(dx));
      if (Math.abs(dx) > 1 && Math.sign(dx) !== side) [side, turns] = [Math.sign(dx), turns + 1];
      for (let k = 1; k < NODES; k++) expect(Math.hypot(rod.p[k * 2] - rod.p[k * 2 - 2], rod.p[k * 2 + 1] - rod.p[k * 2 - 1]) / rod.seg).toBeCloseTo(1, 1);
    }
    expect(far).toBeGreaterThan(18);
    expect(far).toBeLessThan(160);
    expect(turns).toBeLessThan(8);
    let i = 0;
    while (stepRod(rod, 1 / 60) && i < 900) i++;
    expect(i).toBeLessThan(900);
    expect(Math.abs(rod.p[end] - x0)).toBeLessThan(3);
  });
  it("follows the hand, gives out more cable when pulled and never blows up", () => {
    const rod = newRod(curve);
    rod.held = { node: NODES - 1, x: 300, y: 420 };
    for (let i = 0; i < 90; i++) stepRod(rod, 1 / 60);
    expect(rod.fed).toBeGreaterThan(20);
    expect(Math.hypot(rod.p[NODES * 2 - 2] - 300, rod.p[NODES * 2 - 1] - 420)).toBeLessThan(90);
    rod.held = null;
    for (let i = 0; i < 600; i++) stepRod(rod, 1 / 60);
    expect(rod.p.every(Number.isFinite)).toBe(true);
    expect(rod.fed).toBeLessThan(1);
  });
});

describe("the light desk", () => {
  const FRAME = 1 / 60;
  /** Points all over a phone's hero. */
  const spots = Array.from({ length: 60 }, (_, i) => ({ x: 20 + (i % 10) * 39, y: 30 + Math.floor(i / 10) * 72 }));
  const falls = (p: { x: number; y: number }, w: Want, soft: number) => (w.w * soft) / ((p.x - w.x) ** 2 + (p.y - w.y) ** 2 + soft);
  /** What each point gets: the light on the picture and that on the metal, dimmed by the dark, and the title's charge. */
  const field = (d: Desk) => {
    const seen = (1 - d.gloom) ** 2.2;
    return [
      ...spots.map((p) => seen * (0.2 + d.pools.reduce((sum, q) => sum + q.share * falls(p, q, 26000), 0))),
      ...spots.map((p) => seen * d.pools.reduce((sum, q) => sum + falls(p, q, 5200), 0)),
      ...spots.map((p) => d.pools.reduce((sum, q) => sum + falls(p, { ...q, ...q.land, w: q.w * q.flare * q.spot }, 900), 0)),
      d.charge,
    ];
  };
  /** The most flashes any one point sees in a second: a rise of `step` from its lowest, then it must fall that much before the next. */
  const worst = (frames: number[][], step: number) => {
    let most = 0;
    for (let k = 0; k < frames[0].length; k++) {
      const at: number[] = [];
      let [low, high, armed] = [frames[0][k], frames[0][k], true];
      frames.forEach((f, i) => {
        const v = f[k];
        if (armed) {
          low = Math.min(low, v);
          if (v > low + step) [armed, high] = [(at.push(i * FRAME), false), v];
        } else {
          high = Math.max(high, v);
          if (v < high - step) [armed, low] = [true, v];
        }
      });
      for (const t of at) most = Math.max(most, at.filter((q) => q >= t && q < t + 1).length);
    }
    return most;
  };

  /** Clicks ten times a second at the title, while an end at a letter breaks and makes contact all the time, and fuse after fuse goes. */
  function storm(seed: number) {
    const rng = createRng(seed);
    const d = newDesk();
    const live: (Want & { until: number })[] = [];
    const [lit, raw]: number[][][] = [[], []];
    const given: number[] = [];
    let stray = 0;
    let [charging, fuse] = [false, -9];
    for (let i = 0; i < 60 * 14; i++) {
      const now = i * FRAME;
      const add = (x: number, y: number, w: number, life: number) => live.push({ x, y, w, land: { x: x - 10, y: y + 30 }, flare: rng() * 2, until: now + life });
      if (i % 6 === 0) for (let k = 0; k < 3; k++) add(rng() * 390, rng() * 440, 0.3 + 0.7 * rng(), 0.04 + 0.5 * rng() ** 3);
      if (rng() < 0.2) add(200 + 60 * Math.sin(now * 6), 190, 0.4 + 0.6 * rng(), 0.03 + 0.1 * rng());
      if (rng() < 0.01) book(d, now + rng());
      if (rng() < 0.02) charging = !charging;
      if (now - fuse > 3 && rng() < 0.01) fuse = now;
      const wants = live.filter((w) => w.until > now).sort((p, q) => q.w - p.w);
      const before = d.back;
      stepDesk(d, wants, charging, gloomAt(now - fuse), now, FRAME);
      if (d.rises.at(-1) === now && !before) given.push(now);
      lit.push(field(d));
      // Light that goes up without having been given a rise (the charge fills for a quarter of a second in its own).
      const allowed = now < d.risingUntil + FRAME || before || d.back;
      if (!allowed && i) stray = Math.max(stray, ...lit[i].slice(0, -1).map((v, k) => v - lit[i - 1][k]));
      raw.push(field({ ...newDesk(), pools: wants.slice(0, 3).map((w) => ({ ...w, goal: 0, share: 1, fed: 0, spot: 1 })), gloom: gloomAt(now - fuse), charge: charging ? 1 : 0 }));
    }
    return { lit, raw, given, stray };
  }

  it("lets light rise at most twice in any second, whatever comes in", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const { lit, raw, given, stray } = storm(seed);
      expect(worst(raw, 0.04), "the storm is one").toBeGreaterThan(4);
      expect(given.length, "it does light up").toBeGreaterThan(8);
      expect(worst(lit, 0.04), `seed ${seed}`).toBeLessThanOrEqual(MOST_RISES);
      for (const t of given) expect(given.filter((q) => q >= t && q < t + 1).length).toBeLessThanOrEqual(MOST_RISES);
      expect(stray, `seed ${seed}: light that nobody allowed`).toBeLessThan(1e-9);
    }
  });
  it("holds a steady glow while an end stays at a letter", () => {
    const rng = createRng(2);
    const d = newDesk();
    const lit: number[][] = [];
    for (let i = 0; i < 300; i++) {
      const wants = i % 9 < 7 ? [{ x: 200, y: 150, w: 0.75 + 0.2 * rng(), land: { x: 200, y: 190 }, flare: 1 }] : [];
      stepDesk(d, wants, false, 0, i * FRAME, FRAME);
      lit.push(field(d));
    }
    expect(d.rises.length === 0 && worst(lit, 0.04) === 1).toBe(true);
    expect(d.pools.some((p) => p.w > 0.4)).toBe(true);
  });
  it("keeps the booked rise for the fuse, and the dark falls and lifts once", () => {
    const d = newDesk();
    const n = 8;
    const bang = fuseAt(n);
    for (const u of [CHARGE.start, bang, bang + DARK.black]) book(d, u);
    const [lit, title]: [number[][], number[]] = [[], []];
    let atBang = 0;
    for (let i = 0; i < 240; i++) {
      const u = i * FRAME;
      // Crackling from quick clicks all through it.
      const wants: Want[] = [{ x: 60, y: 120, w: 0.3, land: { x: 60, y: 120 }, flare: 0.1 }];
      if (u > bang && u < bang + 0.21) wants.unshift({ x: 320, y: 200, w: 1, land: { x: 300, y: 200 }, flare: 0.5 });
      stepDesk(d, wants, u > CHARGE.start && u < bang + 0.22, gloomAt(u - bang), u, FRAME);
      if (u < bang + 0.15) atBang = Math.max(atBang, ...d.pools.map((p) => p.w));
      lit.push(field(d));
      if (u < bang) title.push(Array.from({ length: n }, (_, k) => chargeAt(u, k, n) * d.charge).reduce((a, b) => a + b, 0));
    }
    expect(atBang).toBeGreaterThan(0.85);
    expect(worst(lit, 0.04)).toBeLessThanOrEqual(MOST_RISES);
    expect(title.every((v, i) => i === 0 || v >= title[i - 1] - 1e-9), "the charge only rises").toBe(true);
    expect(d.gloom).toBe(0);
  });
});

describe("the fuse", () => {
  it("lights letter after letter, and leaves the title dark for less than two seconds", () => {
    const n = 8;
    for (let k = 0; k < n - 1; k++) {
      const u = CHARGE.start + (k + 1) * CHARGE.step;
      expect(chargeAt(u, k, n)).toBeGreaterThan(0.15);
      expect(chargeAt(u, k + 1, n)).toBe(0);
    }
    expect(chargeAt(fuseAt(n) - 0.01, n - 1, n)).toBeGreaterThan(1);
    expect(chargeAt(fuseAt(n) + 0.3, 0, n)).toBe(0);
    // Two seconds after the click the title can be read again.
    expect(gloomAt(2 - fuseAt(n))).toBeLessThan(0.56);
    expect(gloomAt(0)).toBe(0);
    expect(gloomAt(DARK.black - 0.2)).toBeGreaterThan(0.9);
    expect(gloomAt(DARK.end + 0.01)).toBe(0);
    expect(DARK.end).toBeLessThan(2);
  });
  it("comes back in one slow rise", () => {
    for (let u = DARK.black; u < DARK.end; u += 1 / 60) {
      const step = gloomAt(u) - gloomAt(u + 1 / 60);
      expect(step).toBeGreaterThanOrEqual(0);
      expect(step).toBeLessThan(0.025);
    }
  });
});

it("a click after a long sleep starts at its beginning, not seconds in", () => {
  const nap = newNap();
  nap.t = 3;
  nap.since = 10_000;
  catchUp(nap, 18_000);
  const chargedAt = nap.t;
  expect(chargedAt).toBeCloseTo(11);
  // The next frame, 16 ms on, adds only those.
  nap.t += sleptFor(nap, 18_016);
  expect(nap.t - chargedAt).toBeCloseTo(0.016);
  expect(nap.t - chargedAt).toBeLessThan(CHARGE.start);
});

it("waits unevenly", () => {
  const rng = createRng(1);
  const all = Array.from({ length: 200 }, () => pause(4, rng(), rng()));
  expect(Math.min(...all)).toBeGreaterThan(0.4);
  expect(Math.max(...all)).toBeGreaterThan(6);
  expect(Math.max(...all)).toBeLessThan(9);
});

it("never takes the same way twice and keeps its ends", () => {
  const rng = createRng(8);
  const [a, b] = [{ x: 0, y: 0 }, { x: 40, y: 200 }];
  const look = { width: 1, glow: 10, strength: 1, fork: 4 };
  const channel = newChannel(rng);
  const [p, q] = [newStrokes(), newStrokes()];
  const one = writeBolt(p, a, b, channel, rng, look);
  const two = writeBolt(q, a, b, channel, rng, look);
  expect([one[0], one[one.length - 1]]).toEqual([a, b]);
  expect(one.slice(1, -1).some((s, i) => Math.abs(s.x - two[i + 1].x) > 1)).toBe(true);
  expect(p.count).toBeGreaterThan(40);
  expect(p.count).toBeLessThan(MAX_STROKES / 2);
});

describe("the title", () => {
  const [w, h] = [60, 20];
  const alpha = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) alpha[y * w + x] = (x > 2 && x < 18) || (x > 24 && x < 40 && y > 4) ? 255 : 0;
  const letters = findLetters(alpha, w, h, rect(100, 50, 120, 40));
  it("finds its letters, their edges and tops", () => {
    expect(letters.spans).toHaveLength(2);
    expect(letters.spans[0][0]).toBeCloseTo(106);
    expect(nearestRim(letters, 90, 70)?.letter).toBe(0);
    expect(crown(letters, 1, 0.5).y).toBeGreaterThan(crown(letters, 0, 0.5).y);
  });
  it("has a glow that is strong on it and gone at its rim", () => {
    const halo = haloOf(alpha, w, h);
    expect(halo.data[Math.floor(halo.h / 2) * halo.w + Math.floor(halo.w / 2) - 5]).toBeGreaterThan(60);
    expect(halo.data[0]).toBe(0);
  });
});

it("sparks fall, bounce and die", () => {
  const rng = createRng(4);
  const list: Spark[] = [];
  spit(list, rng, 50, 20, 0, 0, 100, 40);
  let hits = 0;
  for (let i = 0; i < 240; i++) {
    stepSparks(list, 1 / 60, () => 100, rng);
    hits += list.filter((s) => s.hits > 0).length;
    expect(list.every((s) => s.y <= 100.01)).toBe(true);
  }
  expect(hits).toBeGreaterThan(0);
  expect(list).toHaveLength(0);
});

it("builds both broken ends within the room for them", () => {
  for (const br of BREAKS) {
    const work = buildBody(br);
    let r = work.next();
    while (!r.done) r = work.next();
    const n = r.value.corners.length / STRIDE;
    expect(n).toBeGreaterThan(8000);
    expect(n).toBeLessThan(24000);
    expect(r.value.index.reduce((a, b) => Math.max(a, b), 0)).toBeLessThan(n);
    expect(r.value.tips.length / 4).toBeGreaterThan(20);
  }
});
