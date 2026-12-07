import type { CSSProperties } from "react";
import { STAGE_LIGHTS, type Atmosphere, type FxCombo, type Light } from "@/lib/title-fx/catalog";
import { layerZone } from "@/lib/title-looks/zone";
import type { FxSettings } from "@/lib/title-looks/types";
import { LightLayer } from "./light/light-layer";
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
export function TitleFxStage({
  combo,
  settings,
  style,
  backdropSrc,
}: {
  combo: FxCombo;
  settings?: FxSettings;
  style?: CSSProperties;
  backdropSrc?: string | null;
}) {
  const kinds = [combo.atmosphere, combo.atmosphere2].filter(
    (k): k is Atmosphere => !!k && k !== "rain-glass"
  );
  const light: Exclude<Light, "caustics"> | null =
    combo.light && combo.light !== "caustics" && STAGE_LIGHTS.includes(combo.light) ? combo.light : null;
  // Settings follow the combo's slot (air[0] = atmosphere, air[1] = atmosphere2), not the filtered list.
  const settingsFor = (kind: Atmosphere) => (combo.atmosphere === kind ? settings?.air?.[0] : settings?.air?.[1]);
  if (kinds.length === 0 && !light) return null;
  return (
    <div aria-hidden="true" className={styles.stage} style={style} data-title-stage={kinds.join(" ")}>
      {light ? (
        <div className={styles.zoneStage} data-stage-light={light}>
          <LightLayer kind={light} backdropSrc={backdropSrc} settings={settings?.light} />
        </div>
      ) : null}
      {kinds.map((kind, i) => {
        const layer = settingsFor(kind);
        const zone = layerZone(kind, layer);
        return (
          <div key={`${kind}-${i}`} className={zone === "stage" ? styles.zoneStage : styles.zoneFull} data-fx-atmosphere={kind}>
            <LazyAtmosphere kind={kind} zone={zone} settings={layer} />
          </div>
        );
      })}
    </div>
  );
}
