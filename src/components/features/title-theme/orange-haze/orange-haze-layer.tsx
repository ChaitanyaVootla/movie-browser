"use client";

import { SurfaceLayer } from "../kit/surface";
import type { SkinParams } from "../skin-params";
import { ORANGE_HAZE } from "./orange-haze";

export default function OrangeHazeLayer(_props: { params?: SkinParams }) {
  return <SurfaceLayer spec={ORANGE_HAZE} />;
}
