import "server-only";

import sharp from "sharp";
import { cachedFetchPersistent } from "@/lib/cache-service";
import { dataLogger as logger } from "@/lib/logger";
import { heroArtSources, type TitleArt } from "@/lib/title-theme/hero-art";
import { analyzeArt, analyzeStrip, analyzeTitleArt, buildPalette, type TitlePalette } from "@/lib/title-theme/palette";

export type { TitleArt } from "@/lib/title-theme/hero-art";

/** Bump when the palette rules change, so cached palettes are recomputed. */
// 13 (Dec 10 2026): vivid 90-110 hues stay yellow instead of snapping to moss green (Seinfeld).
// 14 (Dec 10 2026): olive->green only for muted or 100-110 art hues, never a logo; metallic band to hue 110.
// 15 (Dec 18 2026): read the backdrop and logo the hero SHOWS (CDN copy first); a black-and-white
//     hero backdrop is not coloured by the poster (The Odyssey: grey hero, gold accent from the poster).
const PALETTE_VERSION = 15;
const FETCH_TIMEOUT_MS = 2500;

interface Decoded {
  pixels: Uint8Array;
  channels: number;
  width: number;
  height: number;
}

/**
 * A title's palette from its poster (w185) and the backdrop and logo the hero
 * shows (`heroArtSources`: a look's pinned image, else the CDN copy, else TMDB).
 * Cached a day in the L1/L2 cache; fails open to null (the page keeps the
 * default accent). Each image fails on its own: a missing logo still leaves
 * the poster.
 *
 * Experiment: computed on the render path for now. Before this ships it moves
 * to hydration and is stored on the title row, so a render never fetches art.
 */
export async function getTitlePalette(
  mediaType: "movie" | "series",
  id: number,
  art: TitleArt
): Promise<TitlePalette | null> {
  if (!art.posterPath && !art.backdropPath && !art.logoPath && !art.pinnedBackdropPath && !art.pinnedLogoPath) {
    return null;
  }
  const key = [
    `title-palette:v${PALETTE_VERSION}:${mediaType}:${id}`,
    art.posterPath ?? "",
    art.backdropPath ?? "",
    art.logoPath ?? "",
    art.pinnedBackdropPath ?? "",
    art.pinnedLogoPath ?? "",
  ].join(":");
  try {
    return await cachedFetchPersistent<TitlePalette | null>("images", key, async () => {
      const src = heroArtSources(mediaType, id, art);
      const [poster, backdrop, logo] = await Promise.all([
        src.poster ? decode(src.poster, 40, 60, false) : null,
        firstLoaded(src.backdrop, (url) => decode(url, 64, 36, false)),
        firstLoaded(src.logo, (url) => decode(url, 96, 48, true)),
      ]);
      return buildPalette({
        art: analyzeTitleArt(poster, backdrop),
        logo: logo ? analyzeArt([logo]) : null,
        edge: backdrop ? fadeEdge(backdrop) : null,
      });
    });
  } catch (error: unknown) {
    logger.debug(
      { mediaType, id, err: error instanceof Error ? error.message : String(error) },
      "title_palette_failed"
    );
    return null;
  }
}

/** The first of `urls` that decodes, in order. All start at once, so a miss costs no extra wait. */
async function firstLoaded(urls: string[], load: (url: string) => Promise<Decoded | null>): Promise<Decoded | null> {
  const pending = urls.map(load);
  for (const p of pending) {
    const d = await p;
    if (d) return d;
  }
  return null;
}

async function decode(url: string, w: number, h: number, keepAlpha: boolean): Promise<Decoded | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) return null;
    const input = Buffer.from(await res.arrayBuffer());
    let img = sharp(input).resize(w, h, { fit: keepAlpha ? "inside" : "cover" });
    img = keepAlpha ? img.ensureAlpha() : img.removeAlpha();
    const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
    return { pixels: data, channels: info.channels, width: info.width, height: info.height };
  } catch {
    return null;
  }
}

/**
 * The part of the backdrop the hero fades into: its left fifth (desktop, the
 * image sits right and fades left) and its bottom sixth (mobile, it fades down).
 */
function fadeEdge(img: Decoded) {
  const { pixels, channels, width, height } = img;
  const out: number[] = [];
  const left = Math.max(1, Math.round(width * 0.2));
  const bottom = Math.max(1, Math.round(height * 0.17));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x >= left && y < height - bottom) continue;
      const i = (y * width + x) * channels;
      out.push(pixels[i], pixels[i + 1], pixels[i + 2]);
    }
  }
  return analyzeStrip(new Uint8Array(out), 3);
}
