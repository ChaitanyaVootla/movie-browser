"use client";

import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { GLACIER_NUT } from "./glacier-nut";

/** Ice Age: one acorn too many. A wall of old glacier ice round the title, an acorn on top of it, and it gives wherever that is pressed in. */
export default function GlacierNutLayer(_props: { params?: SkinParams }) {
  return <BodiesLayer spec={GLACIER_NUT} />;
}
