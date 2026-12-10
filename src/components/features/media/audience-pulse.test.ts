import { describe, expect, it } from "vitest";
import { PULSE_MIN_VOTES, audiencePulse, compactCount } from "./audience-pulse";

describe("compactCount", () => {
  it.each([
    [0, "0"],
    [800, "800"],
    [999, "999"],
    [1_000, "1K"],
    [1_234, "1.2K"],
    [6_738, "6.7K"],
    [12_345, "12K"],
    [254_603, "255K"],
    [1_234_567, "1.2M"],
    [43_880_799, "44M"],
    [1_500_000_000, "1.5B"],
  ])("%i -> %s", (n, text) => {
    expect(compactCount(n)).toBe(text);
  });

  it("moves up a unit when rounding reaches 1000 (never '1000K')", () => {
    expect(compactCount(999_950)).toBe("1M");
    expect(compactCount(999_600_000)).toBe("1B");
  });

  it("drops a trailing .0", () => {
    expect(compactCount(2_000)).toBe("2K");
    expect(compactCount(9_960)).toBe("10K");
  });
});

describe("audiencePulse", () => {
  it("splits likes and dislikes and writes the label", () => {
    const pulse = audiencePulse({ likeCount: 254_603, dislikeCount: 6_738 });
    expect(pulse).not.toBeNull();
    expect(pulse?.likedPercent).toBe(97);
    expect(pulse?.likedShare).toBeCloseTo(254_603 / (254_603 + 6_738));
    expect(pulse?.likes).toBe("255K");
    expect(pulse?.dislikes).toBe("6.7K");
    expect(pulse?.label).toBe("97% liked, 255K likes, 6.7K dislikes");
  });

  it("matches the brief's example", () => {
    expect(audiencePulse({ likeCount: 12_000, dislikeCount: 800 })?.label).toBe(
      "94% liked, 12K likes, 800 dislikes"
    );
  });

  it("shows nothing without stats", () => {
    expect(audiencePulse(null)).toBeNull();
    expect(audiencePulse(undefined)).toBeNull();
  });

  it("shows nothing when the dislike estimate is missing (the API's 0)", () => {
    expect(audiencePulse({ likeCount: 250_000, dislikeCount: 0 })).toBeNull();
  });

  it("shows nothing when likes are hidden (0)", () => {
    expect(audiencePulse({ likeCount: 0, dislikeCount: 1_200 })).toBeNull();
  });

  it(`shows nothing under ${PULSE_MIN_VOTES} votes, and shows it at the floor`, () => {
    expect(audiencePulse({ likeCount: 40, dislikeCount: PULSE_MIN_VOTES - 41 })).toBeNull();
    expect(audiencePulse({ likeCount: 40, dislikeCount: PULSE_MIN_VOTES - 40 })).not.toBeNull();
  });

  it("never says 100% with a dislike, nor 0% with a like", () => {
    expect(audiencePulse({ likeCount: 99_900, dislikeCount: 100 })?.likedPercent).toBe(99);
    expect(audiencePulse({ likeCount: 1, dislikeCount: 999 })?.likedPercent).toBe(1);
  });

  it("uses the singular for exactly one", () => {
    expect(audiencePulse({ likeCount: 1, dislikeCount: 60 })?.label).toBe(
      "2% liked, 1 like, 60 dislikes"
    );
  });
});
