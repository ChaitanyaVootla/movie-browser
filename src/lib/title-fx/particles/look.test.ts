import { describe, expect, it } from "vitest";
import {
  backlight,
  bandAlpha,
  bandMask,
  confettiColors,
  RAIN_COOL,
  RAIN_GREY,
  RAIN_WARM,
  rainColor,
  rainSlant,
  rainSpawnSpan,
  resolveBand,
  slantVector,
  petalColors,
} from "./look";
import { kindLook, kindWind, resolveSettings, settingsColors } from "./settings";
import { KINDS } from "./kinds";
import { mix } from "./util";
import type { FxColors } from "./types";

const colors: FxColors = { accent: [234, 36, 52], secondary: [120, 170, 240] };
const deg = (r: number) => (r * 180) / Math.PI;

describe("resolveSettings: mist and band", () => {
  it("defaults: mist on, no band", () => {
    expect(resolveSettings(undefined)).toMatchObject({ mist: true, band: null });
    expect(resolveSettings({})).toMatchObject({ mist: true, band: null });
  });
  it("mist: false turns it off; true keeps it", () => {
    expect(resolveSettings({ mist: false }).mist).toBe(false);
    expect(resolveSettings({ mist: true }).mist).toBe(true);
  });
  it("passes the look's color, mist and wind to the kind", () => {
    expect(kindLook(resolveSettings({ color: "warm", mist: false, wind: -38 }))).toEqual({ color: "warm", mist: false, wind: -38 });
    expect(kindLook(resolveSettings(undefined))).toEqual({ color: undefined, mist: true, wind: null });
  });
});

describe("resolveBand (clamped, null = whole height)", () => {
  it("is null when unset, inverted, too thin, not finite, or the whole height", () => {
    expect(resolveBand(undefined)).toBeNull();
    expect(resolveBand({ from: 0.6, to: 0.4 })).toBeNull();
    expect(resolveBand({ from: 0.5, to: 0.52 })).toBeNull();
    expect(resolveBand({ from: Number.NaN, to: 0.5 })).toBeNull();
    expect(resolveBand({ from: 0, to: 1 })).toBeNull();
    expect(resolveBand({ from: -1, to: 3 })).toBeNull();
  });
  it("clamps to 0..1", () => {
    expect(resolveBand({ from: -0.2, to: 0.6 })).toEqual({ from: 0, to: 0.6 });
    expect(resolveBand({ from: 0.7, to: 1.4 })).toEqual({ from: 0.7, to: 1 });
  });
});

describe("bandMask / bandAlpha", () => {
  it("no band, no mask", () => {
    expect(bandMask(null)).toBeNull();
    expect(bandAlpha(null, 0.5)).toBe(1);
  });
  it("bottom 30%: transparent above 0.7, feathered to full by 0.78, full to the bottom edge", () => {
    const b = { from: 0.7, to: 1 };
    expect(bandMask(b)).toBe("linear-gradient(to bottom, transparent 70%, #000 78%, #000 100%)");
    expect(bandAlpha(b, 0.5)).toBe(0);
    expect(bandAlpha(b, 0.7)).toBe(0);
    expect(bandAlpha(b, 0.74)).toBeCloseTo(0.5, 5);
    expect(bandAlpha(b, 0.9)).toBe(1);
    expect(bandAlpha(b, 1)).toBe(1);
  });
  it("top 62% (rail height and above): full from the top edge, feathered out by 0.62", () => {
    const b = { from: 0, to: 0.62 };
    expect(bandMask(b)).toBe("linear-gradient(to bottom, #000 0%, #000 54%, transparent 62%)");
    expect(bandAlpha(b, 0)).toBe(1);
    expect(bandAlpha(b, 0.5)).toBe(1);
    expect(bandAlpha(b, 0.62)).toBe(0);
    expect(bandAlpha(b, 0.8)).toBe(0);
  });
  it("a middle band feathers both edges, and a thin band feathers less (a third of it)", () => {
    expect(bandMask({ from: 0.2, to: 0.8 })).toBe("linear-gradient(to bottom, transparent 20%, #000 28%, #000 72%, transparent 80%)");
    expect(bandMask({ from: 0.4, to: 0.55 })).toBe("linear-gradient(to bottom, transparent 40%, #000 45%, #000 50%, transparent 55%)");
  });
  it("the alpha never exceeds 0..1", () => {
    const b = { from: 0.3, to: 0.6 };
    for (let y = -0.2; y <= 1.2; y += 0.01) {
      const a = bandAlpha(b, y);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThanOrEqual(1);
    }
  });
});

describe("rain color", () => {
  it("no color and white are today's blue-grey (12% of the built secondary)", () => {
    expect(rainColor(undefined, colors)).toEqual(mix(RAIN_GREY, colors.secondary, 0.12));
    const white = settingsColors(colors, "white");
    expect(rainColor("white", white)).toEqual(mix(RAIN_GREY, white.secondary, 0.12));
  });
  it("warm is gold-white, cool blue-white", () => {
    const warm = rainColor("warm", settingsColors(colors, "warm"));
    expect(warm).toEqual(RAIN_WARM);
    expect(warm[0]).toBeGreaterThan(warm[2] + 50); // gold, not grey
    const cool = rainColor("cool", settingsColors(colors, "cool"));
    expect(cool).toEqual(RAIN_COOL);
    expect(cool[2]).toBeGreaterThan(cool[0]);
  });
  it("accent / secondary tint with the page color, kept light", () => {
    const a = rainColor("accent", settingsColors(colors, "accent"));
    expect(a).toEqual(mix(colors.accent, [255, 255, 255], 0.35));
    expect(a[0]).toBeGreaterThan(a[1]); // still reads red
    expect(rainColor("secondary", settingsColors(colors, "secondary"))).toEqual(mix(colors.secondary, [255, 255, 255], 0.35));
  });
  it("backlight: bright at the light, about half over the desktop title column, dim far away", () => {
    const w = 1440;
    const h = 540;
    const atLight = backlight(w * 0.7, 0, w, h, true);
    const title = backlight(w * 0.2, h * 0.6, w, h, true);
    const corner = backlight(0, h, w, h, true);
    expect(atLight).toBeGreaterThan(1.2);
    expect(title).toBeGreaterThan(0.5);
    expect(title).toBeLessThan(0.8);
    expect(corner).toBeLessThan(title);
    expect(corner).toBeGreaterThanOrEqual(0.35);
  });
});

describe("rain slant from wind", () => {
  it("no wind: today's 0.1 + 0.2 gust, always to the right", () => {
    expect(rainSlant(null, 0)).toBeCloseTo(0.1, 10);
    expect(rainSlant(null, 1)).toBeCloseTo(0.3, 10);
  });
  it("wind 12 is today's range; the sign flips the direction, both ways", () => {
    expect(rainSlant(12, 0)).toBeCloseTo(0.1094, 3);
    expect(rainSlant(12, 1)).toBeCloseTo(0.3094, 3);
    expect(rainSlant(-12, 0)).toBeCloseTo(-0.1094, 3);
    expect(rainSlant(-12, 1)).toBeCloseTo(-0.3094, 3);
  });
  it("the wind is the mean slant; gusts steepen it in the wind's direction", () => {
    expect(deg(rainSlant(-38, 0.5))).toBeCloseTo(-38, 6);
    expect(rainSlant(-38, 1)).toBeLessThan(rainSlant(-38, 0));
    expect(rainSlant(25, 1)).toBeGreaterThan(rainSlant(25, 0));
  });
  it("0 is straight down, no swing; clamped to 50 degrees", () => {
    expect(rainSlant(0, 0)).toBe(0);
    expect(rainSlant(0, 1)).toBe(0);
    expect(deg(rainSlant(80, 0.5))).toBeCloseTo(50, 6);
    expect(deg(rainSlant(-200, 0.5))).toBeCloseTo(-50, 6);
  });
  it("slantVector falls down, to the side the angle says", () => {
    const right = slantVector(rainSlant(20, 0.5));
    const left = slantVector(rainSlant(-20, 0.5));
    expect(right.y).toBeGreaterThan(0.9);
    expect(right.x).toBeGreaterThan(0.3);
    expect(left.x).toBeLessThan(-0.3);
    expect(left.y).toBeCloseTo(right.y, 10);
  });
  it("spawns upwind: today's span with no wind, the other side for a left slant", () => {
    expect(rainSpawnSpan(null, 1440, 540)).toEqual([-540 * 0.45, 1460]);
    const [l0, r0] = rainSpawnSpan(-38, 1440, 540);
    expect(l0).toBe(-20);
    expect(r0).toBeGreaterThan(1440 + 540 * 0.8);
    const [l1, r1] = rainSpawnSpan(15, 1440, 540);
    expect(l1).toBeLessThan(-540 * 0.45);
    expect(r1).toBe(1460);
  });
  it("rain gets no wind drift (the wind is its angle); drifting kinds still do", () => {
    expect(kindWind(KINDS.rain, resolveSettings({ wind: -38 }))).toEqual({ x: 0, y: 0 });
    expect(kindWind(KINDS.dust, resolveSettings({ wind: 180 })).x).toBeLessThan(0);
  });
});

describe("confetti palette", () => {
  it("no color: today's full party mix", () => {
    const cols = confettiColors(undefined, colors);
    expect(cols).toHaveLength(7);
    expect(cols.map((c) => c.col)).toContainEqual([255, 176, 208]);
  });
  it("warm: gold and cream only (no blue, pink or mint)", () => {
    const cols = confettiColors("warm", settingsColors(colors, "warm"));
    for (const { col } of cols) {
      const [r, g, b] = col;
      expect(r).toBeGreaterThanOrEqual(g); // warm: red >= green >= blue
      expect(g).toBeGreaterThan(b);
      expect(r).toBeGreaterThan(200);
    }
    expect(cols.some((c) => c.metal)).toBe(true);
    expect(cols.some((c) => !c.metal)).toBe(true);
  });
  it("accent / secondary use only that page color's tints", () => {
    const a = confettiColors("accent", settingsColors(colors, "accent"));
    for (const { col } of a) expect(col[0]).toBeGreaterThan(col[2]); // red family
    const s = confettiColors("secondary", settingsColors(colors, "secondary"));
    for (const { col } of s) expect(col[2]).toBeGreaterThan(col[0]); // blue family
  });
  it("every palette has at least two pieces (square and long alternate)", () => {
    for (const c of [undefined, "warm", "cool", "white", "accent", "secondary"] as const) {
      expect(confettiColors(c, colors).length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("petalColors", () => {
  const c = { accent: [200, 40, 40] as const, secondary: [40, 40, 200] as const } as unknown as Parameters<typeof petalColors>[1];
  it("keeps today's pinks with no color", () => {
    expect(petalColors(undefined, c)[0]).toEqual([255, 192, 212]);
  });
  it("warm is marigold orange, no pink", () => {
    for (const col of petalColors("warm", c)) expect(col[0] > col[2] + 150).toBe(true);
  });
  it("always gives three colours", () => {
    for (const k of [undefined, "warm", "white", "cool", "accent", "secondary"] as const) expect(petalColors(k, c)).toHaveLength(3);
  });
});
