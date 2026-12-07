import type { CSSProperties } from "react";
import { ATMOSPHERE_ZONE, type Atmosphere, type FxCombo } from "@/lib/title-fx/catalog";
import { LazyAtmosphere } from "./lazy-atmosphere";
import styles from "./title-fx-stage.module.css";

/**
 * The STAGE layer: air effects drawn behind the logo and text, over the
 * backdrop. Put it as a child of the hero's content container (a stacking
 * context at z-10 that covers the hero on desktop): `z-index:-1` here paints
 * under the text and above the backdrop, so particles can fill the empty space
 * around the title without hurting legibility.
 *
 * "stage" kinds are masked to gather around the title and fade out over the
 * picture; "full" kinds (rain, snow, sand) cover the whole hero.
 * Rain on glass is not here: it refracts the picture, so it stays in the front
 * box (title-fx.tsx).
 */
export function TitleFxStage({ combo, style }: { combo: FxCombo; style?: CSSProperties }) {
  const kinds = [combo.atmosphere, combo.atmosphere2].filter(
    (k): k is Atmosphere => !!k && k !== "rain-glass"
  );
  if (kinds.length === 0) return null;
  return (
    <div aria-hidden="true" className={styles.stage} style={style} data-title-stage={kinds.join(" ")}>
      {kinds.map((kind, i) => {
        const zone = ATMOSPHERE_ZONE[kind];
        return (
          <div key={`${kind}-${i}`} className={zone === "stage" ? styles.zoneStage : styles.zoneFull} data-fx-atmosphere={kind}>
            <LazyAtmosphere kind={kind} zone={zone} />
          </div>
        );
      })}
    </div>
  );
}
