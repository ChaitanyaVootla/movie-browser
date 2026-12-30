"use client";

import type { SkinParams } from "../skin-params";
import { BodiesLayer } from "../ring-mail/bodies-layer";
import { TIDE } from "./tide";

/** Dunkirk: the picture's harbour goes on under its oil smoke, and the cold Channel comes in over the stones to the letters that stand in it. */
export default function ColdTideLayer(_props: { params?: SkinParams }) {
  return <BodiesLayer spec={TIDE} />;
}
