"use client";

import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { SILENT_RING } from "./silent-ring";

/** Attack of the Clones: rocks drift in the ring of dust; silence, then one thin blue ring cuts every one of them. */
export default function SilentRingLayer(_props: { params?: SkinParams }) {
  return <BodiesLayer spec={SILENT_RING} />;
}
