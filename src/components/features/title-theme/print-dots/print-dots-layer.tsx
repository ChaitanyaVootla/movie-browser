"use client";

import { SurfaceLayer } from "../kit/surface";
import { PRINT_DOTS } from "./print-dots";

/** Into the Spider-Verse: the still's city goes on as a comic page in four inks that slide out of register. */
export default function PrintDotsLayer() {
  return <SurfaceLayer spec={PRINT_DOTS} />;
}
