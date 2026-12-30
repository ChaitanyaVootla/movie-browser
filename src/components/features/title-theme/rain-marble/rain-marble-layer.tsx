"use client";

import { clamp } from "../kit/geometry";
import { SurfaceLayer } from "../kit/surface";
import type { WideLandSpec } from "../night-shutters/wide-land";
import { WideLand } from "../night-shutters/wide-land-layer";
import type { SkinParams } from "../skin-params";
import { RAIN_STONE } from "./rain-marble";

/** His clouds go on to the stone and are lost in the night over it. He begins at 0.42 of the still. */
const CLOUDS: WideLandSpec = { picture: RAIN_STONE.picture, end: ({ logo, height }) => logo.left + logo.width + 126 * clamp(height / 540, 0.85, 1.35), piece: [0.06, 0.38], melt: 0.45, dim: 0.4, soft: 6, under: 200 };

/** Saving Private Ryan: the title cut into white marble, in the rain. */
export default function RainMarbleLayer(_props: { params?: SkinParams }) {
  return (
    <>
      <WideLand spec={CLOUDS} />
      <SurfaceLayer spec={RAIN_STONE} />
    </>
  );
}
