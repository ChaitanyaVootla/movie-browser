"use client";

import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { POINTING_KNIVES } from "./pointing-knives";

/** Knives Out: everybody is a suspect. Old knives on a dark panelled wall turn their points to one of the family, or to you. */
export default function PointingKnivesLayer(_props: { params?: SkinParams }) {
  return <BodiesLayer spec={POINTING_KNIVES} />;
}
