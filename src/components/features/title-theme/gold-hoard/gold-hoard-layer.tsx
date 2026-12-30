"use client";

import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { GOLD_HOARD } from "./gold-hoard";

/** The Hobbit: The Desolation of Smaug: the still's hill of gold goes on under the title, breathes, and a long scaled tail moves in it. */
export default function GoldHoardLayer(_props: { params?: SkinParams }) {
  return <BodiesLayer spec={GOLD_HOARD} />;
}
