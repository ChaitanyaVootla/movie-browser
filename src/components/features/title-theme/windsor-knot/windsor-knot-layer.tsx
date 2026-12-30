"use client";

import { MeshLayer } from "../kit/mesh/mesh-layer";
import { WINDSOR_KNOT } from "./windsor-knot";

/** Suits: a big silk tie round the title that ties itself. */
export default function WindsorKnotLayer() {
  return <MeshLayer spec={WINDSOR_KNOT} />;
}
