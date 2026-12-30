import { describe, expect, it } from "vitest";
import { FACES, GROUP, TELESCOPE } from "./cast";
import { placeHotDense, type HotDenseInput } from "./layout";
import { HOT_DENSE_DEFAULTS, parseHotDenseParams } from "./params";
import { createPlay, type Play } from "./play";
import { ringBases } from "./rings";
import { DESKTOP_CENSUS, FLOATS, headCount, PHONE_CENSUS, populate } from "./sprites";
import { atRest, eventSeconds, powerOf, pullAfter, pulledAt, scripted, TAP_PULL_S, universeAt, type UniverseState } from "./timeline";

const DT = 1 / 60;
/** Plays on for `seconds`; returns every state on the way. */
function run(play: Play, seconds: number): UniverseState[] {
  const seen: UniverseState[] = [];
  for (let t = 0; t < seconds; t += DT) seen.push({ ...play.step(DT) });
  return seen;
}
const peak = (states: UniverseState[], key: keyof UniverseState) => Math.max(...states.map((s) => s[key]));

describe("timeline", () => {
  it("starts and ends exactly at rest", () => {
    expect(pulledAt(0)).toEqual(atRest());
    expect(universeAt(eventSeconds(1, true), 1, true)).toEqual(atRest());
  });
  it("hands over smoothly at both ends, so nothing jumps when the page's own picture comes back", () => {
    for (const card of [false, true]) {
      const last = universeAt(eventSeconds(1, card) - 0.02, 1, card);
      expect(last.own).toBeLessThan(0.02);
      expect(Math.abs(last.lens)).toBeLessThan(0.01);
      expect(last.dark).toBeLessThan(0.03);
      expect(last.orbit).toBeGreaterThan(0.97);
      expect(last.card).toBeLessThan(0.02);
    }
    expect(scripted(0.02, 1, false).own).toBeLessThan(0.05);
  });
  it("never moves the lens faster than the eye can follow, outside the bang itself", () => {
    const end = TAP_PULL_S + eventSeconds(1, true) + 1;
    for (let t = 0; t < end; t += DT) {
      const since = scripted(t + DT, 1, true).since;
      // The pair of frames that crosses the bang snaps on purpose; so does the blow in its first tenth.
      if (since >= 0 && since < 0.1 + DT) continue;
      expect(Math.abs(scripted(t + DT, 1, true).lens - scripted(t, 1, true).lens), `at ${t.toFixed(2)} s`).toBeLessThan(0.35);
    }
  });
  it("gives a bigger bang for a longer hold, up to a limit", () => {
    expect(powerOf(1)).toBeGreaterThan(powerOf(0.3));
    expect(powerOf(9)).toBe(powerOf(2));
    expect(pullAfter(0.1)).toBeGreaterThan(0.1);
    expect(pullAfter(9)).toBeLessThanOrEqual(1);
    expect(universeAt(1.5, 1.3, false).spread).toBeGreaterThan(universeAt(1.5, 0.6, false).spread);
  });
  it("is dark just before the bang and gets its card only when it was earned", () => {
    expect(scripted(TAP_PULL_S + 0.35, 1, false).dark).toBeGreaterThan(0.9);
    const card = eventSeconds(1, true) - 1.8;
    expect(universeAt(card, 1, true).card).toBeGreaterThan(0.8);
    expect(universeAt(card, 1, false).card).toBe(0);
  });
});

describe("play", () => {
  it("answers the hand in the same frame it is pressed, and goes off when it is let go", () => {
    const play = createPlay();
    expect(play.press()).toBe(true);
    expect(play.step(DT).pull).toBeGreaterThan(0);
    expect(run(play, 1).at(-1)?.pull).toBeGreaterThan(0.7);
    expect(play.release()).toBe(true);
    expect(peak(run(play, 1), "flash")).toBeGreaterThan(0.5);
  });
  it("does not go off for a finger that only starts to scroll", () => {
    const play = createPlay();
    play.press();
    run(play, 0.1);
    expect(play.release()).toBe(false);
    expect(peak(run(play, 3), "flash")).toBe(0);
    expect(play.busy).toBe(false);
  });
  it("gives a plain click the whole thing, and rests again", () => {
    const play = createPlay();
    play.press();
    play.step(DT);
    play.release();
    expect(play.tap()).toBe(true);
    const states = run(play, 9);
    expect(peak(states, "flash")).toBeGreaterThan(0.8);
    expect(peak(states, "galaxies")).toBeGreaterThan(0.9);
    expect(play.busy).toBe(false);
    expect(states.at(-1)).toEqual(atRest());
  });
  it("shows the title card on the second go, and at once after a full hold", () => {
    const clicks = createPlay();
    clicks.tap();
    expect(peak(run(clicks, 9), "card")).toBe(0);
    clicks.tap();
    expect(peak(run(clicks, 11), "card")).toBeGreaterThan(0.9);
    const hold = createPlay();
    hold.press();
    run(hold, 2.1);
    hold.release();
    expect(peak(run(hold, 12), "card")).toBeGreaterThan(0.9);
  });
  it("comes home sooner when it is pressed while the universe is out", () => {
    const length = (hurry: boolean) => {
      const play = createPlay();
      play.tap();
      run(play, 2.2);
      if (hurry) play.press();
      let t = 0;
      while (play.busy && t < 20) {
        play.step(DT);
        t += DT;
      }
      return t;
    };
    expect(length(true)).toBeLessThan(length(false) - 1);
  });
  it("invites with a small one that is over soon, and a shiver without a bang", () => {
    const play = createPlay();
    play.invite();
    const states = run(play, 7);
    expect(peak(states, "flash")).toBeLessThan(0.35);
    // Nobody asked for it, so it must not black out the page.
    expect(peak(states, "dark")).toBeLessThan(0.75);
    expect(play.busy).toBe(false);
    play.shiver();
    const shiver = run(play, 4);
    expect(peak(shiver, "pull")).toBeGreaterThan(0.15);
    expect(peak(shiver, "flash")).toBe(0);
    expect(play.busy).toBe(false);
  });
});

/** Measured on the harness page, layer px. */
const SCREENS: Record<string, Omit<HotDenseInput, "faces" | "size">> = {
  desktop: { width: 1440, height: 540, phone: false, logo: { left: 48, top: 175, width: 324, height: 180 }, still: { left: 480, top: 0, width: 960, height: 540 }, text: { left: 48, top: 387, width: 469, height: 120 } },
  wide: { width: 1920, height: 648, phone: false, logo: { left: 48, top: 283, width: 324, height: 180 }, still: { left: 768, top: 0, width: 1152, height: 648 }, text: { left: 48, top: 495, width: 469, height: 120 } },
  tablet: { width: 1024, height: 461, phone: false, logo: { left: 48, top: 96, width: 324, height: 180 }, still: { left: 205, top: 0, width: 819, height: 461 }, text: { left: 48, top: 308, width: 469, height: 120 } },
  phone: { width: 390, height: 440, phone: true, logo: { left: 123, top: 187, width: 144, height: 80 }, still: { left: 0, top: 0, width: 390, height: 219 }, text: { left: 16, top: 279, width: 358, height: 130 } },
};
describe.each(Object.entries(SCREENS))("on a %s screen", (name, screen) => {
  const still = screen.still;
  if (!still) throw new Error("every screen here has a still");
  const faces = FACES.map(([u, v, r]) => ({ x: still.left + u * still.width, y: still.top + v * still.height, r: r * still.width }));
  const s = placeHotDense({ ...screen, faces, size: 1 });
  it("hangs clear of the faces and of the lines under the title", () => {
    for (const f of faces) expect(Math.hypot(f.x - s.x, f.y - s.y)).toBeGreaterThan(f.r + s.a * 0.95);
    expect(s.y + s.a).toBeLessThanOrEqual((screen.text?.top ?? 0) + 1);
    expect(s.y - s.a).toBeGreaterThanOrEqual(-2);
    expect(s.x + s.a).toBeLessThanOrEqual(screen.width);
  });
  it("is big enough to be seen, and to be hit with a thumb", () => {
    expect((s.a * 2) / screen.height).toBeGreaterThan(name === "phone" ? 0.2 : 0.32);
    expect(s.a * 2).toBeGreaterThan(64);
  });
});

describe("the parts", () => {
  it("traces the cast inside the picture, with every face behind the outline", () => {
    for (const [u, v] of [GROUP, ...TELESCOPE].flat()) {
      expect(u).toBeGreaterThanOrEqual(0);
      expect(u).toBeLessThanOrEqual(1);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
    for (const [x, y] of FACES) {
      let inside = false;
      GROUP.forEach(([ax, ay], i) => {
        const [bx, by] = GROUP[(i + 1) % GROUP.length];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
      });
      expect(inside, `face at ${x}, ${y}`).toBe(true);
    }
  });
  it("keeps the rings round and in their planes, however the atom is tilted", () => {
    const { u, v } = ringBases(12.3, 0.4, -0.3);
    for (let i = 0; i < 9; i += 3) {
      const [a, b] = [u.slice(i, i + 3), v.slice(i, i + 3)];
      expect(Math.hypot(...a)).toBeCloseTo(1, 6);
      expect(Math.hypot(...b)).toBeCloseTo(1, 6);
      expect(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]).toBeCloseTo(0, 6);
    }
  });
  it("fills the sky the same way every time", () => {
    for (const census of [DESKTOP_CENSUS, PHONE_CENSUS]) {
      const sky = populate(7, census);
      expect(sky.length).toBe(headCount(census) * FLOATS);
      expect(sky.every(Number.isFinite)).toBe(true);
      expect(populate(7, census)).toEqual(sky);
      // The last one was written too: no empty instance at the end.
      expect(sky.slice(-FLOATS).some((n) => n !== 0)).toBe(true);
    }
  });
  it("reads its parameters and falls back on nonsense", () => {
    expect(parseHotDenseParams({})).toEqual(HOT_DENSE_DEFAULTS);
    expect(parseHotDenseParams({ size: 99 }).size).toBeLessThanOrEqual(1.3);
  });
});
