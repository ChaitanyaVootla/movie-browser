import { describe, expect, it } from "vitest";
import { allTitleLooks, getTitleLook } from "./registry";
import { lookImages, paletteFromLook, resolveLook, skinTraits } from "./resolve";
import { strictTitleLookSchema } from "./schema";
import type { TitleLook } from "./types";
import { layerZone } from "./zone";
import { COST_CAP, lookCost } from "./cost";
import { SPECS } from "./specs";
import { tmdbFallbackArt } from "./fallback-art";
import { CONTROL_SET, CONTROL_SET_EXTRAS } from "./control-set";
import { NEXT_SET } from "./next-set";
import { ATMOSPHERE_BASE } from "./control-set-base";
import { ATMOSPHERE_ZONE } from "@/lib/title-fx/catalog";

const base = {
  version: 1,
  frozenAt: "2026-12-07",
  tier: "cream" as const,
  notes: "x",
  images: { backdrop: null, logo: null },
  palette: { accent: { l: 0.7, c: 0.1, h: 20 }, secondary: null, base: null },
};
const mk = (layers: TitleLook["layers"], extra: Partial<TitleLook> = {}): TitleLook => ({
  key: "movie:1",
  ...base,
  layers,
  ...extra,
});
const full = { air: [], light: null, film: null, skin: null };

describe("registry", () => {
  it("looks up by exact key", () => {
    expect(getTitleLook("movie", 157336)?.key).toBe("movie:157336");
    expect(getTitleLook("series", 157336)).toBeNull();
  });
  it("every registered spec passes the strict schema", () => {
    for (const s of allTitleLooks()) expect(strictTitleLookSchema.safeParse(s).success).toBe(true);
  });
  it("every key in SPECS is unique", () => {
    const seen = new Set<string>();
    const dupes = SPECS.map((s) => s.key).filter((k) => (seen.has(k) ? true : (seen.add(k), false)));
    expect(dupes).toEqual([]);
  });
  it("every spec in SPECS passes the strict schema and is one of the chosen titles", () => {
    const known = new Set<string>([...CONTROL_SET, ...CONTROL_SET_EXTRAS, ...NEXT_SET, ...ATMOSPHERE_BASE].map((e) => e.key));
    for (const s of SPECS) {
      expect(strictTitleLookSchema.safeParse(s).success, s.key).toBe(true);
      expect(known.has(s.key), s.key).toBe(true);
    }
  });
});

describe("resolveLook", () => {
  const auto = {
    palette: null,
    combo: { atmosphere: "snow", light: "god-rays", texture: "vhs" } as const,
    skin: null,
  };
  it("null light forces no light", () => {
    const r = resolveLook({ look: mk({ ...full, light: null }), auto });
    expect(r.combo.light).toBeNull();
    expect(r.authored).toBe(true);
  });
  it("no spec returns the auto combo", () => {
    const r = resolveLook({ look: null, auto });
    expect(r.combo).toEqual(auto.combo);
    expect(r.authored).toBe(false);
  });
  it("undefined layers fall back to auto", () => {
    const r = resolveLook({ look: mk(undefined), auto });
    expect(r.combo.light).toBe("god-rays");
  });
  it("Interstellar settings and palette come from the spec", () => {
    const look = getTitleLook("movie", 157336)!;
    const r = resolveLook({ look, auto });
    expect(r.palette?.accentDark).toEqual(look.palette!.accent);
    // Authored "no air, no light" wins over the automatic pick.
    expect(r.combo.atmosphere).toBeNull();
    expect(r.combo.light).toBeNull();
    expect(r.skin?.id).toBe("black-hole");
  });
  it("resolves pinned image URLs", () => {
    const look = mk(full, {
      images: { backdrop: { tmdbPath: "/b.jpg", focal: { x: 0.3, y: 0.4 } }, logo: { tmdbPath: "/l.png" } },
    });
    const r = resolveLook({ look, auto });
    expect(r.images.backdropSrc).toBe("https://image.tmdb.org/t/p/w1280/b.jpg");
    expect(r.images.logoSrc).toBe("https://image.tmdb.org/t/p/w500/l.png");
    expect(r.images.focal).toEqual({ x: 0.3, y: 0.4 });
  });
});

describe("paletteFromLook", () => {
  it("derives a light accent at L 0.5 with the same hue", () => {
    const p = paletteFromLook({ accent: { l: 0.7, c: 0.2, h: 25 } });
    expect(p.accentLight.l).toBe(0.5);
    expect(p.accentLight.h).toBe(25);
    expect(p.source).toBe("authored");
  });
});

describe("strict schema", () => {
  it("rejects 3 air layers, intensity 1.6, density -0.1", () => {
    const air = (n: number) => Array.from({ length: n }, () => ({ kind: "dust" as const }));
    expect(strictTitleLookSchema.safeParse(mk({ ...full, air: air(3) })).success).toBe(false);
    expect(strictTitleLookSchema.safeParse(mk({ ...full, air: [{ kind: "dust", intensity: 1.6 }] })).success).toBe(false);
    expect(strictTitleLookSchema.safeParse(mk({ ...full, air: [{ kind: "dust", density: -0.1 }] })).success).toBe(false);
    expect(strictTitleLookSchema.safeParse(mk({ ...full, air: air(2) })).success).toBe(true);
  });
  it("rejects a spec missing fields", () => {
    expect(strictTitleLookSchema.safeParse(mk({ air: [] })).success).toBe(false);
  });
  it("air takes mist and band; band is 0..1, from < to by at least 0.05, no extra keys", () => {
    const ok = (a: Record<string, unknown>) => strictTitleLookSchema.safeParse(mk({ ...full, air: [{ kind: "rain", ...a }] })).success;
    expect(ok({ mist: false })).toBe(true);
    expect(ok({ band: { from: 0.7, to: 1 } })).toBe(true);
    expect(ok({ band: { from: 0, to: 0.6 }, mist: false, wind: -38, color: "warm" })).toBe(true);
    expect(ok({ band: { from: -0.1, to: 0.5 } })).toBe(false);
    expect(ok({ band: { from: 0.2, to: 1.2 } })).toBe(false);
    expect(ok({ band: { from: 0.6, to: 0.4 } })).toBe(false);
    expect(ok({ band: { from: 0.5, to: 0.52 } })).toBe(false);
    expect(ok({ band: { from: 0, to: 0.5, feather: 0.1 } })).toBe(false);
    expect(ok({ band: { from: 0 } })).toBe(false);
    expect(ok({ mist: "no" })).toBe(false);
  });
  it("mist and band are air-only: a light or film layer rejects them", () => {
    expect(strictTitleLookSchema.safeParse(mk({ ...full, film: { kind: "grain", mist: false } })).success).toBe(false);
    expect(strictTitleLookSchema.safeParse(mk({ ...full, light: { kind: "god-rays", band: { from: 0, to: 0.5 } } })).success).toBe(false);
  });
});

describe("Task 2: pages consume the resolved look", () => {
  const auto = { palette: null, combo: { atmosphere: "snow", light: null, texture: null } as const, skin: null };
  it("an authored look resolves with the spec's accent and first air settings", () => {
    // Any spec with an air layer (Interstellar has none since Dec 9 2026).
    const look = SPECS.find((s) => (s.layers?.air?.length ?? 0) > 0 && s.palette?.accent)!;
    const r = resolveLook({ look, auto });
    const { kind: _k, ...airSettings } = look.layers!.air![0];
    void _k;
    expect(r.authored).toBe(true);
    expect(r.palette?.accentDark).toEqual(look.palette!.accent);
    expect(r.settings.air?.[0]).toEqual(airSettings);
  });
  it("layerZone: settings zone overrides the catalog zone; picture maps to full", () => {
    expect(layerZone("snow", undefined)).toBe(ATMOSPHERE_ZONE.snow);
    expect(layerZone("snow", { zone: "stage" })).toBe("stage");
    expect(layerZone("dust", { zone: "full" })).toBe("full");
    expect(layerZone("dust", { zone: "picture" })).toBe("full");
  });
});

describe("skinTraits (resolved skin, not the auto one)", () => {
  it("no resolved skin: no overlay, nothing hidden (even where the auto skin hides ambience)", () => {
    expect(skinTraits("movie", 157336, null)).toEqual({ slot: null, hideAmbience: false });
  });
  it("the auto skin keeps its registry slot and hideAmbience", () => {
    expect(skinTraits("series", 66732, { id: "christmas-lights", params: {} })).toMatchObject({ slot: "overlay" });
  });
  it("an authored skin that differs from the auto one sits behind the title and hides nothing", () => {
    expect(skinTraits("series", 66732, { id: "black-hole", params: {} })).toEqual({
      slot: "behind-title",
      hideAmbience: false,
    });
  });
});

describe("lookImages", () => {
  it("null look pins nothing", () => {
    expect(lookImages(null)).toEqual({ backdropSrc: null, logoSrc: null, logoScale: null, logoWidth: null, focal: null });
  });
  it("builds sized TMDB urls and the focal point", () => {
    const l = mk(full, { images: { backdrop: { tmdbPath: "/b.jpg", focal: { x: 0.7, y: 0.4 } }, logo: { tmdbPath: "/l.png", scale: 1.2 } } });
    expect(lookImages(l)).toEqual({
      backdropSrc: "https://image.tmdb.org/t/p/w1280/b.jpg",
      logoSrc: "https://image.tmdb.org/t/p/w500/l.png",
      logoScale: 1.2,
      logoWidth: null,
      focal: { x: 0.7, y: 0.4 },
    });
  });
});

describe("tmdbFallbackArt", () => {
  it("prefers the English logo and returns the backdrop path", async () => {
    const r = await tmdbFallbackArt(async () => ({
      backdrop_path: "/b.jpg",
      images: { logos: [{ file_path: "/fr.png", iso_639_1: "fr" }, { file_path: "/en.png", iso_639_1: "en" }] },
    }));
    expect(r).toEqual({ backdropPath: "/b.jpg", logoPath: "/en.png" });
  });
  it("fails open: a throwing or empty loader gives no fallback", async () => {
    expect(await tmdbFallbackArt(async () => { throw new Error("tmdb down"); })).toEqual({});
    expect(await tmdbFallbackArt(async () => null)).toEqual({});
  });
});

describe("cost budget", () => {
  const noAuto = { palette: null, combo: {}, skin: null };

  it("every authored spec stays within COST_CAP", () => {
    for (const s of SPECS) {
      const look = resolveLook({ look: s, auto: noAuto });
      expect(lookCost(look), s.key).toBeLessThanOrEqual(COST_CAP);
    }
  });

  it("a sand + rain + police + vhs look exceeds the cap", () => {
    const spec = mk({
      air: [{ kind: "sand" }, { kind: "rain" }],
      light: { kind: "police" },
      film: { kind: "vhs" },
      skin: null,
    });
    expect(lookCost(resolveLook({ look: spec, auto: noAuto }))).toBeGreaterThan(COST_CAP);
  });

  it("particle cost scales with density, flat kinds do not", () => {
    const dense = resolveLook({ look: mk({ ...full, air: [{ kind: "rain", density: 2 }] }), auto: noAuto });
    const plain = resolveLook({ look: mk({ ...full, air: [{ kind: "rain" }] }), auto: noAuto });
    expect(lookCost(dense)).toBeGreaterThan(lookCost(plain));
    const a = resolveLook({ look: mk({ ...full, film: { kind: "vhs", density: 2 } }), auto: noAuto });
    const b = resolveLook({ look: mk({ ...full, film: { kind: "vhs" } }), auto: noAuto });
    expect(lookCost(a)).toBe(lookCost(b));
  });
});

describe("film grain is off site-wide (owner, Dec 10 2026)", () => {
  const auto = { palette: null, combo: { atmosphere: "dust", light: null, texture: "grain" }, skin: null } as const;
  it("drops grain from the automatic look", () => {
    const r = resolveLook({ look: null, auto: { ...auto, combo: { ...auto.combo } } });
    expect(r.combo.texture).toBeNull();
    expect(r.combo.atmosphere).toBe("dust");
  });
  it("drops grain from every authored spec", () => {
    for (const look of SPECS) {
      const r = resolveLook({ look, auto: { ...auto, combo: { ...auto.combo } } });
      expect(r.combo.texture).not.toBe("grain");
      if (r.combo.texture === null) expect(r.settings.film).toBeUndefined();
    }
  });
});
