import { describe, expect, it } from "vitest";
import { contrastRatio, oklchToRgb, rgbToOklch, hueDistance } from "./color";
import { analyzeArt, analyzeStrip, analyzeTitleArt, buildPalette, foregroundFor } from "./palette";
import { heroArtSources } from "./hero-art";
import { pickCombo } from "../title-fx/pick";

type Part = { rgb: [number, number, number]; share: number; alpha?: number };

/** An RGB(A) image made of colored areas, in the given proportions. */
function img(parts: Part[], channels = 3, size = 2400) {
  const px: number[] = [];
  for (const part of parts) {
    const n = Math.round(part.share * size);
    for (let i = 0; i < n; i++) {
      px.push(...part.rgb);
      if (channels === 4) px.push(part.alpha ?? 255);
    }
  }
  return { pixels: new Uint8Array(px), channels };
}
const art = (parts: Part[]) => analyzeArt([img(parts)]);
const logo = (parts: Part[]) => analyzeArt([img(parts, 4)]);
const hueOf = (rgb: [number, number, number]) => rgbToOklch({ r: rgb[0], g: rgb[1], b: rgb[2] }).h;

describe("color", () => {
  it("round-trips sRGB through OKLch", () => {
    for (const c of [
      { r: 230, g: 30, b: 120 },
      { r: 20, g: 120, b: 220 },
      { r: 240, g: 200, b: 40 },
    ]) {
      const back = oklchToRgb(rgbToOklch(c));
      expect(Math.abs(back.r - c.r)).toBeLessThanOrEqual(1);
      expect(Math.abs(back.g - c.g)).toBeLessThanOrEqual(1);
      expect(Math.abs(back.b - c.b)).toBeLessThanOrEqual(1);
    }
  });
});

describe("palette", () => {
  it("lets a small saturated element beat large warm midtones (Joker: the suit, not the brick)", () => {
    const red: [number, number, number] = [200, 30, 40];
    const p = buildPalette({
      art: art([
        { rgb: [170, 130, 95], share: 0.45 }, // skin / brick / stone
        { rgb: [120, 100, 80], share: 0.4 },
        { rgb: red, share: 0.04 }, // the suit
        { rgb: [15, 15, 15], share: 0.11 },
      ]),
      logo: null,
      edge: null,
    });
    expect(p?.source).toBe("art");
    expect(hueDistance(p?.accentDark.h ?? 0, hueOf(red))).toBeLessThan(15);
  });

  it("lets a vivid patch beat a large pale sky (Barbie poster)", () => {
    const pink: [number, number, number] = [235, 40, 150];
    const p = buildPalette({
      art: art([
        { rgb: [150, 190, 230], share: 0.6 },
        { rgb: pink, share: 0.2 },
        { rgb: [20, 20, 20], share: 0.2 },
      ]),
      logo: null,
      edge: null,
    });
    expect(hueDistance(p?.accentDark.h ?? 0, hueOf(pink))).toBeLessThan(15);
  });

  it("takes a logo's spot color even when the logo is mostly white (Squid Game)", () => {
    const pink: [number, number, number] = [235, 30, 120];
    const p = buildPalette({
      art: art([{ rgb: [40, 90, 200], share: 1 }]),
      logo: logo([
        { rgb: [0, 0, 0], share: 0.5, alpha: 0 },
        { rgb: [245, 245, 245], share: 0.45 },
        { rgb: pink, share: 0.05 },
      ]),
      edge: null,
    });
    expect(p?.source).toBe("logo");
    expect(hueDistance(p?.accentDark.h ?? 0, hueOf(pink))).toBeLessThan(15);
    // The art's blue survives as the second hue.
    expect(hueDistance(p?.secondary.h ?? 0, hueOf([40, 90, 200]))).toBeLessThan(20);
  });

  it("does not let a metallic gold logo set the accent", () => {
    const green: [number, number, number] = [30, 160, 90];
    const p = buildPalette({
      art: art([{ rgb: green, share: 1 }]),
      logo: logo([{ rgb: [200, 170, 110], share: 1 }]),
      edge: null,
    });
    expect(p?.source).toBe("art");
    expect(hueDistance(p?.accentDark.h ?? 0, hueOf(green))).toBeLessThan(15);
  });

  it("uses the one colored element of black-and-white art (the red coat)", () => {
    const red: [number, number, number] = [200, 20, 25];
    const p = buildPalette({
      art: art([
        { rgb: [10, 10, 10], share: 0.5 },
        { rgb: [200, 200, 200], share: 0.49 },
        { rgb: red, share: 0.01 },
      ]),
      logo: null,
      edge: null,
    });
    expect(p?.source).toBe("island");
    expect(p?.mono).toBe(false);
    expect(hueDistance(p?.accentDark.h ?? 0, hueOf(red))).toBeLessThan(15);
  });

  it("calls truly black-and-white art mono", () => {
    const p = buildPalette({
      art: art([
        { rgb: [10, 10, 10], share: 0.5 },
        { rgb: [200, 200, 200], share: 0.5 },
      ]),
      logo: null,
      edge: null,
    });
    expect(p?.mono).toBe(true);
  });

  it("does not call dark colored art mono (Hereditary's teal)", () => {
    const p = buildPalette({
      art: art([
        { rgb: [20, 55, 60], share: 0.7 },
        { rgb: [8, 10, 12], share: 0.3 },
      ]),
      logo: null,
      edge: null,
    });
    expect(p?.mono).toBe(false);
  });

  it("takes the hero base hue from the edge the fade runs into", () => {
    const violet: [number, number, number] = [110, 60, 200];
    const edge = analyzeStrip(img([{ rgb: violet, share: 1 }]).pixels, 3);
    const p = buildPalette({ art: art([{ rgb: [220, 60, 40], share: 1 }]), logo: null, edge });
    expect(hueDistance(p?.base?.h ?? 0, hueOf(violet))).toBeLessThan(10);
    expect(p?.base?.l).toBeLessThan(0.17);
  });

  it("keeps a vivid yellow logo yellow (Seinfeld: never neon green)", () => {
    const yellow: [number, number, number] = [245, 210, 0];
    const p = buildPalette({
      art: art([{ rgb: [40, 70, 160], share: 0.6 }, { rgb: [20, 20, 20], share: 0.4 }]),
      logo: art([
        { rgb: yellow, share: 0.6 }, // the ellipse
        { rgb: [220, 30, 40], share: 0.4 }, // the lettering
      ]),
      edge: null,
    });
    expect(p?.source).toBe("logo");
    expect(hueDistance(p?.accentDark.h ?? 0, hueOf(yellow))).toBeLessThan(12);
    expect(p?.accentDark.h ?? 0).toBeLessThan(110); // not green
  });

  it("still re-lights a muted olive as moss green, not mustard", () => {
    const p = buildPalette({ art: art([{ rgb: [120, 110, 40], share: 0.7 }, { rgb: [15, 15, 15], share: 0.3 }]), logo: null, edge: null });
    expect(p?.accentDark.h ?? 0).toBeGreaterThanOrEqual(115);
  });

  it("does not let a dark brushed-gold logo set the accent, and never turns it lime (The Force Awakens)", () => {
    const orange: [number, number, number] = [225, 110, 40];
    const p = buildPalette({
      art: art([{ rgb: orange, share: 0.2 }, { rgb: [30, 40, 70], share: 0.4 }, { rgb: [15, 15, 15], share: 0.4 }]),
      logo: art([{ rgb: [140, 135, 30], share: 0.7 }, { rgb: [118, 112, 10], share: 0.3 }]), // dark brushed gold, hue ~107 (the real logo: 107 / 0.123, 24% spot pixels)
      edge: null,
    });
    expect(p?.source).toBe("art");
    expect(hueDistance(p?.accentDark.h ?? 0, hueOf(orange))).toBeLessThan(15);
  });

  it("keeps a muted printed yellow yellow, below hue 100 (Psycho's title)", () => {
    const p = buildPalette({ art: art([{ rgb: [200, 175, 70], share: 0.2 }, { rgb: [20, 20, 20], share: 0.8 }]), logo: null, edge: null });
    expect(p?.accentDark.h ?? 0).toBeLessThan(105);
    expect(p?.accentDark.h ?? 0).toBeGreaterThan(80);
  });

  it("reads a hue 100-110 glow on black as green (Alien's egg), not mustard", () => {
    const p = buildPalette({ art: art([{ rgb: [205, 200, 100], share: 0.05 }, { rgb: [10, 10, 10], share: 0.95 }]), logo: null, edge: null });
    expect(p?.accentDark.h ?? 0).toBeGreaterThanOrEqual(115);
  });

  it("never turns a gold into khaki", () => {
    const p = buildPalette({ art: art([{ rgb: [200, 160, 60], share: 1 }]), logo: null, edge: null });
    expect(p?.accentDark.c ?? 0).toBeGreaterThanOrEqual(0.13);
  });

  it("does not color a black-and-white hero from the poster (The Odyssey: grey hero, gold poster haze)", () => {
    const poster = img([
      { rgb: [200, 160, 90], share: 0.15 }, // the sunlit haze that became the gold accent
      { rgb: [150, 60, 50], share: 0.1 }, // the red plume
      { rgb: [30, 28, 26], share: 0.75 },
    ]);
    const greyHero = img([
      { rgb: [60, 60, 62], share: 0.5 },
      { rgb: [140, 140, 142], share: 0.5 },
    ]);
    const p = buildPalette({ art: analyzeTitleArt(poster, greyHero), logo: null, edge: null });
    expect(p?.source).toBe("mono");
    expect(p?.accentDark.c ?? 1).toBeLessThan(0.03);
  });

  it("still colors a black-and-white hero from a poster that IS one designed color (Frances Ha's pink duotone)", () => {
    const pink: [number, number, number] = [225, 90, 150];
    const poster = img([{ rgb: pink, share: 0.6 }, { rgb: [40, 20, 30], share: 0.4 }]);
    const greyHero = img([{ rgb: [60, 60, 60], share: 0.5 }, { rgb: [180, 180, 180], share: 0.5 }]);
    const p = buildPalette({ art: analyzeTitleArt(poster, greyHero), logo: null, edge: null });
    expect(p?.source).toBe("art");
    expect(hueDistance(p?.accentDark.h ?? 0, hueOf(pink))).toBeLessThan(15);
  });

  it("still takes a black-and-white hero's one saturated element (the red coat)", () => {
    const poster = img([{ rgb: [200, 160, 60], share: 1 }]);
    const hero = img([
      { rgb: [10, 10, 10], share: 0.5 },
      { rgb: [200, 200, 200], share: 0.49 },
      { rgb: [200, 20, 25], share: 0.01 },
    ]);
    const p = buildPalette({ art: analyzeTitleArt(poster, hero), logo: null, edge: null });
    expect(p?.source).toBe("island");
    expect(hueDistance(p?.accentDark.h ?? 0, hueOf([200, 20, 25]))).toBeLessThan(15);
  });

  it("pools the poster with a colored hero (the poster can carry the signature: Psycho's printed title)", () => {
    const yellow: [number, number, number] = [235, 200, 40];
    const poster = img([{ rgb: yellow, share: 0.3 }, { rgb: [20, 20, 20], share: 0.7 }]);
    const hero = img([{ rgb: [90, 70, 60], share: 0.6 }, { rgb: [40, 60, 110], share: 0.4 }]);
    const p = buildPalette({ art: analyzeTitleArt(poster, hero), logo: null, edge: null });
    expect(hueDistance(p?.accentDark.h ?? 0, hueOf(yellow))).toBeLessThan(15);
  });

  it("uses the poster alone when there is no backdrop", () => {
    const red: [number, number, number] = [200, 30, 40];
    const p = buildPalette({ art: analyzeTitleArt(img([{ rgb: red, share: 1 }]), null), logo: null, edge: null });
    expect(hueDistance(p?.accentDark.h ?? 0, hueOf(red))).toBeLessThan(15);
  });

  it("keeps a pure grey palette neutral (no pink cast from a hue of rounding noise)", () => {
    const p = buildPalette({ art: art([{ rgb: [128, 128, 128], share: 1 }]), logo: null, edge: null });
    expect(p?.source).toBe("mono");
    expect(p?.accentDark.c).toBe(0);
    expect(p?.base?.c).toBe(0);
  });

  it("keeps every accent readable on black, whatever the art", () => {
    const black = { r: 0, g: 0, b: 0 };
    for (const rgb of [
      [120, 20, 20],
      [10, 30, 120],
      [130, 130, 10],
      [10, 110, 50],
      [110, 10, 110],
    ] as [number, number, number][]) {
      const p = buildPalette({ art: art([{ rgb, share: 1 }]), logo: null, edge: null });
      expect(p).not.toBeNull();
      if (!p) continue;
      expect(contrastRatio(oklchToRgb(p.accentDark), black)).toBeGreaterThanOrEqual(5.5);
      // Text on an accent fill reads at AA.
      expect(contrastRatio(oklchToRgb(p.accentDark), oklchToRgb(foregroundFor(p.accentDark)))).toBeGreaterThanOrEqual(
        4.5
      );
    }
  });
});

describe("effect combos", () => {
  const base = { mediaType: "movie" as const, id: 1, genres: [] as string[], words: [] as string[] };
  it("uses the hand-picked combo for a curated title", () => {
    expect(pickCombo({ ...base, id: 157336 })).toEqual({ atmosphere: "dust", light: "god-rays", texture: "grain" });
  });
  it("lets a winter mention pick snow", () => {
    expect(pickCombo({ ...base, genres: ["Family", "Animation"], words: ["to end the eternal winter"] }).atmosphere).toBe("snow");
  });
  it("gives old films the projector", () => {
    expect(pickCombo({ ...base, year: 1950 }).light).toBe("projector");
  });
  it("keeps colored particles off black-and-white art", () => {
    expect(pickCombo({ ...base, mono: true, words: ["a festival of lanterns and spirits"] }).atmosphere).toBeNull();
  });
  it("defaults the texture to film grain", () => {
    expect(pickCombo(base).texture).toBe("grain");
  });
});

describe("hero art sources", () => {
  const art = { posterPath: "/p.jpg", backdropPath: "/b.jpg", logoPath: "/l.png" };
  it("reads the backdrop and logo the hero shows: the CDN copy first, TMDB as its fallback", () => {
    const s = heroArtSources("movie", 1368337, art);
    expect(s.poster).toBe("https://image.tmdb.org/t/p/w185/p.jpg");
    expect(s.backdrop).toEqual([
      "https://image.themoviebrowser.com/movie/1368337/backdrop.webp",
      "https://image.tmdb.org/t/p/w300/b.jpg",
    ]);
    expect(s.logo).toEqual([
      "https://image.themoviebrowser.com/movie/1368337/logo.webp",
      "https://image.tmdb.org/t/p/w300/l.png",
    ]);
  });
  it("reads a look's pinned images, which the hero shows instead of the CDN copies", () => {
    const s = heroArtSources("series", 1399, { ...art, pinnedBackdropPath: "/pb.jpg", pinnedLogoPath: "/pl.png" });
    expect(s.backdrop).toEqual(["https://image.tmdb.org/t/p/w300/pb.jpg"]);
    expect(s.logo).toEqual(["https://image.tmdb.org/t/p/w300/pl.png"]);
  });
  it("still tries the CDN when TMDB has no path", () => {
    const s = heroArtSources("movie", 1, { posterPath: null, backdropPath: null, logoPath: undefined });
    expect(s.poster).toBeNull();
    expect(s.backdrop).toEqual(["https://image.themoviebrowser.com/movie/1/backdrop.webp"]);
  });
});
