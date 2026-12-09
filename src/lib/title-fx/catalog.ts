/**
 * The title effects catalog: what a title page can layer over its hero.
 *
 * Three layers, at most one effect each, so effects combine instead of
 * competing:
 *   - atmosphere: what is in the air (canvas particles)
 *   - light:      how the light behaves (CSS)
 *   - texture:    the film stock (CSS)
 *
 * `fits` is the plain-language brief for each effect. It is what a reviewer
 * judges the effect against, and what the AI styling step will be given.
 */

export const ATMOSPHERES = [
  "dust",
  "snow",
  "rain",
  "rain-glass",
  "ash",
  "embers",
  "fireflies",
  "petals",
  "leaves",
  "bubbles",
  "sand",
  "spores",
  "stars",
  "confetti",
  "lanterns",
  "orbs",
  "smoke",
  "fog",
] as const;

export const LIGHTS = [
  "god-rays",
  "lens-flare",
  "projector",
  "neon",
  "police",
  "lightning",
  "candle",
  "caustics",
  "aurora",
  "sunset",
  "searchlight",
  "spotlight",
] as const;

export const TEXTURES = [
  "grain",
  "vhs",
  "crt",
  "halftone",
  "glitch",
  "paper",
  "vignette",
  "chromatic",
  "sepia",
] as const;

export type Atmosphere = (typeof ATMOSPHERES)[number];
export type Light = (typeof LIGHTS)[number];
export type Texture = (typeof TEXTURES)[number];

export interface FxCombo {
  atmosphere?: Atmosphere | null;
  /** A second air effect layered with the first (fog + rain). */
  atmosphere2?: Atmosphere | null;
  light?: Light | null;
  texture?: Texture | null;
}

export interface FxInfo {
  label: string;
  fits: string;
}

export const ATMOSPHERE_INFO: Record<Atmosphere, FxInfo> = {
  dust: { label: "Dust in the light", fits: "Quiet dramas, westerns, period pieces, old houses, memory" },
  snow: { label: "Snowfall", fits: "Winter, Christmas, the cold north, isolation" },
  rain: { label: "Storm rain", fits: "Noir, thrillers, storms, the city at night" },
  "rain-glass": { label: "Rain on glass", fits: "Melancholy romance, grief, waiting, looking out a window" },
  ash: { label: "Falling ash", fits: "Post-apocalypse, war's aftermath, disaster, ruins" },
  embers: { label: "Embers", fits: "Fire, forges, dragons, battle at night, revolution" },
  fireflies: { label: "Fireflies", fits: "Summer nights, coming of age, enchanted woods, nostalgia" },
  petals: { label: "Falling petals", fits: "Romance, spring, Japan, weddings, first love" },
  leaves: { label: "Autumn leaves", fits: "Autumn, school terms, endings, small towns, Halloween season" },
  bubbles: { label: "Rising bubbles", fits: "Under the sea, oceans, diving, aquatic creatures" },
  sand: { label: "Blowing sand", fits: "Deserts, wastelands, sandstorms, ancient empires" },
  spores: { label: "Drifting spores", fits: "Alien worlds, infection, the uncanny, other dimensions" },
  stars: { label: "Starfield", fits: "Space travel, astronauts, the cosmos, wonder at the night sky" },
  confetti: { label: "Confetti", fits: "Comedies of celebration, musicals, parties, sports wins" },
  lanterns: { label: "Floating lanterns", fits: "Festivals, wishes, fairy tales, Asian folklore, spirits" },
  orbs: { label: "Glowing orbs", fits: "Emotions, magic, dreams, memory, family animation" },
  smoke: { label: "Smoke", fits: "Crime, gangsters, jazz clubs, interrogations, the old West" },
  fog: { label: "Ground fog", fits: "Horror, gothic, moors, mysteries, the supernatural" },
};

export const LIGHT_INFO: Record<Light, FxInfo> = {
  "god-rays": { label: "God rays", fits: "Epics, fantasy kingdoms, faith, awe, ruins in sunlight" },
  "lens-flare": { label: "Anamorphic flare", fits: "Sci-fi blockbusters, spaceships, big action" },
  projector: { label: "Projector flicker", fits: "Classic and silent-era films, nostalgia for cinema" },
  neon: { label: "Neon", fits: "Cyberpunk, the 80s, nightlife, Tokyo, Vegas, synthwave" },
  police: { label: "Police lights", fits: "Cop dramas, crime scenes, chases, procedurals" },
  lightning: { label: "Lightning", fits: "Gothic horror, storms, mad science, the monstrous" },
  candle: { label: "Candlelight", fits: "Period dramas, castles, vampires, quiet intimacy" },
  caustics: { label: "Water light", fits: "Oceans, pools, summer heat, underwater worlds" },
  aurora: { label: "Aurora", fits: "The far north, magic, wonder, cosmic fantasy" },
  sunset: { label: "Golden hour", fits: "Westerns, road movies, endings, summer romance" },
  searchlight: { label: "Searchlight", fits: "War, prison breaks, heists, dystopias" },
  spotlight: { label: "Stage spotlight", fits: "Musicals, theater, stand-up, fame, performance" },
};

export const TEXTURE_INFO: Record<Texture, FxInfo> = {
  grain: { label: "Film grain", fits: "Anything shot on film; the default" },
  vhs: { label: "VHS tape", fits: "The 80s and 90s, found footage, retro horror" },
  crt: { label: "CRT scanlines", fits: "Hackers, video games, retro tech, TV itself" },
  halftone: { label: "Comic halftone", fits: "Comic books, superheroes, pop art, stylized animation" },
  glitch: { label: "Digital glitch", fits: "Simulations, AI, hacking, the internet, dystopian tech" },
  paper: { label: "Paper", fits: "Hand-drawn animation, storybooks, letters, literary adaptations" },
  vignette: { label: "Closing vignette", fits: "Psychological thrillers, paranoia, claustrophobia" },
  chromatic: { label: "Color fringe", fits: "Dreams, drugs, altered states, surreal cinema" },
  sepia: { label: "Sepia", fits: "Period pieces, the Old West, history, faded photographs" },
};

/**
 * Per-layer settings a title look can give an air effect (types:
 * src/lib/title-looks/types.ts LayerSettings; mapping:
 * particles/settings.ts and particles/look.ts). Unset = today's look.
 *   intensity, density, speed, scale, seed: every kind.
 *   color: the tint. Rain really tints its streaks ("warm" = backlit
 *     gold-white, bright near a light at the top of the picture side and dim
 *     away from it; "cool" = blue-white; "accent"/"secondary" = the page's
 *     color). Confetti limits its palette to it ("warm" = gold and cream
 *     only). Unset or "white" rain is today's blue-grey.
 *   wind: drifting kinds take it as a direction (clockwise from blowing
 *     right, 180 = blowing left). Rain takes it as its SLANT, degrees off
 *     vertical: positive falls to the right (top-left to bottom-right),
 *     negative to the left, clamped to +-50; gusts swing it 0.1 rad.
 *   mist: false turns off a kind's built-in mist/haze sheets (rain, sand).
 *   band: { from, to } as shares of the hero height from the top keeps the
 *     layer to that part of the hero, feathered at its inner edges (e.g.
 *     { from: 0.7, to: 1 } = the bottom 30%). A CSS mask on the canvas: it
 *     costs nothing per frame, and particles outside it are still simulated.
 *
 * Where an air effect lives. All air (except rain on glass, which refracts the
 * picture) is drawn on the STAGE layer: behind the logo and text, over the
 * backdrop. "stage" kinds gather in the empty space around the title and fade
 * out over the picture; "full" kinds (weather) cover the whole hero.
 */
export type AtmosphereZone = "stage" | "full";

export const ATMOSPHERE_ZONE: Record<Atmosphere, AtmosphereZone> = {
  dust: "stage",
  snow: "full",
  rain: "full",
  "rain-glass": "full",
  ash: "stage",
  embers: "stage",
  fireflies: "stage",
  petals: "stage",
  leaves: "stage",
  bubbles: "stage",
  sand: "full",
  spores: "stage",
  stars: "stage",
  confetti: "stage",
  lanterns: "stage",
  orbs: "stage",
  smoke: "stage",
  fog: "stage",
};

/**
 * Lights drawn on the STAGE layer (behind the title, fading out over the
 * picture) instead of over the whole hero. The aurora covered the picture.
 */
export const STAGE_LIGHTS: readonly Light[] = ["aurora"];
