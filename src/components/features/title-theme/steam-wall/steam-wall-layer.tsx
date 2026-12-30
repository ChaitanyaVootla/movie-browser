"use client";

import { SurfaceLayer } from "../kit/surface";
import type { SkinParams } from "../skin-params";
import { WALL } from "./wall";

export default function SteamWallLayer(_props: { params?: SkinParams }) {
  return <SurfaceLayer spec={WALL} />;
}
