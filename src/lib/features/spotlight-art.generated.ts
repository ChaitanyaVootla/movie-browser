/**
 * GENERATED FILE. Do not edit by hand.
 * Written by scripts/lib/spotlight-art-compose.ts on 2026-12-09.
 * Regenerate: npx tsx scripts/compose-spotlight-art.ts (or the full snapshot).
 *
 * Per feature id: the pre-composed image wall behind its panel's knockout word,
 * public/images/spotlight/<slug>.<key>@1x.webp and @2x.webp. `key` is artKey()
 * of the snapshot's images; width and height are the 1x file's pixels.
 */

export interface SpotlightArt {
  readonly key: string;
  readonly width: number;
  readonly height: number;
}

export const SPOTLIGHT_ART: Readonly<Record<string, SpotlightArt>> = {
  "universe:avengers-doomsday": { key: "8b2fc312", width: 702, height: 144 },
  "year:2024": { key: "61d7a26b", width: 315, height: 144 },
  "year:2025": { key: "79029b45", width: 313, height: 144 },
  "year:2026": { key: "2bcfb17a", width: 312, height: 144 },
};
