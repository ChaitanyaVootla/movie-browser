"use client";

import { useEffect, useRef } from "react";
import { devQuery } from "../kit";
import type { SkinParams } from "../skin-params";
import styles from "./elastic.module.css";
import { parseElasticParams } from "./params";
import { runElastic } from "./run-elastic";

/**
 * The title is made of rubber: every letter a heavy moulded piece that stands on the still's own red earth, which goes
 * on under it. Seeds and drops from the trees bounce off it, a hand bends it, a pull stretches a letter until it snaps
 * back or comes off its feet and flies home; the third click draws the whole title back like a band. One still with
 * reduced motion. In development `?elastic=off` hides it and `?elasticSeed=3` fixes the evening.
 */
export default function ElasticLayer({ params }: { params?: SkinParams }) {
  const layer = useRef<HTMLDivElement>(null);
  const { every, tough } = parseElasticParams(params);
  useEffect(() => {
    if (!layer.current || devQuery()?.get("elastic") === "off") return;
    return runElastic(layer.current, { letters: styles.letters, earth: styles.earth }, { every, tough });
  }, [every, tough]);
  return <div ref={layer} aria-hidden="true" className={styles.layer} data-elastic="" />;
}
