"use client";

import { SurfaceLayer } from "../kit/surface";
import { PINE_BOARDS } from "./pine-boards";

/** Cobra Kai: planks with the title burnt in. Every click is a blow. */
export default function PineBoardsLayer() {
  return <SurfaceLayer spec={PINE_BOARDS} />;
}
