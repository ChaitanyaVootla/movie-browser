"use client";

import type { WideLandSpec } from "../night-shutters/wide-land";
import { WideLand } from "../night-shutters/wide-land-layer";
import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { SHIELD_WALL } from "./shield-wall";

/** Behind the last shields the men and their spears go on. The one in front begins at 0.24 of the still. */
const MEN: WideLandSpec = { picture: SHIELD_WALL.picture, end: ({ logo, height }) => logo.left + logo.width + 200 * (height / 540), piece: [0, 0.2], melt: 0.45, dim: 0.4, soft: 4 };

/** 300: the wall of bronze shields stands locked across the dark side, the title in red paint on the foremost one. */
export default function ShieldWallLayer(_props: { params?: SkinParams }) {
  return (
    <>
      <WideLand spec={MEN} />
      <BodiesLayer spec={SHIELD_WALL} />
    </>
  );
}
