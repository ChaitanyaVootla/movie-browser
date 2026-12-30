"use client";

import { clamp } from "../kit/geometry";
import { SurfaceLayer } from "../kit/surface";
import type { WideLandSpec } from "../night-shutters/wide-land";
import { WideLand } from "../night-shutters/wide-land-layer";
import type { SkinParams } from "../skin-params";
import { SLATE } from "./slate";

/** The dragon's dark flank and the swords go on to where our scales end. She begins at 0.58 of the still. */
const FLANK: WideLandSpec = { picture: SLATE.picture, end: ({ logo, width, height }) => Math.max(logo.left + logo.width + 150 * clamp(height / 540, 0.85, 1.4), width * 0.42), piece: [0, 0.3], melt: 0.4, dim: 0.5, soft: 5, under: 220 };

export default function SlateScalesLayer(_props: { params?: SkinParams }) {
  return (
    <>
      <WideLand spec={FLANK} />
      <SurfaceLayer spec={SLATE} />
    </>
  );
}
