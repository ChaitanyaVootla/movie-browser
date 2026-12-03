/**
 * Composes each Spotlight panel's image wall (the year's stills, the cast's faces)
 * into ONE WebP at 1x and 2x under public/images/spotlight/, and writes
 * src/lib/features/spotlight-art.generated.ts so the panel knows the file names.
 *
 * Why: drawn live, a wall was 8 or 12 TMDB requests per panel (about 125 KB and
 * 140 KB on the home page), each retried through /tmdb-img where image.tmdb.org is
 * blocked. One same-origin file per panel is a few tens of KB, cached a day in the
 * browser and a week at the edge (the `/images/:path*` rule in next.config.mjs), and
 * versioned by name (the key changes with the inputs).
 *
 * The layout and the pixel filters are in src/components/features/features/
 * spotlight-art.ts, shared with the panel and its tests; this file only does I/O:
 * it downloads the source images from image.tmdb.org (larger sizes than the panel
 * ever used live, so the composite is downscaled, never upscaled), runs sharp, and
 * writes files. No database, no TMDB API, no app cache.
 *
 * Used by scripts/snapshot-feature-links.ts (after the snapshot) and by
 * scripts/compose-spotlight-art.ts (alone, from the committed snapshot).
 *
 * New files under public/ exist in production only after the deploy that ships
 * them (Next lists public/ at boot): commit them with the generated module.
 */
import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import {
  ART_HEIGHT_1X,
  WALL_BACKGROUND,
  WALL_IMAGE_COUNT,
  artKey,
  artPath,
  artSlug,
  filterRgb,
  multiplyPrepWash,
  prepFaceFilter,
  wallSize,
  wallTiles,
  yearStillFilter,
  type KnockoutSpec,
} from "../../src/components/features/features/spotlight-art";

export interface ArtInput {
  featureId: string;
  spec: KnockoutSpec;
  /** TMDB file paths, in wall order (FEATURE_PREVIEWS[id].images). */
  images: readonly string[];
}

export interface ComposedArt {
  featureId: string;
  key: string;
  width: number;
  height: number;
  bytes1x: number;
  bytes2x: number;
}

/** Source sizes: big enough that every tile at 2x is a downscale. */
const SOURCE_SIZE = { year: "w780", prep: "h632" } as const;
const QUALITY = 74;
const PUBLIC_DIR = "public";
const ART_DIR = join(PUBLIC_DIR, "images", "spotlight");
const MODULE_PATH = join("src", "lib", "features", "spotlight-art.generated.ts");

async function download(url: string): Promise<Buffer> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    } catch (error: unknown) {
      if (attempt >= 3) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`${url}: ${message}`);
      }
    }
  }
}

/** The composed wall as packed RGB at `height` px (the art's own shape). */
async function composeRaw(
  input: ArtInput,
  sources: readonly Buffer[],
  height: number
): Promise<{ data: Uint8Array; width: number; height: number }> {
  const { spec } = input;
  const size = wallSize(spec, height);
  const data = new Uint8Array(size.width * size.height * 3);
  const [r, g, b] = WALL_BACKGROUND[spec.kind];
  for (let offset = 0; offset < data.length; offset += 3) {
    data[offset] = r;
    data[offset + 1] = g;
    data[offset + 2] = b;
  }
  const images = input.images.slice(0, WALL_IMAGE_COUNT[spec.kind]);
  const filter = spec.kind === "year" ? yearStillFilter : prepFaceFilter;
  const tiles = wallTiles(spec.kind, images.length, size.width, size.height);
  for (const tile of tiles) {
    const source = sources[tile.index];
    if (!source) continue;
    // object-fit: cover, centred, as the <img> tiles were.
    const pixels = await sharp(source)
      .resize(tile.width, tile.height, { fit: "cover", position: "centre", kernel: "lanczos3" })
      .removeAlpha()
      .toColourspace("srgb")
      .raw()
      .toBuffer();
    const tileData = new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.length);
    filterRgb(tileData, filter);
    for (let row = 0; row < tile.height; row += 1) {
      const from = row * tile.width * 3;
      data.set(
        tileData.subarray(from, from + tile.width * 3),
        ((tile.top + row) * size.width + tile.left) * 3
      );
    }
  }
  if (spec.kind === "prep") multiplyPrepWash(data, size.width, size.height);
  return { data, ...size };
}

async function encode(raw: { data: Uint8Array; width: number; height: number }): Promise<Buffer> {
  return sharp(Buffer.from(raw.data.buffer, raw.data.byteOffset, raw.data.length), {
    raw: { width: raw.width, height: raw.height, channels: 3 },
  })
    .webp({ quality: QUALITY, effort: 6, smartSubsample: true })
    .toBuffer();
}

/** Composes one wall at 2x and 1x and writes both files. Returns what the module records. */
async function composeOne(root: string, input: ArtInput): Promise<ComposedArt> {
  const key = artKey(input.spec, input.images);
  const images = input.images.slice(0, WALL_IMAGE_COUNT[input.spec.kind]);
  const sources = await Promise.all(
    images.map((path) =>
      download(`https://image.tmdb.org/t/p/${SOURCE_SIZE[input.spec.kind]}${path}`)
    )
  );
  // Each scale is composed from the sources directly (no second resampling pass).
  const [two, one] = await Promise.all([
    composeRaw(input, sources, ART_HEIGHT_1X * 2),
    composeRaw(input, sources, ART_HEIGHT_1X),
  ]);
  const [webp2x, webp1x] = await Promise.all([encode(two), encode(one)]);
  writeFileSync(join(root, PUBLIC_DIR, artPath(input.featureId, key, 2)), webp2x);
  writeFileSync(join(root, PUBLIC_DIR, artPath(input.featureId, key, 1)), webp1x);
  return {
    featureId: input.featureId,
    key,
    width: one.width,
    height: one.height,
    bytes1x: webp1x.length,
    bytes2x: webp2x.length,
  };
}

/** The module the panel reads. Sorted by feature id, so a rerun with no change is no diff. */
export function renderArtModule(arts: readonly ComposedArt[], today: string): string {
  const rows = [...arts]
    .sort((a, b) => (a.featureId < b.featureId ? -1 : 1))
    .map(
      (art) =>
        `  ${JSON.stringify(art.featureId)}: { key: ${JSON.stringify(art.key)}, width: ${art.width}, height: ${art.height} },`
    );
  return [
    "/**",
    " * GENERATED FILE. Do not edit by hand.",
    ` * Written by scripts/lib/spotlight-art-compose.ts on ${today}.`,
    " * Regenerate: npx tsx scripts/compose-spotlight-art.ts (or the full snapshot).",
    " *",
    " * Per feature id: the pre-composed image wall behind its panel's knockout word,",
    " * public/images/spotlight/<slug>.<key>@1x.webp and @2x.webp. `key` is artKey()",
    " * of the snapshot's images; width and height are the 1x file's pixels.",
    " */",
    "",
    "export interface SpotlightArt {",
    "  readonly key: string;",
    "  readonly width: number;",
    "  readonly height: number;",
    "}",
    "",
    "export const SPOTLIGHT_ART: Readonly<Record<string, SpotlightArt>> = {",
    ...rows,
    "};",
    "",
  ].join("\n");
}

/**
 * Composes every wall, removes the files of older keys, and writes the module.
 * Throws (writing no module) if any source image cannot be downloaded.
 */
export async function composeSpotlightArt(
  root: string,
  inputs: readonly ArtInput[],
  today: string
): Promise<ComposedArt[]> {
  mkdirSync(join(root, ART_DIR), { recursive: true });
  const arts: ComposedArt[] = [];
  for (const input of inputs) {
    if (input.images.length === 0) continue;
    arts.push(await composeOne(root, input));
  }
  // Keep exactly the current files: older keys and removed features go.
  const keep = new Set(
    arts.flatMap((art) =>
      ([1, 2] as const).map((scale) => artPath(art.featureId, art.key, scale).split("/").pop())
    )
  );
  const slugs = new Set(inputs.map((input) => artSlug(input.featureId)));
  for (const file of readdirSync(join(root, ART_DIR))) {
    if (keep.has(file) || !file.endsWith(".webp")) continue;
    const slug = file.split(".")[0] ?? "";
    // Only files this composer wrote: a known slug, or the slug.key@Nx.webp shape.
    if (slugs.has(slug) || /^[a-z0-9-]+\.[0-9a-f]{8}@[12]x\.webp$/.test(file)) {
      unlinkSync(join(root, ART_DIR, file));
    }
  }
  writeFileSync(join(root, MODULE_PATH), renderArtModule(arts, today));
  return arts;
}
