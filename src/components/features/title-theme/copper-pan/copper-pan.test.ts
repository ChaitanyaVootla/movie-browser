import { describe, expect, it } from "vitest";
import { createRng, type Rect } from "../kit";
import { newBlaze, OUT_S, stepBlaze } from "./blaze";
import { project } from "./camera";
import { HAND, panBox, roomFor, stepAside, type Page } from "./layout";
import { COPPER_PAN_DEFAULTS } from "./params";
import { createPile, type Slice } from "./pile";
import { createPlay, type Play } from "./play";
import { REST, RING } from "./poses";
import { nearest, RIM_R, SLICES, STAND } from "./shape";
import { still } from "./solid";
import { held, lasts, wrist, type Hold } from "./wrist";

const rect = (left: number, top: number, width: number, height: number): Rect => ({ left, top, width, height });
/** The hero as measured on the page. */
const PAGES: Record<string, Page> = {
  1920: { width: 1920, height: 648, phone: false, ink: rect(48, 369, 500, 63), words: rect(48, 464, 481, 23), rest: { right: 362, top: 530 }, still: rect(768, 0, 1152, 648) },
  1440: { width: 1440, height: 540, phone: false, ink: rect(48, 261, 500, 63), words: rect(48, 356, 481, 23), rest: { right: 362, top: 422 }, still: rect(480, 0, 960, 540) },
  1280: { width: 1280, height: 432, phone: false, ink: rect(48, 153, 500, 63), words: rect(48, 248, 481, 23), rest: { right: 362, top: 314 }, still: rect(512, 0, 768, 432) },
  1024: { width: 1024, height: 461, phone: false, ink: rect(48, 182, 500, 63), words: rect(48, 277, 481, 23), rest: { right: 362, top: 343 }, still: rect(205, 0, 819, 461) },
  820: { width: 820, height: 708, phone: false, ink: rect(32, 445, 500, 63), words: rect(32, 532, 481, 23), rest: { right: 346, top: 598 }, still: rect(-439, 0, 1259, 708) },
  768: { width: 768, height: 614, phone: false, ink: rect(32, 352, 500, 63), words: rect(32, 439, 481, 23), rest: { right: 346, top: 504 }, still: rect(-324, 0, 1092, 614) },
  390: { width: 390, height: 420, phone: true, ink: rect(65, 187, 260, 33), words: rect(16, 232, 358, 39), rest: { right: 352, top: 306 }, still: rect(0, 0, 390, 219) },
};
const meet = (a: Rect, b: Rect) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;

describe("where it stands", () => {
  it.each(Object.keys(PAGES))("%s: the pan covers no word and no hand, and the title stands on the wood", (name) => {
    const p = PAGES[name];
    const aside = stepAside(p);
    const room = roomFor(p, aside);
    const pan = panBox(room.view);
    expect(pan.left).toBeGreaterThanOrEqual(0);
    expect(pan.left + pan.width).toBeLessThanOrEqual(p.width);
    if (!p.phone) expect(meet(pan, p.ink)).toBe(false);
    if (p.words) expect(meet(pan, p.words)).toBe(false);
    if (p.rest) expect(meet(pan, rect(p.ink.left, p.rest.top, p.rest.right - p.ink.left, 90))).toBe(false);
    // The hand and all that sits on it.
    const w = p.still.width * aside.scale;
    const hand = rect(p.still.left + p.still.width - (1 - HAND.left) * w, 0, (1 - HAND.left) * w, p.still.height * aside.scale * HAND.low);
    expect(meet(pan, hand)).toBe(false);
    expect(meet(hand, p.ink)).toBe(false);
    const edge = project(room.view, 0, 0, room.far).y;
    expect(edge).toBeLessThan(p.ink.top + p.ink.height);
  });
  it.each(Object.keys(PAGES))("%s: the end of the handle rests on no word", (name) => {
    const p = PAGES[name];
    const { view, spin } = roomFor(p, stepAside(p));
    for (const r of [1.4, 1.8, 2.2, 2.45]) {
      const at = project(view, Math.cos(spin) * r, STAND + 0.7, Math.sin(spin) * r);
      for (const box of [p.ink, p.words, p.rest && rect(p.ink.left, p.rest.top, p.rest.right - p.ink.left, 90)]) if (box) expect(meet(rect(at.x - 5, at.y - 5, 10, 10), box)).toBe(false);
    }
  });
});

/** How deep any rim of a slice sits in another slice or in the pan. */
function deepest(slices: readonly Slice[], panY = STAND): number {
  let deep = 0;
  for (const a of slices) {
    for (let k = 0; k < 24; k++) {
      const [c, s] = [Math.cos((k / 24) * 2 * Math.PI) * a.core, Math.sin((k / 24) * 2 * Math.PI) * a.core];
      const p = [a.x + c * a.m[0] + s * a.m[3], a.y + c * a.m[1] + s * a.m[4], a.z + c * a.m[2] + s * a.m[5]];
      for (const b of slices) {
        if (a === b || a.def.kind === "thyme" || b.def.kind === "thyme") continue;
        const q = [p[0] - b.x, p[1] - b.y, p[2] - b.z];
        const [u, v, w] = [0, 3, 6].map((i) => q[0] * b.m[i] + q[1] * b.m[i + 1] + q[2] * b.m[i + 2]);
        deep = Math.max(deep, a.def.h + b.def.h - Math.hypot(Math.max(0, Math.hypot(u, v) - b.core), w));
      }
      const r = Math.hypot(p[0], p[2]);
      if (r < RIM_R) deep = Math.max(deep, a.def.h - (p[1] - panY));
    }
  }
  return deep;
}

describe("the slices", () => {
  it.each([["as it opens", REST], ["the ring", RING]] as const)("%s: nothing lies in anything else, and it stays", (_, poses) => {
    const pile = createPile(createRng(3), poses.map((p) => [p[0], p[1] + STAND, ...p.slice(2)]));
    const pan = still();
    pan.y = STAND;
    pile.place(pan);
    pile.wake(true);
    for (let n = 0; n < 240; n++) pile.step(1 / 60, pan, { ax: 1, az: 0, turns: 1, boost: 1, lead: 1 });
    expect(pile.calm).toBe(true);
    expect(deepest(pile.slices)).toBeLessThan(0.02);
    pile.slices.forEach((s, i) => expect(Math.hypot(s.x - poses[i][0], s.z - poses[i][2])).toBeLessThan(0.08));
  });
  it("there are a dozen and a sprig, with a baked place for each", () => {
    expect(SLICES).toHaveLength(13);
    expect(REST).toHaveLength(13);
    expect(RING).toHaveLength(13);
  });
  it("the section of the pan says how far the metal is, and which way out", () => {
    const out = { d: 0, r: 0, y: 0 };
    nearest(0.3, 0.1, out);
    expect(out.d).toBeCloseTo(0.1, 5);
    expect(out.y).toBeCloseTo(1, 5);
    nearest(RIM_R - 0.12, 0.3, out);
    expect(out.d).toBeLessThan(0.12);
    expect(out.r).toBeLessThan(-0.9);
  });
});

function kitchen(seed: number): Play {
  const play = createPlay(COPPER_PAN_DEFAULTS, createRng(seed));
  const room = roomFor(PAGES[1440], stepAside(PAGES[1440]));
  play.room(room.view, room.spin, room.bounds);
  play.step(1 / 60);
  return play;
}
const run = (play: Play, seconds: number, each?: () => void) => {
  for (let n = 0; n < seconds * 60; n++) {
    play.step(1 / 60);
    each?.();
  }
};
const middle = () => {
  const b = panBox(roomFor(PAGES[1440], stepAside(PAGES[1440])).view);
  return [b.left + b.width / 2, b.top + b.height * 0.35] as const;
};
const inPan = (s: Slice) => Math.hypot(s.x, s.z) < RIM_R && s.y > STAND - 0.02;

describe("the toss", () => {
  it.each([1, 2, 3, 4])("a click throws most of them up and the pan catches all (%i)", (seed) => {
    const play = kitchen(seed);
    let up = 0;
    const flew = new Set<Slice>();
    play.toss(...middle());
    run(play, 2.6, () => {
      for (const s of play.slices) {
        up = Math.max(up, s.y);
        if (s.y > STAND + 0.8) flew.add(s);
      }
    });
    expect(flew.size).toBeGreaterThanOrEqual(6);
    expect(up).toBeLessThan(4.6);
    // What fell on the wood is thrown back by itself later.
    expect(play.slices.filter(inPan).length).toBeGreaterThanOrEqual(11);
    expect(deepest(play.slices.filter(inPan))).toBeLessThan(0.03);
  });
  it("three goes: the third is the brandy, and ends in the ring", () => {
    const play = kitchen(2);
    const light: number[] = [];
    for (let go = 0; go < 3; go++) {
      play.toss(...middle());
      let most = 0;
      run(play, go === 2 ? 6 : 3, () => (most = Math.max(most, play.blaze)));
      light.push(most);
    }
    expect(light[0]).toBe(0);
    expect(light[1]).toBe(0);
    expect(light[2]).toBeGreaterThan(0.9);
    play.slices.forEach((s, i) => expect(Math.hypot(s.x - RING[i][0], s.z - RING[i][2])).toBeLessThan(0.08));
  });
  it("a hand that jerks the pan up tosses them, and the pan comes home", () => {
    const play = kitchen(5);
    const [x, y] = middle();
    play.grab(x, y);
    const flew = new Set<Slice>();
    let n = 0;
    run(play, 0.7, () => {
      n++;
      play.drag(x, y - (n < 14 ? n * 11 : Math.max(60, 154 - (n - 14) * 8)));
      for (const s of play.slices) if (s.y > play.pan.y + 0.7) flew.add(s);
    });
    play.drop();
    run(play, 5);
    expect(flew.size).toBeGreaterThanOrEqual(4);
    expect(play.pan.y).toBeCloseTo(STAND, 2);
    expect(play.busy()).toBeLessThan(2);
  });
  it("a slice on the wood goes back by itself", () => {
    const play = kitchen(6);
    play.force("stray");
    run(play, 1);
    expect(play.slices.filter((s) => !inPan(s)).length).toBe(1);
    run(play, 14);
    expect(play.slices.every(inPan)).toBe(true);
  });
  it("comes to rest", () => {
    const play = kitchen(7);
    play.toss(...middle());
    run(play, 9);
    expect(play.busy()).toBeLessThan(2);
  });
});

describe("the wrist", () => {
  it.each(["nudge", "wave", "flick"] as const)("%s begins and ends with the pan on its ring, without a jump", (move) => {
    const hold: Hold = { away: 0, up: 0, side: 0, tip: 0, roll: 0 };
    const pose = still();
    let last = STAND;
    for (let t = 0; t <= lasts(move); t += 1 / 120) {
      held(wrist(move, t, 1, hold), 1, 0, pose);
      expect(pose.y).toBeGreaterThan(STAND - 0.001);
      expect(Math.abs(pose.y - last)).toBeLessThan(0.07);
      last = pose.y;
    }
    held(wrist(move, lasts(move), 1, hold), 1, 0, pose);
    expect(pose.y).toBeCloseTo(STAND, 5);
    expect(pose.x).toBeCloseTo(0, 5);
  });
});

describe("the brandy's light", () => {
  it("rises at most once in two seconds, however it is asked", () => {
    for (const every of [0.05, 0.13, 0.4, 0.9]) {
      const b = newBlaze();
      const rises: number[] = [];
      let was = 0;
      let up = false;
      for (let t = 0; t < 20; t += 1 / 60) {
        const v = stepBlaze(b, 1 / 60, Math.floor(t / every) % 2 === 0);
        if (v > was && !up) rises.push(t);
        up = v > was;
        was = v;
      }
      for (let i = 1; i < rises.length; i++) expect(rises[i] - rises[i - 1]).toBeGreaterThan(OUT_S);
    }
  });
});
