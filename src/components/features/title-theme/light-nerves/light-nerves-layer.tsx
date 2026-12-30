"use client";

import { SurfaceLayer } from "../kit/surface";
import type { SkinParams } from "../skin-params";
import { LIGHT_NERVES } from "./light-nerves";

export default function LightNervesLayer(_props: { params?: SkinParams }) {
  return <SurfaceLayer spec={LIGHT_NERVES} />;
}
