"use client";

import { SurfaceLayer } from "../kit/surface";
import { DOMINOES } from "./dominoes";

export default function DominoesLayer() {
  return <SurfaceLayer spec={DOMINOES} />;
}
