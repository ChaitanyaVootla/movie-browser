import { STAGE_LIGHTS, type FxCombo } from "@/lib/title-fx/catalog";
import type { FxSettings } from "@/lib/title-looks/types";
import { LightLayer } from "./light/light-layer";
import { TextureLayer } from "./texture/texture-layer";
import { LazyCaustics, LazyRainGlass } from "./water/lazy-water";
import styles from "./title-fx.module.css";

/**
 * A title's effect layers over its hero: light, then air, then film on top.
 * Absolutely positioned; put it inside a positioned box.
 *
 * Routing (each target is owned by its own module):
 *   light "caustics"   -> water/lazy-water.tsx  (WebGL)
 *   other lights       -> light/light-layer.tsx
 *   air "rain-glass"   -> water/lazy-water.tsx  (WebGL, refracts the backdrop)
 *   other air          -> NOT here: title-fx-stage.tsx, behind the title text
 *   film               -> texture/texture-layer.tsx
 */
export function TitleFx({
  combo,
  settings,
  className,
  debug,
  backdropSrc,
}: {
  combo: FxCombo;
  settings?: FxSettings;
  className?: string;
  debug?: string;
  /** CORS-enabled backdrop URL, for effects that refract or sample the art. */
  backdropSrc?: string | null;
}) {
  const light = combo.light && !STAGE_LIGHTS.includes(combo.light) ? combo.light : null;
  const front = light || combo.texture || combo.atmosphere === "rain-glass" || combo.atmosphere2 === "rain-glass";
  if (!front) return null;
  return (
    <div
      aria-hidden="true"
      className={className ? `${styles.box} ${className}` : styles.box}
      data-title-fx={[light, combo.texture].filter(Boolean).join(" ")}
      data-debug={debug}
    >
      {light === "caustics" ? <LazyCaustics backdropSrc={backdropSrc} settings={settings?.light} /> : light ? <LightLayer kind={light} backdropSrc={backdropSrc} settings={settings?.light} /> : null}
      {combo.atmosphere === "rain-glass" || combo.atmosphere2 === "rain-glass" ? (
        <LazyRainGlass
          backdropSrc={backdropSrc}
          settings={combo.atmosphere === "rain-glass" ? settings?.air?.[0] : settings?.air?.[1]}
        />
      ) : null}
      {combo.texture ? <TextureLayer kind={combo.texture} settings={settings?.film} /> : null}
    </div>
  );
}
