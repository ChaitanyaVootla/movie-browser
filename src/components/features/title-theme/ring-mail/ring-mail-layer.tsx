"use client";

import type { WideLandSpec } from "../night-shutters/wide-land";
import { WideLand } from "../night-shutters/wide-land-layer";
import type { SkinParams } from "../skin-params";
import { BodiesLayer } from "./bodies-layer";
import { RING_MAIL } from "./ring-mail";

/** The gate behind the curtain goes on in pillars. The sword begins at 0.26 of the still. */
const GATE: WideLandSpec = { picture: RING_MAIL.picture, end: ({ logo, height }) => logo.left + logo.width + 186 * Math.min(1.15, height / 540), piece: [0, 0.24], melt: 0.3, dim: 0.5, soft: 6 };

/** The Hobbit: The Battle of the Five Armies: before the battle, armour. Ring mail hangs in the gate, the title forged onto it. */
export default function RingMailLayer(_props: { params?: SkinParams }) {
  return (
    <>
      <WideLand spec={GATE} />
      <BodiesLayer spec={RING_MAIL} />
    </>
  );
}
