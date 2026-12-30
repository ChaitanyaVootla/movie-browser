"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import styles from "./magic-silk.module.css";
import { parseMagicSilkParams } from "./params";
import { runMagicSilk } from "./run-magic-silk";

/**
 * A stage magician's square of heavy dark red silk over the last letter of the title. Pulled away, the letter that still
 * showed through it is gone, and comes back through the boards. It can be laid over any letter; the second go sends the
 * letter elsewhere first, the third covers the whole title and brings back more than went. One still with reduced motion.
 * In development `?magicSilk=off` hides it.
 */
export default function MagicSilkLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { every } = parseMagicSilkParams(params);
  useEffect(() => {
    if (!layer.current || devQuery()?.get("magicSilk") === "off") return;
    return runMagicSilk(layer.current, styles.stage, { every });
  }, [every]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} data-magic-silk="" />;
}
