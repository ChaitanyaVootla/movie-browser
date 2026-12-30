"use client";

import { useLayoutEffect, useRef } from "react";
import { ownSide } from "./own-side";
import { BodiesLayer } from "../ring-mail/bodies-layer";
import type { SkinParams } from "../skin-params";
import { besideTitle, PAY_PHONE } from "./pay-phone";

/** Better Call Saul: an old payphone stands beside him in the sun, and it rings. */
export default function PayPhoneLayer(_props: { params?: SkinParams }) {
  const here = useRef<HTMLSpanElement>(null);
  // Before the prop measures the hero.
  useLayoutEffect(() => {
    const section = here.current?.closest("section");
    return section ? ownSide(section, PAY_PHONE.picture, besideTitle) : undefined;
  }, []);
  return (
    <>
      <span ref={here} hidden />
      <BodiesLayer spec={PAY_PHONE} />
    </>
  );
}
