"use client";

import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { SLEEP_POD } from "./sleep-pod";

/** Passengers: the hall of sleeping pods along the still's walkway. */
export default function SleepPodLayer(_props: { params?: SkinParams }) {
  return <BodiesLayer spec={SLEEP_POD} />;
}
