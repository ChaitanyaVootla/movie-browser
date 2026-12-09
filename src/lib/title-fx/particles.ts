/**
 * The title "atmosphere" particle engine. The code lives in ./particles
 * (engine, noise, sprites, and the kinds); this module keeps the public
 * import path stable.
 */

export { atmosphereBlend, readFxColors, startAtmosphere } from "./particles/engine";
export { bandMask, resolveBand } from "./particles/look";
export type { FxColors, Rgb3 } from "./particles/types";
