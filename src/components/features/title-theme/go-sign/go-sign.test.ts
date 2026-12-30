import { describe, expect, it } from "vitest";
import { createSign, nudge, poseOf, REST, stepSign, twirl, TWIRL, type Sign } from "./motion";
import { GO_SIGN_DEFAULTS, parseGoSignParams } from "./params";
import { FOOT, SIGN_FRAGMENT } from "./sign.glsl";

const run = (s: Sign, seconds: number, each?: (s: Sign) => void): boolean => {
  let moving = true;
  for (let t = 0; t < seconds; t += 1 / 60) {
    moving = stepSign(s, 1 / 60).moving;
    each?.(s);
  }
  return moving;
};

describe("go-sign", () => {
  it("clamps its params", () => {
    expect(parseGoSignParams(undefined)).toEqual(GO_SIGN_DEFAULTS);
    expect(parseGoSignParams({ size: 9, slip: 0 })).toMatchObject({ size: 1.4, slip: 1 });
  });

  it("wobbles off the letter, never through it, and settles", () => {
    const s = createSign();
    nudge(s, 0.5);
    let least = 0;
    let most = 0;
    run(s, 2, () => {
      least = Math.min(least, s.tip);
      most = Math.max(most, s.tip);
    });
    expect(least).toBe(0);
    expect(most).toBeGreaterThan(0.02);
    expect(run(s, 6)).toBe(false);
    expect(poseOf(s)).toMatchObject({ yaw: REST.yaw, roll: REST.roll });
  });

  it("twirls twice about and once over, and lands where it leaned", () => {
    const s = createSign();
    expect(twirl(s, false)).toBe(true);
    expect(twirl(s, false)).toBe(false);
    const before = poseOf({ ...s, t: 0 });
    const after = poseOf({ ...s, t: TWIRL });
    expect(after.yaw - before.yaw).toBeCloseTo(Math.PI * 4);
    expect(after.roll - before.roll).toBeCloseTo(-Math.PI * 2);
    expect(after.dx).toBeCloseTo(0);
    expect(after.dy).toBeCloseTo(0);
    expect(run(s, 9)).toBe(false);
    expect(s.phase).toBe("leaning");
  });

  it("slips onto its corner, asleep, until it is picked up", () => {
    const s = createSign();
    twirl(s, true);
    expect(run(s, 10)).toBe(false);
    expect(s.phase).toBe("crooked");
    // The stick's end and the card's lower corner lie on the same line.
    const { roll } = poseOf(s);
    const corner = -0.8 * Math.sin(roll) - 0.26 * Math.cos(roll);
    expect(corner).toBeCloseTo(FOOT * Math.cos(roll), 1);
    expect(twirl(s, false)).toBe(true);
    expect(run(s, 6)).toBe(false);
    expect(s.phase).toBe("leaning");
  });

  it("skips the ground shadow pass", () => {
    expect(SIGN_FRAGMENT).not.toContain("uShadow>0.");
  });
});
