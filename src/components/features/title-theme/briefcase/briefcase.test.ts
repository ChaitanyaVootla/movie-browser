import { describe, expect, it } from "vitest";
import { caseBox, roomFor, type Page } from "./layout";
import { BRIEFCASE_DEFAULTS, parseBriefcaseParams } from "./params";
import { angleAt, createPlay, type Play } from "./play";
import { AJAR, apply, HZ, placeParts, REST, RIM, STAY, sweep } from "./shape";
import { project } from "./view";

const ink = (top: number) => ({ left: 48, top, width: 499, height: 114 });
const words = (top: number) => ({ left: 48, top, width: 576, height: 46 });
/** As measured on the page. */
const PAGES: Record<string, Page> = {
  "1440": { width: 1440, height: 540, phone: false, ink: ink(188), words: words(334), still: { left: 480, top: 0, width: 960, height: 540 } },
  "1920": { width: 1920, height: 648, phone: false, ink: ink(296), words: words(442), still: { left: 768, top: 0, width: 1152, height: 648 } },
  "1280": { width: 1280, height: 432, phone: false, ink: ink(80), words: words(226), still: { left: 512, top: 0, width: 768, height: 432 } },
  "1024": { width: 1024, height: 461, phone: false, ink: ink(108), words: words(254), still: { left: 205, top: 0, width: 819, height: 461 } },
};
const view = roomFor(PAGES["1440"]).view;

function run(play: Play, seconds: number, seen?: () => void): void {
  for (let i = 0; i < seconds * 220; i++) {
    play.step(1 / 220);
    seen?.();
  }
}
function atRest(): Play {
  const play = createPlay(BRIEFCASE_DEFAULTS);
  play.room(view, false);
  return play;
}

describe("where the case stands", () => {
  it.each(Object.entries(PAGES))("is big, whole and clear of the words at %s, also wide open", (_, page) => {
    const { view: v } = roomFor(page);
    const shut = caseBox(v);
    const open = caseBox(v, placeParts({ ...REST, open: STAY }));
    expect(open.left).toBeGreaterThan(page.words.left + page.words.width - 6);
    expect(shut.left + shut.width).toBeLessThanOrEqual(page.width);
    expect(shut.top + shut.height).toBeLessThanOrEqual(page.height - 6);
    expect(shut.width).toBeGreaterThan(page.width * 0.3);
  });
  it("stays under the chins on a phone and over the title", () => {
    const page: Page = { width: 390, height: 447, phone: true, ink: { left: 65, top: 187, width: 260, height: 59 }, words: { left: 16, top: 259, width: 358, height: 39 }, still: { left: 0, top: 0, width: 390, height: 219 } };
    const b = caseBox(roomFor(page).view);
    expect(b.top).toBeGreaterThan(74);
    expect(b.top + b.height).toBeLessThan(page.ink.top + 4);
  });
});

describe("the hand on the lid", () => {
  it("finds the angle at which the taken edge lies under the hand", () => {
    const q = apply(placeParts({ ...REST, open: 0.3 })[1], [0.1, RIM + 0.03, HZ]);
    expect(angleAt(view, REST, 0.1, project(view, q[0], q[1], q[2]).y)).toBeCloseTo(0.3, 2);
  });
  it("opens with the hand, never past the stay, and falls shut when let go", () => {
    const play = atRest();
    play.grab(view.cx, view.cy - 100);
    play.drag(view.cx, view.cy - 900);
    run(play, 1, () => expect(play.pose.open).toBeLessThanOrEqual(STAY));
    expect(play.pose.open).toBeGreaterThan(STAY - 0.03);
    // Pulled further, the whole case comes up.
    expect(play.pose.pitch).toBeGreaterThan(0.05);
    play.drop();
    run(play, 4);
    expect(play.pose.open).toBeCloseTo(AJAR, 3);
    expect(play.busy()).toBe(false);
  });
  it("lets the light climb with the lid", () => {
    expect(sweep(0.4)[1]).toBeGreaterThan(sweep(0.2)[1]);
    expect(sweep(0.2)[1]).toBeGreaterThan(sweep(AJAR)[1]);
  });
});

describe("what it does", () => {
  it("opens a finger's width by itself soon, then rests without a frame", () => {
    const play = atRest();
    let most = 0;
    run(play, 7, () => (most = Math.max(most, play.pose.open)));
    expect(most).toBeGreaterThan(0.09);
    expect(most).toBeLessThan(0.16);
    expect(play.busy()).toBe(false);
    expect(play.next()).toBeGreaterThan(8);
  });
  it("does something else on each of three clicks and comes to rest after every one", () => {
    const play = atRest();
    for (const act of ["snap", "temper", "ball"]) {
      play.click();
      expect(play.act).toBe(act);
      run(play, 9.5);
      expect(play.act).toBeNull();
      expect(play.busy()).toBe(false);
      expect([play.pose.lift, play.pose.yaw, play.seams, play.ball]).toEqual([0, 0, 0, 0]);
    }
  });
  it("cannot be broken off while it hangs in the air", () => {
    const play = atRest();
    play.start("ball");
    run(play, 3);
    expect(play.pose.lift).toBeGreaterThan(0.05);
    play.click();
    play.grab(view.cx, view.cy);
    expect(play.act).toBe("ball");
  });
});

it("clamps authored params", () => {
  expect(parseBriefcaseParams({ first: 0, every: "x", gold: 9 })).toEqual({ ...BRIEFCASE_DEFAULTS, first: 0.4, gold: 1.4 });
});
