/**
 * Atmosphere and effect PRESETS for title looks: named, tuned recipes that an
 * author assembles and adjusts with a few knobs, instead of hand-tuning raw
 * layers for every title.
 *
 *   layers: { preset: "storm", quality: { intensity: 0.8, density: 0.6 } }
 *   layers: { presets: [{ id: "snow", wind: 30 }, { id: "film-grain", amount: 0.6 }] }
 *
 * A preset EXPANDS to today's layers (air / light / film / skin), so the
 * renderer, the cost model and the schema see nothing new. Rules:
 *   - Raw layers win: a slot the spec sets itself (`air`, `light`, `film`,
 *     `skin`) is never touched by a preset.
 *   - A look that uses a preset is fully authored: a slot that neither a preset
 *     nor the spec fills is NONE (no air, no light, no film, no skin), never the
 *     algorithm's pick.
 *   - Presets are applied in order; the first preset that fills light / film /
 *     skin keeps it; air layers are collected in order, at most two.
 *   - Knobs are ABSOLUTE values in the units of `LayerSettings` (types.ts), so
 *     the known-good tables in recipe.md read straight across. A knob a preset
 *     does not list is ignored. Out-of-range knobs are clamped here (the schema
 *     rejects them in a spec).
 *   - `seed` defaults to the title's id, so every title gets its own, stable scene.
 *
 * Known-good defaults come from recipe.md's tables and the spec / atmosphere /
 * engine-gaps reports (Dec 7-10 2026). Each preset says which stills it suits
 * and how it is known to fail. The recipe's bar still applies: a preset is a
 * starting point for the still in front of you, not a genre default.
 */

import type { Atmosphere, Light, Texture } from "@/lib/title-fx/catalog";
import type { SkinId } from "@/lib/title-theme/skins";
import type { LayerSettings, LayerSpec, TitleLook } from "./types";

export const PRESET_IDS = [
  "rain",
  "drizzle",
  "storm",
  "thunder",
  "fog-low",
  "mist",
  "snow",
  "blizzard",
  "stars",
  "dust-motes",
  "embers",
  "petals",
  "leaves",
  "confetti",
  "smoke",
  "film-grain",
  "vignette",
  "projector",
  "desert-wind",
  "string-lights",
] as const;
export type PresetId = (typeof PRESET_IDS)[number];

export interface Band {
  from: number;
  to: number;
}

/** The human knobs. Which ones a preset reads is listed in its `knobs`. */
export interface PresetKnobs {
  /** 0-1.5. Air / light / film strength; desert-wind: wind strength. */
  intensity?: number;
  /** 0-2. Particle count (cost follows it); desert-wind: how often one crosses. */
  density?: number;
  /** 0.25-2. */
  speed?: number;
  /** 0.5-2. Particle size. */
  scale?: number;
  /** Degrees. Rain: slant off vertical (+ right, - left, clamped to 50). Others: compass (0 = blowing right, 180 = left). */
  wind?: number;
  color?: LayerSettings["color"];
  zone?: "stage" | "full";
  /** Air: shares of the hero height from the top. desert-wind: the floor, as shares of the PICTURE height (horizon, near ground). */
  band?: Band;
  /** Air: the kind's built-in mist sheets (rain presets default to off). */
  mist?: boolean;
  seed?: number;
  /** Skins: one colour, "#rrggbb" (desert-wind recolours its straw and dust; string-lights makes every bulb this colour). */
  tint?: string;
  /** 0-1.5. Film presets: the treatment's strength (wins over `intensity`). */
  amount?: number;
  /** string-lights: number of bulbs, 6-40. */
  count?: number;
  /** string-lights: bulb colours, "#rrggbb,#rrggbb,...". */
  colors?: string;
  /** desert-wind: the subject to pass behind, picture shares (centre x and half-width). */
  faceX?: number;
  faceR?: number;
}

export interface PresetUse extends PresetKnobs {
  id: PresetId;
}

export type PresetSkin = {
  id: SkinId;
  params: Record<string, number | string>;
  slot: "overlay" | "behind-title";
};

/** What one preset expands to: the same slots a spec has. */
export interface PresetLayers {
  air?: LayerSpec<Atmosphere>[];
  light?: LayerSpec<Light>;
  film?: LayerSpec<Texture>;
  skin?: PresetSkin;
}

export interface PresetContext {
  /** Default seed: the title's id. */
  seed: number;
  /** The spec's backdrop focal point (desert-wind's default subject). */
  focal: { x: number; y: number } | null;
}

export interface PresetDef {
  label: string;
  /** One line: what it expands to. */
  expands: string;
  knobs: readonly (keyof PresetKnobs)[];
  suits: string;
  avoid: string;
  build: (k: PresetKnobs, ctx: PresetContext) => PresetLayers;
}

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
export const HEX_COLOR_LIST = /^#[0-9a-fA-F]{6}(,#[0-9a-fA-F]{6})*$/;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Clamps every knob into its range; drops a malformed band, tint or colour list. */
export function clampKnobs(k: PresetKnobs): PresetKnobs {
  const out: PresetKnobs = {};
  const n = (v: number | undefined, lo: number, hi: number) =>
    v !== undefined && Number.isFinite(v) ? clamp(v, lo, hi) : undefined;
  const set = <K extends keyof PresetKnobs>(key: K, v: PresetKnobs[K] | undefined) => {
    if (v !== undefined) out[key] = v;
  };
  set("intensity", n(k.intensity, 0, 1.5));
  set("density", n(k.density, 0, 2));
  set("speed", n(k.speed, 0.25, 2));
  set("scale", n(k.scale, 0.5, 2));
  set("wind", n(k.wind, -360, 360));
  set("color", k.color);
  set("zone", k.zone);
  if (k.band) {
    const from = clamp(k.band.from, 0, 1);
    const to = clamp(k.band.to, 0, 1);
    if (to - from >= 0.05) out.band = { from, to };
  }
  set("mist", k.mist);
  set("seed", k.seed !== undefined && Number.isInteger(k.seed) ? k.seed : undefined);
  set("tint", k.tint && HEX_COLOR.test(k.tint) ? k.tint : undefined);
  set("amount", n(k.amount, 0, 1.5));
  const count = n(k.count, 6, 40);
  set("count", count === undefined ? undefined : Math.round(count));
  set("colors", k.colors && HEX_COLOR_LIST.test(k.colors) ? k.colors : undefined);
  set("faceX", n(k.faceX, 0, 1));
  set("faceR", n(k.faceR, 0, 0.5));
  return out;
}

type AirBase = Omit<LayerSpec<Atmosphere>, "kind" | "seed">;

/** One air layer: the preset's tuning, then the knobs over it, then the seed. */
function air(kind: Atmosphere, base: AirBase, k: PresetKnobs, ctx: PresetContext): LayerSpec<Atmosphere> {
  const out: LayerSpec<Atmosphere> = { kind, ...base };
  if (k.intensity !== undefined) out.intensity = k.intensity;
  if (k.density !== undefined) out.density = k.density;
  if (k.speed !== undefined) out.speed = k.speed;
  if (k.scale !== undefined) out.scale = k.scale;
  if (k.color !== undefined) out.color = k.color;
  if (k.zone !== undefined) out.zone = k.zone;
  if (k.band !== undefined) out.band = k.band;
  if (k.mist !== undefined) out.mist = k.mist;
  if (k.wind !== undefined) out.wind = kind === "rain" ? clamp(k.wind, -50, 50) : k.wind;
  out.seed = k.seed ?? ctx.seed;
  return out;
}

/** A light or film layer: intensity only (the knob wins). */
function flat<K extends Light | Texture>(kind: K, intensity: number | undefined, knob: number | undefined): LayerSpec<K> {
  const v = knob ?? intensity;
  return v === undefined ? { kind } : { kind, intensity: v };
}

/**
 * desert-wind's floor: tumbleweed params are picture shares; its parser clamps
 * them (horizon 0.3-0.9, ground 0.5-1) and keeps ground 0.06 under the horizon.
 */
const DESERT_FLOOR: Band = { from: 0.7, to: 0.94 };
/** Half-width of the subject tumbleweeds pass behind, when only a focal x is known. */
const DESERT_SUBJECT_R = 0.13;

function desertWind(k: PresetKnobs, ctx: PresetContext): PresetLayers {
  const floor = k.band ?? DESERT_FLOOR;
  const density = clamp(k.density ?? 1, 0.25, 2);
  const rad = ((k.wind ?? 0) * Math.PI) / 180;
  const params: Record<string, number | string> = {
    horizon: floor.from,
    ground: floor.to,
    wind: Math.cos(rad) < -1e-9 ? -1 : 1,
    strength: k.intensity ?? 1,
    minGap: Math.round((8 / density) * 10) / 10,
    maxGap: Math.round((20 / density) * 10) / 10,
  };
  const faceX = k.faceX ?? ctx.focal?.x;
  if (faceX !== undefined) {
    const r = k.faceR ?? DESERT_SUBJECT_R;
    params.subjectLeft = clamp(faceX - r, 0, 1);
    params.subjectRight = clamp(faceX + r, 0, 1);
    params.subjectFoot = clamp(floor.to - 0.01, 0.5, 1);
  } else {
    // Nothing to pass behind: an empty span at the picture's right edge.
    params.subjectLeft = 1;
    params.subjectRight = 1;
    params.subjectFoot = 1;
  }
  if (k.tint) params.tint = k.tint;
  return { air: [], skin: { id: "tumbleweed", params, slot: "behind-title" } };
}

function stringLights(k: PresetKnobs): PresetLayers {
  const params: Record<string, number | string> = {};
  if (k.count !== undefined) params.count = k.count;
  const colors = k.colors ?? k.tint;
  if (colors) params.colors = colors;
  return { air: [], skin: { id: "christmas-lights", params, slot: "overlay" } };
}

const COMMON_AIR = ["intensity", "density", "speed", "scale", "wind", "color", "zone", "band", "seed"] as const;

export const PRESETS: Record<PresetId, PresetDef> = {
  rain: {
    label: "Rain",
    expands: "air rain, full, 1.0 / 0.45, speed 1.2, slant 18, cool, no mist",
    knobs: [...COMMON_AIR, "mist"],
    suits: "A still that shows rain, or a dark portrait in a film where it rains in every scene.",
    avoid: "Unset colour on a warm still reads grey-blue; slanting against the still's own streaks (measure `wind`); a clear-daylight still.",
    build: (k, c) => ({
      air: [air("rain", { zone: "full", intensity: 1, density: 0.45, speed: 1.2, wind: 18, color: "cool", mist: false }, k, c)],
    }),
  },
  drizzle: {
    label: "Drizzle",
    expands: "air rain, full, 0.7 / 0.3, speed 0.9, slant 8, cool, no mist",
    knobs: [...COMMON_AIR, "mist"],
    suits: "Grey, damp stills: light steady rain with no storm in it.",
    avoid: "Invisible on a bright still; same colour and slant traps as rain.",
    build: (k, c) => ({
      air: [air("rain", { zone: "full", intensity: 0.7, density: 0.3, speed: 0.9, wind: 8, color: "cool", mist: false }, k, c)],
    }),
  },
  storm: {
    label: "Storm",
    expands: "air rain, full, 1.2 / 0.8, speed 1.3, slant 22, cool, no mist + light lightning",
    knobs: [...COMMON_AIR, "mist"],
    suits: "A dark, stormy still with sky beside the title (Shutter Island's storm).",
    avoid: "Lightning vanishes into a bright or lit still and must never land on a face. Cost ~12.",
    build: (k, c) => ({
      air: [air("rain", { zone: "full", intensity: 1.2, density: 0.8, speed: 1.3, wind: 22, color: "cool", mist: false }, k, c)],
      light: flat("lightning", k.intensity === undefined ? undefined : clamp(k.intensity / 1.2, 0, 1.5), undefined),
    }),
  },
  thunder: {
    label: "Thunder",
    expands: "light lightning alone",
    knobs: ["intensity"],
    suits: "A dark sky with no rain in it; the storm is coming.",
    avoid: "A bright or already-lit still (it vanishes); a face under the flash.",
    build: (k) => ({ light: flat("lightning", undefined, k.intensity) }),
  },
  "fog-low": {
    label: "Low fog",
    expands: "air fog, 0.5, band 0.7-1",
    knobs: COMMON_AIR,
    suits: "Rarely: moors and graveyards where the still shows ground fog. Check the phone first.",
    avoid: "A grey bank behind the badges and the Watch row (3 of 3 uses failed this way). A misty still usually needs nothing.",
    build: (k, c) => ({ air: [air("fog", { intensity: 0.5, band: { from: 0.7, to: 1 } }, k, c)] }),
  },
  mist: {
    label: "Mist",
    expands: "air fog, 0.35, density 0.6, speed 0.5, band 0-0.7",
    knobs: COMMON_AIR,
    suits: "A faint, moving haze high in the frame, away from the buttons (Stranger Things' Upside Down fog).",
    avoid: "Reads as a grey wash behind the logo when raised; never on a clear still.",
    build: (k, c) => ({ air: [air("fog", { intensity: 0.35, density: 0.6, speed: 0.5, band: { from: 0, to: 0.7 } }, k, c)] }),
  },
  snow: {
    label: "Snow",
    expands: "air snow, full, 0.9 / 0.5, speed 0.6, scale 0.75, wind 20, cool",
    knobs: COMMON_AIR,
    suits: "The still is snow or the story's clock is winter (Game of Thrones, The Revenant, The Dark Knight Rises).",
    avoid: "Big bokeh discs beside the meta row at scale 1 (keep 0.75); a scatter of flakes below density 0.5.",
    build: (k, c) => ({
      air: [air("snow", { zone: "full", intensity: 0.9, density: 0.5, speed: 0.6, scale: 0.75, wind: 20, color: "cool" }, k, c)],
    }),
  },
  blizzard: {
    label: "Blizzard",
    expands: "air snow, full, 1.2 / 1.4, speed 1.5, scale 0.75, wind 40, cool",
    knobs: COMMON_AIR,
    suits: "Wind-driven snow you can see in the still: a whiteout, a storm on the mountain.",
    avoid: "Washes out a pale still; heavy (cost ~13). On a calm snowy still use snow.",
    build: (k, c) => ({
      air: [air("snow", { zone: "full", intensity: 1.2, density: 1.4, speed: 1.5, scale: 0.75, wind: 40, color: "cool" }, k, c)],
    }),
  },
  stars: {
    label: "Stars",
    expands: "air stars, stage, 1.3 / 1.4",
    knobs: COMMON_AIR,
    suits: "A night sky on the still's left that the stars continue (Star Wars, The Mandalorian).",
    avoid: "Generic on any space title; twinkle reads as a greeting card.",
    build: (k, c) => ({ air: [air("stars", { zone: "stage", intensity: 1.3, density: 1.4 }, k, c)] }),
  },
  "dust-motes": {
    label: "Dust motes",
    expands: "air dust, stage, 1.2 / 1.4, scale 1.2, warm",
    knobs: COMMON_AIR,
    suits: "An interior with a visible shaft of light, or hazy air you can see (Gladiator, Blade Runner 2049). With wind and speed 2 it reads as blowing grit.",
    avoid: "Invisible below intensity 1.0; on an outdoor or sea still it is motes hanging in a room (Titanic).",
    build: (k, c) => ({ air: [air("dust", { zone: "stage", intensity: 1.2, density: 1.4, scale: 1.2, color: "warm" }, k, c)] }),
  },
  embers: {
    label: "Embers",
    expands: "air embers, 1.0 / 0.5, scale 1.2",
    knobs: COMMON_AIR,
    suits: "ONLY a still that shows the fire they come from.",
    avoid: "The owner's named example of generic: battles, dragons, revolutions without fire in frame. Cost ~7.5.",
    build: (k, c) => ({ air: [air("embers", { intensity: 1, density: 0.5, scale: 1.2 }, k, c)] }),
  },
  petals: {
    label: "Petals",
    expands: "air petals, 1.0 / 0.7, speed 0.6, band 0-0.72",
    knobs: COMMON_AIR,
    suits: "The still shows blossom or petals in the air.",
    avoid: "Not yet proven in a top-25 render; watch for pieces by the Watch row (the band keeps them up).",
    build: (k, c) => ({ air: [air("petals", { intensity: 1, density: 0.7, speed: 0.6, band: { from: 0, to: 0.72 } }, k, c)] }),
  },
  leaves: {
    label: "Leaves",
    expands: "air leaves, 1.0 / 0.7, speed 0.6, band 0-0.72",
    knobs: COMMON_AIR,
    suits: "The still shows leaves on the ground and in the air (autumn).",
    avoid: "Not yet proven in a top-25 render; a genre default for 'autumn' is a fail.",
    build: (k, c) => ({ air: [air("leaves", { intensity: 1, density: 0.7, speed: 0.6, band: { from: 0, to: 0.72 } }, k, c)] }),
  },
  confetti: {
    label: "Confetti",
    expands: "air confetti, stage, 0.8 / 0.5, speed 0.6, warm (gold and cream)",
    knobs: COMMON_AIR,
    suits: "The still shows the party (The Wolf of Wall Street).",
    avoid: "Colour unset = a seven-colour party mix with mint and blue pieces.",
    build: (k, c) => ({ air: [air("confetti", { zone: "stage", intensity: 0.8, density: 0.5, speed: 0.6, color: "warm" }, k, c)] }),
  },
  smoke: {
    label: "Smoke",
    expands: "air smoke, 0.9 / 1.1",
    knobs: COMMON_AIR,
    suits: "A still already full of grey smoke (Peaky Blinders, The Walking Dead).",
    avoid: "Below 0.85: grey puffs by the Watch row and a wash behind the logo. Takes no colour from the still (blue backlit smoke comes out grey).",
    build: (k, c) => ({ air: [air("smoke", { intensity: 0.9, density: 1.1 }, k, c)] }),
  },
  "film-grain": {
    label: "Film grain",
    expands: "film grain 0.8",
    knobs: ["amount", "intensity"],
    suits: "Anything shot on film: 0.6-1.0 (1.0 for a rough print), 0.4 on a bright sky.",
    avoid: "Clean digital and animation.",
    build: (k) => ({ film: flat("grain", 0.8, k.amount ?? k.intensity) }),
  },
  vignette: {
    label: "Vignette",
    expands: "film vignette 0.5",
    knobs: ["amount", "intensity"],
    suits: "Paranoia and claustrophobia.",
    avoid: "Anything that should feel open; it reads as a filter over the film when strong.",
    build: (k) => ({ film: flat("vignette", 0.5, k.amount ?? k.intensity) }),
  },
  projector: {
    label: "Projector",
    expands: "light projector 0.35",
    knobs: ["intensity"],
    suits: "Films about film and the silent era. Pair with film-grain 1.0 for an old print.",
    avoid: "Above ~0.35 it starts to pulse on the buttons.",
    build: (k) => ({ light: flat("projector", 0.35, k.intensity) }),
  },
  "desert-wind": {
    label: "Desert wind",
    expands: "skin tumbleweed (rolling tumbleweeds with their own wind, dust and grit), no catalog air",
    knobs: ["intensity", "density", "wind", "band", "faceX", "faceR", "tint"],
    suits: "Westerns and deserts with a visible floor: band = { from: horizon, to: near ground } in PICTURE shares; the subject (faceX/faceR, else the focal x) is passed behind.",
    avoid: "A still with no ground line (sky, close-up). Breaking Bad keeps its own measured floor. Cost 10.",
    build: desertWind,
  },
  "string-lights": {
    label: "String lights",
    expands: "skin christmas-lights (a sagging string of blinking bulbs across the top), overlay, no catalog air",
    knobs: ["count", "colors", "tint"],
    suits: "Christmas, fairs, back yards, a kid's bedroom (Stranger Things): lights the still or the story has.",
    avoid: "A still whose top edge holds a face or the logo. Cost 10.",
    build: (k) => stringLights(k),
  },
};

/** The presets a spec's layers ask for, in order (`preset` + `quality` first, then `presets`). */
export function presetUses(layers: NonNullable<TitleLook["layers"]>): PresetUse[] {
  const uses: PresetUse[] = [];
  if (layers.preset) uses.push({ ...(layers.quality ?? {}), id: layers.preset });
  if (layers.presets) uses.push(...layers.presets);
  return uses;
}

export interface ExpandedLayers {
  air: LayerSpec<Atmosphere>[];
  light: LayerSpec<Light> | null;
  film: LayerSpec<Texture> | null;
  skin: PresetSkin | null;
}

/** Expands presets in order: air collected (at most two), first light / film / skin wins, unfilled = none. */
export function expandPresets(uses: readonly PresetUse[], ctx: PresetContext): ExpandedLayers {
  const out: ExpandedLayers = { air: [], light: null, film: null, skin: null };
  for (const use of uses) {
    const { id, ...knobs } = use;
    const def = PRESETS[id];
    if (!def) continue;
    const allowed = new Set<keyof PresetKnobs>(def.knobs);
    const clamped = clampKnobs(knobs);
    const read: PresetKnobs = {};
    for (const key of Object.keys(clamped) as (keyof PresetKnobs)[]) {
      if (allowed.has(key)) Object.assign(read, { [key]: clamped[key] });
    }
    const layers = def.build(read, ctx);
    if (layers.air) out.air.push(...layers.air);
    if (layers.light && !out.light) out.light = layers.light;
    if (layers.film && !out.film) out.film = layers.film;
    if (layers.skin && !out.skin) out.skin = layers.skin;
  }
  out.air = out.air.slice(0, 2);
  return out;
}

/** The seed and focal a look gives its presets. */
export function presetContext(look: Pick<TitleLook, "key" | "images">): PresetContext {
  const id = Number(look.key.split(":")[1]);
  return { seed: Number.isInteger(id) ? id : 0, focal: look.images?.backdrop?.focal ?? null };
}

/**
 * The look with its presets expanded into raw layers (raw slots win; the preset
 * fields are dropped). A look without presets is returned as is, so this is
 * idempotent and free for every existing spec.
 */
export function expandLook(look: TitleLook): TitleLook {
  const layers = look.layers;
  if (!layers) return look;
  const uses = presetUses(layers);
  if (uses.length === 0 && layers.preset === undefined && layers.quality === undefined && layers.presets === undefined) {
    return look;
  }
  const { preset: _p, quality: _q, presets: _ps, ...raw } = layers;
  void _p;
  void _q;
  void _ps;
  const got = expandPresets(uses, presetContext(look));
  return {
    ...look,
    layers: {
      air: raw.air !== undefined ? raw.air : got.air,
      light: raw.light !== undefined ? raw.light : got.light,
      film: raw.film !== undefined ? raw.film : got.film,
      skin: raw.skin !== undefined ? raw.skin : got.skin,
    },
  };
}
