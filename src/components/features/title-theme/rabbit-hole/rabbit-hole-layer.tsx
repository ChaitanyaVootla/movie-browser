"use client";

import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { RABBIT_HOLE } from "./rabbit-hole";

/** Alice in Wonderland: the ground before her opens into the rabbit hole, a deep well of shelves, lamps and falling things. */
export default function RabbitHoleLayer(_props: { params?: SkinParams }) {
  return <BodiesLayer spec={RABBIT_HOLE} />;
}
