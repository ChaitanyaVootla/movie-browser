"use client";

import { SurfaceLayer } from "../kit/surface";
import type { SkinParams } from "../skin-params";
import { HOT_FILM } from "./hot-grain";

/** Chernobyl: ash like snow, and radiation that burns into the picture itself. */
export default function HotGrainLayer(_props: { params?: SkinParams }) {
  return <SurfaceLayer spec={HOT_FILM} />;
}
