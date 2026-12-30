"use client";

import { SurfaceLayer } from "../kit/surface";
import type { SkinParams } from "../skin-params";
import { BRUSH_WATER } from "./water";

export default function BrushWaterLayer(_props: { params?: SkinParams }) {
  return <SurfaceLayer spec={BRUSH_WATER} />;
}
