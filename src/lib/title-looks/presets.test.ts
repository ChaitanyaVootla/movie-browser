import { describe, expect, it } from "vitest";
import { parseTumbleweedParams, TUMBLEWEED_DEFAULTS } from "@/components/features/title-theme/tumbleweed/params";
import { tinted } from "@/components/features/title-theme/tumbleweed/draw";
import { parseStringLightsParams } from "@/components/features/title-theme/skin-params";
import { COST, COST_CAP, lookCost } from "./cost";
import { clampKnobs, expandLook, expandPresets, PRESET_IDS, PRESETS, type PresetUse } from "./presets";
import { getTitleLook } from "./registry";
import { resolveLook, skinTraits } from "./resolve";
import { strictTitleLookSchema, titleLookSchema } from "./schema";
import { SPECS } from "./specs";
import type { TitleLook } from "./types";

const head = {
  version: 1,
  frozenAt: "2026-12-10",
  tier: "top" as const,
  notes: "x",
  images: { backdrop: null, logo: null },
  palette: { accent: { l: 0.7, c: 0.1, h: 20 }, secondary: null, base: null },
};
const mk = (layers: TitleLook["layers"], key: TitleLook["key"] = "movie:42"): TitleLook => ({ key, ...head, layers });
const auto = { palette: null, combo: { atmosphere: "dust" as const, light: "god-rays" as const, texture: "vhs" as const }, skin: null };
const resolve = (look: TitleLook) => resolveLook({ look, auto });
const ctx = { seed: 42, focal: null };

describe("preset registry", () => {
  it.each(PRESET_IDS.map((id) => [id]))("%s expands to valid layers within the cost cap", (id) => {
    const look = mk({ preset: id });
    expect(titleLookSchema.safeParse(look).success).toBe(true);
    const expanded = expandLook(look);
    expect(strictTitleLookSchema.safeParse(expanded).success, JSON.stringify(expanded.layers)).toBe(true);
    expect(lookCost(resolve(look))).toBeLessThanOrEqual(COST_CAP);
    const def = PRESETS[id];
    expect(def.suits.length).toBeGreaterThan(10);
    expect(def.avoid.length).toBeGreaterThan(10);
  });

  it("an air preset seeds with the title id unless a seed knob is given", () => {
    expect(expandPresets([{ id: "snow" }], ctx).air[0].seed).toBe(42);
    expect(expandPresets([{ id: "snow", seed: 7 }], ctx).air[0].seed).toBe(7);
  });
});

describe("knobs", () => {
  it("knobs override the preset's tuning in the catalog's units", () => {
    const [snow] = expandPresets([{ id: "snow", intensity: 1.1, density: 0.9, speed: 0.8, wind: 200, color: "white" }], ctx).air;
    expect(snow).toMatchObject({ kind: "snow", zone: "full", intensity: 1.1, density: 0.9, speed: 0.8, wind: 200, color: "white", scale: 0.75 });
  });
  it("clamps out-of-range knobs and drops malformed ones", () => {
    expect(
      clampKnobs({ intensity: 9, density: -1, speed: 0.1, scale: 5, wind: 999, count: 3.4, band: { from: 0.5, to: 0.52 }, tint: "red", colors: "#ff0000,blue", faceR: 2 })
    ).toEqual({ intensity: 1.5, density: 0, speed: 0.25, scale: 2, wind: 360, count: 6, faceR: 0.5 });
  });
  it("rain takes wind as a slant clamped to 50", () => {
    expect(expandPresets([{ id: "rain", wind: -80 }], ctx).air[0].wind).toBe(-50);
  });
  it("a knob the preset does not list is ignored", () => {
    expect(expandPresets([{ id: "thunder", density: 2 }], ctx).light).toEqual({ kind: "lightning" });
    expect(expandPresets([{ id: "film-grain", amount: 0.4 }], ctx).film).toEqual({ kind: "grain", intensity: 0.4 });
  });
  it("storm's intensity scales its lightning with the rain", () => {
    const out = expandPresets([{ id: "storm", intensity: 0.6 }], ctx);
    expect(out.air[0].intensity).toBe(0.6);
    expect(out.light).toEqual({ kind: "lightning", intensity: 0.5 });
  });
});

describe("assembly", () => {
  it("raw slots win; unfilled slots are none, never the algorithm's pick", () => {
    const r = resolve(mk({ presets: [{ id: "storm" }], film: { kind: "vignette" } }));
    expect(r.combo).toEqual({ atmosphere: "rain", atmosphere2: null, light: "lightning", texture: "vignette" });
    expect(r.skin).toBeNull();
    const raw = resolve(mk({ preset: "snow", air: [{ kind: "dust" }] }));
    expect(raw.combo.atmosphere).toBe("dust");
  });
  it("air collects in order (at most two); the first light / film / skin wins", () => {
    const out = expandPresets([{ id: "mist" }, { id: "rain" }, { id: "snow" }, { id: "thunder" }, { id: "projector" }], ctx);
    expect(out.air.map((a) => a.kind)).toEqual(["fog", "rain"]);
    expect(out.light?.kind).toBe("lightning");
  });
  it("preset + quality and presets[] combine", () => {
    const r = resolve(mk({ preset: "rain", quality: { density: 0.6 }, presets: [{ id: "film-grain" }] }));
    expect(r.settings.air?.[0]?.density).toBe(0.6);
    // The film-grain preset still expands to a grain layer...
    expect(expandLook(mk({ preset: "rain", presets: [{ id: "film-grain" }] })).layers?.film?.kind).toBe("grain");
    // ...but grain is switched off site-wide at resolve time (owner, Dec 10 2026).
    expect(r.combo.texture).toBeNull();
    expect(r.settings.film).toBeUndefined();
  });
  it("a look without presets is returned unchanged (same object)", () => {
    for (const s of SPECS) if (!s.layers?.preset && !s.layers?.presets) expect(expandLook(s)).toBe(s);
  });
  it("cost follows the expansion (density-scaled air + flat light)", () => {
    expect(lookCost(resolve(mk({ preset: "storm" })))).toBeCloseTo(COST.rain * 0.8 + COST.lightning);
    expect(lookCost(resolve(mk({ preset: "storm", quality: { density: 0.4 } })))).toBeCloseTo(COST.rain * 0.4 + COST.lightning);
    expect(lookCost(resolve(mk({ preset: "desert-wind" })))).toBe(COST.tumbleweed);
  });
});

describe("schema", () => {
  it("accepts preset, quality and presets; rejects unknown ids, bad knobs, quality alone", () => {
    expect(titleLookSchema.safeParse(mk({ preset: "storm", quality: { intensity: 0.8, density: 0.6 } })).success).toBe(true);
    expect(titleLookSchema.safeParse(mk({ presets: [{ id: "desert-wind", tint: "#c8a070", band: { from: 0.6, to: 0.9 } }] })).success).toBe(true);
    expect(titleLookSchema.safeParse(mk({ preset: "storm" as PresetUse["id"], quality: { intensity: 2 } })).success).toBe(false);
    expect(titleLookSchema.safeParse(mk({ quality: { intensity: 1 } })).success).toBe(false);
    expect(titleLookSchema.safeParse({ ...mk({}), layers: { preset: "hail" } }).success).toBe(false);
    expect(titleLookSchema.safeParse({ ...mk({}), layers: { presets: [{ id: "snow", sparkle: 1 }] } }).success).toBe(false);
  });
  it("the strict schema takes a full raw layers object or a preset-built one", () => {
    expect(strictTitleLookSchema.safeParse(mk({ air: [], light: null, film: null, skin: null })).success).toBe(true);
    expect(strictTitleLookSchema.safeParse(mk({ presets: [{ id: "snow" }] })).success).toBe(true);
    expect(strictTitleLookSchema.safeParse(mk({ air: [] })).success).toBe(false);
  });
});

describe("the three converted titles resolve exactly as before", () => {
  const before: Record<string, NonNullable<TitleLook["layers"]>> = {
    "movie:278": {
      air: [{ kind: "rain", zone: "full", intensity: 0.9, density: 0.8, speed: 1.1, wind: -40, color: "warm", mist: false, seed: 278 }],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: null,
    },
    "movie:281957": {
      air: [{ kind: "snow", zone: "full", intensity: 1, density: 0.8, speed: 0.7, scale: 0.75, wind: 30, color: "cool", seed: 281957 }],
      light: null,
      film: { kind: "grain", intensity: 0.6 },
      skin: null,
    },
    "movie:49026": {
      air: [{ kind: "snow", zone: "full", intensity: 0.85, density: 0.45, speed: 0.6, scale: 0.8, wind: 15, color: "cool", seed: 49026 }],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: null,
    },
  };
  it.each(Object.keys(before).map((k) => [k]))("%s", (key) => {
    const spec = SPECS.find((s) => s.key === key);
    if (!spec) throw new Error(key);
    expect(spec.layers?.presets).toBeDefined();
    const old: TitleLook = { ...spec, layers: before[key] };
    expect(resolve(spec)).toEqual(resolve(old));
    expect(lookCost(resolve(spec))).toBe(lookCost(resolve(old)));
    const [type, id] = key.split(":");
    expect(getTitleLook(type as "movie", Number(id))?.layers).toEqual(before[key]);
  });
});

describe("desert-wind (tumbleweed)", () => {
  it("with Breaking Bad's floor, subject and timing it parses to the tumbleweed defaults", () => {
    const skin = expandPresets(
      [{ id: "desert-wind", band: { from: 0.685, to: 0.935 }, faceX: 0.505, faceR: 0.135 }],
      ctx
    ).skin;
    expect(skin?.slot).toBe("behind-title");
    const p = parseTumbleweedParams(skin?.params);
    expect(p.horizon).toBe(TUMBLEWEED_DEFAULTS.horizon);
    expect(p.ground).toBe(TUMBLEWEED_DEFAULTS.ground);
    expect(p.subjectLeft).toBeCloseTo(TUMBLEWEED_DEFAULTS.subjectLeft);
    expect(p.subjectRight).toBeCloseTo(TUMBLEWEED_DEFAULTS.subjectRight);
    expect(p.subjectFoot).toBeCloseTo(TUMBLEWEED_DEFAULTS.subjectFoot);
    expect([p.wind, p.strength, p.minGap, p.maxGap, p.tint]).toEqual([1, 1, 8, 20, null]);
  });
  it("Breaking Bad itself stays on its raw skin (no params, registry slot)", () => {
    const bb = getTitleLook("series", 1396);
    expect(bb?.layers?.skin).toEqual({ id: "tumbleweed" });
    expect(parseTumbleweedParams({})).toEqual(TUMBLEWEED_DEFAULTS);
  });
  it("maps wind direction, density, the focal subject and the tint", () => {
    const p = parseTumbleweedParams(
      expandPresets([{ id: "desert-wind", wind: 180, density: 2, intensity: 1.5, tint: "#C8A070" }], { seed: 1, focal: { x: 0.7, y: 0.3 } }).skin?.params
    );
    expect(p.wind).toBe(-1);
    expect([p.minGap, p.maxGap, p.strength]).toEqual([4, 10, 1.5]);
    expect([p.subjectLeft, p.subjectRight]).toEqual([expect.closeTo(0.57), expect.closeTo(0.83)]);
    expect(p.tint).toBe("#c8a070");
  });
  it("no tint leaves every colour as tuned; a tint keeps lightness", () => {
    expect(tinted([204, 158, 102], null)).toEqual([204, 158, 102]);
    const [r, g, b] = tinted([204, 158, 102], [100, 120, 160]);
    expect(b).toBeGreaterThan(r);
    const luma = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    expect(luma([r, g, b])).toBeCloseTo(luma([204, 158, 102]), -1);
  });
});

describe("string-lights", () => {
  it("expands to christmas-lights in the overlay slot; defaults are Stranger Things' string", () => {
    const skin = expandPresets([{ id: "string-lights" }], ctx).skin;
    expect(skin).toEqual({ id: "christmas-lights", params: {}, slot: "overlay" });
    const d = parseStringLightsParams(skin?.params);
    expect(d.count).toBe(22);
    expect(d.colors).toHaveLength(7);
  });
  it("takes count and colours (tint = one colour)", () => {
    expect(parseStringLightsParams(expandPresets([{ id: "string-lights", count: 12, colors: "#ffffff,#ffcc00" }], ctx).skin?.params)).toEqual({
      count: 12,
      colors: ["#ffffff", "#ffcc00"],
    });
    expect(parseStringLightsParams(expandPresets([{ id: "string-lights", tint: "#ffcc00" }], ctx).skin?.params).colors).toEqual(["#ffcc00"]);
    expect(parseStringLightsParams({ count: 99, colors: "nope" })).toEqual({ count: 40, colors: expect.any(Array) });
  });
  it("a preset skin keeps its slot through resolve and skinTraits on any title", () => {
    const r = resolve(mk({ preset: "string-lights" }, "movie:42"));
    expect(r.skin?.slot).toBe("overlay");
    expect(skinTraits("movie", 42, r.skin)).toEqual({ slot: "overlay", hideAmbience: false });
  });
});
