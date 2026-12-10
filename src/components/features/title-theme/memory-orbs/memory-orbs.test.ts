import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { orbScene } from "./layout";
import { driveProfile, dropOrb, layoutWorld, nudge, orbAt, scrollKick, settle, startRoll, stepWorld, takenSeats, type OrbWorld } from "./motion";
import { ORBS_DEFAULTS, parseOrbsParams } from "./params";
import { arcAtX, buildTrack, centrePath, fitOrbs, flatTrack, inkSpan, pointAt, seatsOn } from "./track";

/** Two "letters" with flat tops: a tall one (y 20) then a lower one (y 50), a 4px gap between. */
function stepTops(): Float32Array {
  const t = new Float32Array(200).fill(Infinity);
  for (let x = 10; x < 80; x++) t[x] = 20;
  for (let x = 84; x < 190; x++) t[x] = 50;
  return t;
}

function run(w: OrbWorld, seconds: number): void {
  for (let i = 0; i < seconds * 60; i++) stepWorld(w, 1 / 60);
}

describe("params", () => {
  it("defaults, clamps and ignores junk", () => {
    expect(parseOrbsParams(undefined)).toEqual(ORBS_DEFAULTS);
    expect(parseOrbsParams({ count: 99, phoneCount: "3", size: "x", every: 1 })).toEqual({ count: 7, phoneCount: 3, size: 1, every: 4 });
  });
});

describe("track", () => {
  it("bridges gaps narrower than the ball and keeps the pocket at a step", () => {
    const path = centrePath(stepTops(), 10);
    // On the flats the centre is one radius above the letter.
    expect(path[40]).toBeCloseTo(10);
    expect(path[150]).toBeCloseTo(40);
    // Over the 4px gap the ball is held by the tall letter's corner, not dropped in.
    expect(path[82]).toBeLessThan(20);
    // Nothing holds it far from any letter.
    expect(Number.isNaN(path[0])).toBe(false);
    expect(inkSpan(stepTops())).toEqual({ first: 10, last: 189 });
  });

  it("is resampled by arc length, so a drop counts its real distance", () => {
    const path = centrePath(stepTops(), 10);
    const track = buildTrack(path, 100, 10, 189);
    expect(track).not.toBeNull();
    if (!track) return;
    expect(track.length).toBeGreaterThan(179 + 15);
    const a = pointAt(track, 0);
    expect(a.x).toBeCloseTo(110);
    expect(Math.abs(pointAt(track, track.length).x - 289)).toBeLessThan(1);
    expect(arcAtX(track, 110)).toBe(0);
    expect(arcAtX(track, 1e6)).toBe(track.length);
  });

  it("fits fewer orbs before making them too small", () => {
    expect(fitOrbs(500, 7, 43, 28)).toEqual({ n: 7, d: 43 });
    const short = fitOrbs(223, 7, 43, 33.5);
    expect(short.n).toBe(5);
    expect(short.d).toBeGreaterThanOrEqual(33.5);
  });

  it("spreads seats over the track, slid into dips, never closer than the gap", () => {
    const track = flatTrack(0, 300, 10);
    const seats = seatsOn(track, 6, 10, 8, 40);
    expect(seats).toHaveLength(6);
    expect(seats[0]).toBeCloseTo(10);
    expect(seats[5]).toBeCloseTo(290);
    for (let i = 1; i < seats.length; i++) expect(seats[i] - seats[i - 1]).toBeGreaterThanOrEqual(40);
    // A dip near a seat pulls it in.
    const dipped = buildTrack(Float32Array.from({ length: 301 }, (_, x) => (Math.abs(x - 70) < 3 ? 14 : 10)), 0, 0, 300);
    if (!dipped) throw new Error("no track");
    const s = seatsOn(dipped, 5, 10, 15, 30);
    expect(Math.abs(pointAt(dipped, s[1]).x - 70)).toBeLessThan(3);
  });
});

describe("scene", () => {
  it("rides the letters when readable, the logo box otherwise", () => {
    const tops = stepTops().map((v) => v + 100);
    const desk = orbScene(1440, 540, false, ORBS_DEFAULTS, { left: 50, tops }, null);
    expect(desk?.onLetters).toBe(true);
    expect(desk?.seats).toHaveLength((desk?.n ?? 0) + 1);
    expect(desk?.dropTop).toBeGreaterThan(64);
    const flat = orbScene(1440, 540, false, ORBS_DEFAULTS, null, { left: 48, top: 150, width: 223, height: 180 });
    expect(flat?.onLetters).toBe(false);
    expect(flat?.n).toBeGreaterThanOrEqual(4);
    expect(orbScene(390, 444, true, ORBS_DEFAULTS, null, null)).toBeNull();
  });

  it("phone: every seated orb perches clear of the letters (no ink inside it), a full radius in from the ends", () => {
    // A slanted word: tops rising to the right, as Inside Out's logo, with gaps between letters.
    const t = new Float32Array(140).fill(Infinity);
    for (let x = 0; x < 140; x++) if (x % 28 < 24) t[x] = 300 - x * 0.45;
    const scene = orbScene(390, 476, true, ORBS_DEFAULTS, { left: 13, tops: t }, null);
    if (!scene) throw new Error("no scene");
    expect(scene.onLetters).toBe(true);
    const r = scene.d / 2;
    for (const s of scene.seats) {
      const c = pointAt(scene.track, s);
      for (let k = -Math.ceil(r); k <= Math.ceil(r); k++) {
        const col = Math.round(c.x - 13) + k;
        const top = t[col];
        if (top === undefined || !Number.isFinite(top)) continue;
        // The ink column at this x starts at `top`; the ball's lowest point over it is above that.
        const ballBottom = c.y + Math.sqrt(Math.max(0, r * r - (13 + col - c.x) ** 2));
        expect(ballBottom).toBeLessThanOrEqual(top - 1);
      }
      expect(s).toBeGreaterThanOrEqual(r - 0.5);
      expect(s).toBeLessThanOrEqual(scene.track.length - r + 0.5);
    }
  });
});

describe("motion", () => {
  function world(seed = 3): OrbWorld {
    const track = flatTrack(0, 400, 100);
    const seats = seatsOn(track, 6, 20, 0, 66);
    return layoutWorld(null, track, seats, 64, 5, createRng(seed));
  }

  it("lays out n orbs with one free seat and at least four colours", () => {
    const w = world();
    expect(w.orbs).toHaveLength(5);
    expect(takenSeats(w).size).toBe(5);
    expect(new Set(w.orbs.map((o) => o.emotion)).size).toBeGreaterThanOrEqual(4);
    expect(w.orbs.filter((o) => o.core)).toHaveLength(1);
    expect(settle(w)).toBe(true);
  });

  it("starts gently and arrives at speed", () => {
    expect(driveProfile(0)).toBe(0);
    expect(driveProfile(1)).toBe(1);
    expect(driveProfile(0.1)).toBeLessThan(0.05);
    expect(driveProfile(1) - driveProfile(0.95)).toBeGreaterThan(0.04);
  });

  it("rolls into the free seat, turning with the distance, overshoots and rocks, then rests", () => {
    const w = world();
    const id = startRoll(w, createRng(1));
    const o = w.orbs.find((q) => q.id === id);
    if (!o) throw new Error("no roll");
    const target = w.seats[o.seat];
    const from = o.s;
    const a0 = o.angle;
    let crossings = 0;
    let side = Math.sign(target - o.s);
    let resting = false;
    for (let i = 0; i < 60 * 8 && !resting; i++) {
      stepWorld(w, 1 / 60);
      const now = Math.sign(target - o.s);
      if (now !== 0 && now !== side && Math.abs(target - o.s) > 0.3) {
        crossings++;
        side = now;
      }
      resting = settle(w);
    }
    expect(resting).toBe(true);
    expect(o.s).toBeCloseTo(target);
    expect(Math.abs(o.angle - a0)).toBeGreaterThan((Math.abs(target - from) / w.r) * 0.9);
    expect(crossings).toBeGreaterThanOrEqual(2);
  });

  it("a nudge or a scroll rolls orbs off their seats and they come back", () => {
    const w = world();
    const o = w.orbs[2];
    expect(nudge(w, o.x, o.y, 600, 0)).toBe(true);
    expect(o.v).toBeGreaterThan(0);
    run(w, 8);
    expect(settle(w)).toBe(true);
    scrollKick(w, 40);
    expect(w.orbs.every((q) => q.v < 0)).toBe(true);
    run(w, 8);
    expect(settle(w)).toBe(true);
    for (let i = 1; i < w.orbs.length; i++) expect(Math.abs(w.orbs[i].x - w.orbs[i - 1].x)).toBeGreaterThan(w.d * 0.95);
  });

  it("a drop lands with one bounce, the far orb leaves, and the count holds", () => {
    const w = world();
    const ids = w.orbs.map((o) => o.id);
    const n = dropOrb(w, 30, 0, "fear");
    expect(n).not.toBeNull();
    let maxUp = 0;
    let lastVy = 0;
    let bounces = 0;
    for (let i = 0; i < 60 * 10; i++) {
      stepWorld(w, 1 / 60);
      if (n && n.mode === "fall") {
        if (lastVy > 0 && n.vy < 0) bounces++;
        lastVy = n.vy;
        maxUp = Math.max(maxUp, -n.vy);
      }
    }
    expect(bounces).toBe(1);
    expect(w.orbs).toHaveLength(5);
    // The leaving one was the orb at the far (right) end.
    const rightmost = ids[ids.length - 1];
    expect(w.orbs.some((o) => o.id === rightmost)).toBe(false);
    expect(settle(w)).toBe(true);
    expect(takenSeats(w).size).toBe(5);
  });

  it("a drop on a taken seat makes the orbs roll over, and lands where it was asked", () => {
    const w = world(5);
    const target = w.orbs.find((o) => Math.abs(o.seat - w.seats.length / 2) <= 1 && o.seat > 0);
    if (!target) throw new Error("no orb");
    const x = target.x;
    const n = dropOrb(w, x, 0, "joy");
    expect(n?.hold).toBeGreaterThan(0.2);
    run(w, 10);
    expect(settle(w)).toBe(true);
    expect(Math.abs((n?.x ?? 0) - x)).toBeLessThan(w.d * 0.6);
    expect(w.orbs).toHaveLength(5);
  });

  it("finds the orb under the pointer", () => {
    const w = world();
    const o = w.orbs[1];
    expect(orbAt(w, o.x + 5, o.y - 5)?.id).toBe(o.id);
    expect(orbAt(w, o.x, o.y + 500)).toBeNull();
  });

  it("keeps its orbs (colours, blue) when the hero is measured again", () => {
    const w = world();
    w.orbs[0].blue = true;
    const again = layoutWorld(w, w.track, w.seats, w.d, 5, createRng(9));
    expect(again.orbs.map((o) => o.emotion)).toEqual(w.orbs.map((o) => o.emotion));
    expect(again.orbs[0].blue).toBe(true);
  });
});
