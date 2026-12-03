/**
 * Composes the Spotlight panels' image walls from the COMMITTED snapshot
 * (FEATURE_PREVIEWS in src/lib/features/links.generated.ts), without rerunning it.
 *
 *   npx tsx scripts/compose-spotlight-art.ts
 *
 * Writes public/images/spotlight/*.webp and src/lib/features/spotlight-art.generated.ts.
 * Reads image.tmdb.org only: no TMDB API key, no database, no app cache. The full
 * snapshot (scripts/snapshot-feature-links.ts) runs the same step at its end, so
 * use this one when only the composition changed (ART_VERSION, filters, sizes).
 */
import Module from "node:module";
import { join } from "node:path";

// The registry's imports are plain data, but keep the same `server-only` shim as
// the snapshot script in case one of them gains it.
const moduleProto = Module.prototype as unknown as { require: (id: string) => unknown };
const originalRequire = moduleProto.require;
moduleProto.require = function patchedRequire(this: unknown, id: string): unknown {
  if (id === "server-only") return {};
  return originalRequire.apply(this, [id]);
};

async function main(): Promise<void> {
  const { FEATURES } = await import("../src/lib/features/registry");
  const { FEATURE_PREVIEWS } = await import("../src/lib/features/links.generated");
  const { knockoutFor } = await import("../src/components/features/features/spotlight-art");
  const { composeSpotlightArt } = await import("./lib/spotlight-art-compose");

  const inputs = FEATURES.flatMap((feature) => {
    const spec = knockoutFor(feature);
    const images = FEATURE_PREVIEWS[feature.id]?.images ?? [];
    return spec && images.length > 0 ? [{ featureId: feature.id, spec, images }] : [];
  });
  const today = new Date().toISOString().slice(0, 10);
  const arts = await composeSpotlightArt(process.cwd(), inputs, today);
  for (const art of arts) {
    console.log(
      `${art.featureId}: ${art.width}x${art.height} @1x ${art.bytes1x} B, @2x ${art.bytes2x} B (${join("public", "images", "spotlight")}, key ${art.key})`
    );
  }
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
