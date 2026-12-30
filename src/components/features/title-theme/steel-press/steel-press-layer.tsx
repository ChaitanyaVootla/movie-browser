"use client";

import { SurfaceLayer } from "../kit/surface";
import { WideLand } from "../night-shutters/wide-land-layer";
import { REACH } from "./rays";
import { STEEL_PRESS } from "./steel-press";

/** The Terminator: the title in a huge oily press. */
export default function SteelPressLayer() {
  return (
    <>
      <WideLand spec={REACH} />
      <SurfaceLayer spec={STEEL_PRESS} />
    </>
  );
}
