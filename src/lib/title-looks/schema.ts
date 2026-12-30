import { z } from "zod";
import { ATMOSPHERES, LIGHTS, TEXTURES } from "@/lib/title-fx/catalog";
import { SKIN_IDS } from "@/lib/title-theme/skins";
import { HEX_COLOR, HEX_COLOR_LIST, PRESET_IDS } from "./presets";

const lch = z.object({
  l: z.number().min(0).max(1),
  c: z.number().min(0).max(0.4),
  h: z.number().min(0).max(360),
});

const settingsShape = {
  intensity: z.number().min(0).max(1.5).optional(),
  density: z.number().min(0).max(2).optional(),
  speed: z.number().min(0.25).max(2).optional(),
  scale: z.number().min(0.5).max(2).optional(),
  color: z.enum(["accent", "secondary", "white", "warm", "cool"]).optional(),
  zone: z.enum(["stage", "full", "picture"]).optional(),
  wind: z.number().min(-360).max(360).optional(),
  seed: z.number().int().optional(),
};

function layer<const K extends readonly [string, ...string[]]>(kinds: K) {
  return z.object({ kind: z.enum(kinds), ...settingsShape }).strict();
}

/** A vertical band, shares of the hero height from the top: 0 <= from < to <= 1. */
export const bandSchema = z
  .object({ from: z.number().min(0).max(1), to: z.number().min(0).max(1) })
  .strict()
  .refine((b) => b.to - b.from >= 0.05, { message: "band.to must be at least 0.05 more than band.from" });

/** Settings only air layers take (lights and film have no mist or band). */
const airShape = {
  mist: z.boolean().optional(),
  band: bandSchema.optional(),
};

const air = z.object({ kind: z.enum(ATMOSPHERES), ...settingsShape, ...airShape }).strict();
const light = layer(LIGHTS);
const film = layer(TEXTURES);

const unit = z.number().min(0).max(1);
const backdrop = z
  .object({ tmdbPath: z.string().startsWith("/"), focal: z.object({ x: unit, y: unit }).optional() })
  .strict();
const logo = z
  .object({ tmdbPath: z.string().startsWith("/"), scale: z.number().min(0.6).max(1.4).optional(), stretch: z.boolean().optional() })
  .strict();
const skin = z
  .object({
    id: z.enum(SKIN_IDS),
    params: z.record(z.string(), z.union([z.number(), z.string()])).optional(),
    slot: z.enum(["overlay", "behind-title"]).optional(),
  })
  .strict();

/** Preset knobs (presets.ts `PresetKnobs`): the spec must be in range; expansion clamps again. */
const knobShape = {
  intensity: z.number().min(0).max(1.5).optional(),
  density: z.number().min(0).max(2).optional(),
  speed: z.number().min(0.25).max(2).optional(),
  scale: z.number().min(0.5).max(2).optional(),
  wind: z.number().min(-360).max(360).optional(),
  color: z.enum(["accent", "secondary", "white", "warm", "cool"]).optional(),
  zone: z.enum(["stage", "full"]).optional(),
  band: bandSchema.optional(),
  mist: z.boolean().optional(),
  seed: z.number().int().optional(),
  tint: z.string().regex(HEX_COLOR).optional(),
  amount: z.number().min(0).max(1.5).optional(),
  count: z.number().int().min(6).max(40).optional(),
  colors: z.string().regex(HEX_COLOR_LIST).optional(),
  faceX: unit.optional(),
  faceR: z.number().min(0).max(0.5).optional(),
};
export const presetKnobsSchema = z.object(knobShape).strict();
export const presetUseSchema = z.object({ id: z.enum(PRESET_IDS), ...knobShape }).strict();
const presetFields = {
  preset: z.enum(PRESET_IDS).optional(),
  quality: presetKnobsSchema.optional(),
  presets: z.array(presetUseSchema).min(1).max(4).optional(),
};
const qualityNeedsPreset = (l: { preset?: unknown; quality?: unknown }) => l.quality === undefined || l.preset !== undefined;
const qualityMessage = { message: "quality needs a preset" };
const usesPreset = (l: { preset?: unknown; presets?: unknown }) => l.preset !== undefined || l.presets !== undefined;

const head = {
  key: z.string().regex(/^(movie|series):\d+$/),
  version: z.number().int().min(1),
  frozenAt: z.string().regex(/^\d{4}-\d{2}-\d{2}/),
  tier: z.enum(["cream", "top"]),
  notes: z.string().min(1),
};

/** Loose: any field may be missing (falls back to the algorithm). */
export const titleLookSchema = z
  .object({
    ...head,
    images: z
      .object({ backdrop: backdrop.nullable().optional(), logo: logo.nullable().optional() })
      .strict()
      .optional(),
    palette: z
      .object({
        accent: lch.nullable().optional(),
        secondary: lch.nullable().optional(),
        base: lch.nullable().optional(),
      })
      .strict()
      .optional(),
    layers: z
      .object({
        air: z.array(air).max(2).optional(),
        light: light.nullable().optional(),
        film: film.nullable().optional(),
        skin: skin.nullable().optional(),
        ...presetFields,
      })
      .strict()
      .refine(qualityNeedsPreset, qualityMessage)
      .optional(),
  })
  .strict();

/** Control set: every field present; `null` means "none"/"auto". */
export const strictTitleLookSchema = z
  .object({
    ...head,
    images: z.object({ backdrop: backdrop.nullable(), logo: logo.nullable() }).strict(),
    palette: z
      .object({ accent: lch.nullable(), secondary: lch.nullable(), base: lch.nullable() })
      .strict(),
    // Every slot present, or a look built from presets (unfilled slots are none).
    layers: z.union([
      z
        .object({
          air: z.array(air).max(2),
          light: light.nullable(),
          film: film.nullable(),
          skin: skin.nullable(),
        })
        .strict(),
      z
        .object({
          air: z.array(air).max(2).optional(),
          light: light.nullable().optional(),
          film: film.nullable().optional(),
          skin: skin.nullable().optional(),
          ...presetFields,
        })
        .strict()
        .refine(usesPreset, { message: "a partial layers object needs a preset" })
        .refine(qualityNeedsPreset, qualityMessage),
    ]),
  })
  .strict();
