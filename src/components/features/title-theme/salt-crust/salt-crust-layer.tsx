"use client";

import { SurfaceLayer } from "../kit/surface";
import { SALT_CRUST } from "./salt-crust";

/** Star Wars: The Last Jedi: the white salt plain of the duel comes on towards us, and everything that touches it tears it open to the red. */
export default function SaltCrustLayer() {
  return <SurfaceLayer spec={SALT_CRUST} />;
}
