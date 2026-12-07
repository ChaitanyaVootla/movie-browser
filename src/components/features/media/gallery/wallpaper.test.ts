import { describe, expect, it } from "vitest";
import { cropAxis, cropFor, formatBytes, qualityLabel, wallpaperName } from "./wallpaper";
import { downloadName } from "./img";
import type { Shot } from "./types";

const still: Shot = { path: "/abc.jpg", width: 3840, height: 2160, ratio: 3840 / 2160, lang: null, kind: "still" };
const poster: Shot = { path: "/p.jpg", width: 2000, height: 3000, ratio: 2 / 3, lang: "en", kind: "poster" };
const PHONE = { w: 1179, h: 2556 };

describe("qualityLabel", () => {
  it("names the common sizes, in either orientation", () => {
    expect(qualityLabel(3840, 2160)).toBe("4K");
    expect(qualityLabel(2160, 3840)).toBe("4K");
    expect(qualityLabel(2000, 3000)).toBe("QHD");
    expect(qualityLabel(1920, 1080)).toBe("Full HD");
    expect(qualityLabel(1280, 720)).toBe("HD");
    expect(qualityLabel(780, 439)).toBeNull();
  });

  it("does not call a wide-but-short image 4K", () => {
    expect(qualityLabel(3840, 600)).toBe("HD");
  });
});

describe("cropFor", () => {
  it("cuts a phone-shaped window out of a landscape still and never upscales", () => {
    const c = cropFor(still, PHONE, 0.5);
    expect(c.sh).toBe(2160);
    expect(c.sw).toBe(Math.round(2160 * (1179 / 2556)));
    expect(c.sx).toBe(Math.round((3840 - c.sw) / 2));
    expect(c.sy).toBe(0);
    // The window (996 px wide) is narrower than the phone: saved at its own size.
    expect(c.sharp).toBe(false);
    expect(c.outW).toBe(c.sw);
    expect(c.outH).toBe(c.sh);
  });

  it("slides the window with focus, clamped to the image", () => {
    expect(cropFor(still, PHONE, 0).sx).toBe(0);
    const right = cropFor(still, PHONE, 1);
    expect(right.sx + right.sw).toBe(3840);
    expect(cropFor(still, PHONE, 7).sx).toBe(right.sx);
  });

  it("scales a large enough crop down to the exact screen size", () => {
    const c = cropFor(poster, PHONE, 0.5);
    expect(c.sharp).toBe(true);
    expect(c.outW).toBe(1179);
    expect(c.outH).toBe(2556);
  });

  it("crops a portrait poster to a landscape screen along y", () => {
    const c = cropFor(poster, { w: 3840, h: 2160 }, 0);
    expect(c.sw).toBe(2000);
    expect(c.sy).toBe(0);
    expect(cropAxis(poster, { w: 3840, h: 2160 })).toBe("y");
    expect(cropAxis(still, PHONE)).toBe("x");
    expect(cropAxis(still, { w: 1920, h: 1080 })).toBeNull();
  });
});

describe("file names", () => {
  it("say what the file is", () => {
    expect(downloadName("Dune: Part Two", still, 3)).toBe("dune-part-two-still-04-3840x2160.jpg");
    expect(wallpaperName("Dune: Part Two", poster, 0, cropFor(poster, PHONE))).toBe(
      "dune-part-two-poster-01-1179x2556-wallpaper.jpg"
    );
  });

  it("formats sizes", () => {
    expect(formatBytes(1_850_000)).toBe("1.9 MB");
    expect(formatBytes(813_400)).toBe("813 KB");
  });
});
