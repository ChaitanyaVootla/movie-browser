/**
 * Hand-made skins for a few big titles. A skin can fix the palette (when the
 * poster's colors are not the film's colors), pick the ambience, and add its
 * own hero art (`components/features/title-theme/title-skin.tsx`).
 *
 * Everything here is our own drawing in CSS: no studio logos, fonts or art
 * beyond what TMDB already serves for the title.
 */

import type { TitlePalette } from "./palette";

export const SKIN_IDS = [
  "alien-egg",
  "amber",
  "balloons",
  "bats",
  "black-hole",
  "briefcase",
  "christmas-lights",
  "code-rain",
  "compass",
  "cowboy-hat",
  "dalgona",
  "diary",
  "doodles",
  "dune",
  "eywa-wisps",
  "feather",
  "flux",
  "frost",
  "goblet-fire",
  "golden-snitch",
  "hawkmoth",
  "hud",
  "idol",
  "joker-card",
  "marbles",
  "memory-orbs",
  "mixtape",
  "mjolnir",
  "one-ring",
  "paint-can",
  "raven",
  "rose",
  "saber",
  "seedling",
  "shield",
  "sling-ring",
  "snap-dust",
  "soot-sprites",
  "tesseract",
  "time-turner",
  "totem",
  "tumbleweed",
  "web",
  "wheat",
] as const;
export type SkinId = (typeof SKIN_IDS)[number];

/**
 * Skins registered but still being built: their component renders nothing yet.
 * The review page (/design/title-fx/top) lists their titles as "in progress"
 * instead of under the live props. Remove an id when its prop ships.
 */
export const SKINS_IN_PROGRESS: ReadonlySet<SkinId> = new Set<SkinId>([
  "alien-egg",
  "hawkmoth",
  "rose",
  "bats",
]);

export interface TitleSkinDef {
  id: SkinId;
  /**
   * Where the art goes. "behind-title": inside the hero's text layer, under the
   * logo (the hero's backdrop is its own stacking context, so art meant to sit
   * between backdrop and text has to live there). "overlay": over the whole
   * hero, art and text included.
   */
  slot: "behind-title" | "overlay";
  palette?: TitlePalette;
  hideAmbience?: boolean;
}

const SKINS: Record<string, TitleSkinDef> = {
  // Interstellar: Gargantua lensing a real starfield; gold in the disk only.
  "movie:157336": {
    id: "black-hole",
    slot: "behind-title",
    palette: {
      accentDark: { l: 0.82, c: 0.15, h: 72 },
      accentLight: { l: 0.52, c: 0.13, h: 65 },
      secondary: { l: 0.78, c: 0.09, h: 230 },
      // Space is black (barely blue); the gold lives in the disk only.
      tint: { l: 0.11, c: 0.012, h: 260 },
      mono: false,
      source: "skin",
    },
  },
  // Stranger Things: string lights across the top that blink in turn, and red.
  "series:66732": {
    id: "christmas-lights",
    slot: "overlay",
    palette: {
      accentDark: { l: 0.64, c: 0.23, h: 25 },
      accentLight: { l: 0.5, c: 0.2, h: 25 },
      secondary: { l: 0.72, c: 0.12, h: 250 },
      tint: { l: 0.2, c: 0.05, h: 20 },
      mono: false,
      source: "skin",
    },
  },
  // Dune and Dune: Part Two: the logo as loose sand that the wind takes on
  // scroll, and a sandworm breaching in the empty sand beside it. No fixed
  // palette: the art's own colours are already the desert's.
  "movie:438631": { id: "dune", slot: "behind-title" },
  "movie:693134": { id: "dune", slot: "behind-title" },
  // Avatar and The Way of Water: woodsprites (seeds of the Tree of Souls)
  // drifting beside the title that come to the visitor's pointer. Over the
  // whole hero, so they can follow it across the art. Palette is authored.
  "movie:19995": { id: "eywa-wisps", slot: "overlay" },
  "movie:76600": { id: "eywa-wisps", slot: "overlay" },
  // The eight Harry Potter films: the Golden Snitch darts about the hero and
  // can be caught. Over the whole hero, so it can fly across the art and
  // behind the title. Palettes are authored; the specs set a darker `mood`
  // for the later films.
  "movie:671": { id: "golden-snitch", slot: "overlay" },
  "movie:675": { id: "golden-snitch", slot: "overlay" },
  "movie:767": { id: "golden-snitch", slot: "overlay" },
  "movie:12444": { id: "golden-snitch", slot: "overlay" },
  "movie:12445": { id: "golden-snitch", slot: "overlay" },
  // The Matrix: falling green code over a live-action still.
  "movie:603": { id: "code-rain", slot: "behind-title" },
  // Inception: Cobb's spinning top on the roof, wobbling, never falling.
  "movie:27205": { id: "totem", slot: "overlay" },
  // Forrest Gump: the white feather on the wind; the pointer is the wind.
  "movie:13": { id: "feather", slot: "overlay" },
  // The Lord of the Rings: the One Ring comes to you. `mood` heats it per film.
  "movie:120": { id: "one-ring", slot: "overlay" },
  "movie:121": { id: "one-ring", slot: "overlay" },
  "movie:122": { id: "one-ring", slot: "overlay" },
  // Infinity War: the snap takes half the logo; Endgame (variant "return") brings it back.
  "movie:299536": { id: "snap-dust", slot: "behind-title" },
  "movie:299534": { id: "snap-dust", slot: "behind-title" },
  // The Dark Knight: the Joker's calling card falls, lands, and burns.
  "movie:155": { id: "joker-card", slot: "overlay" },
  // Deadpool: red-crayon doodles drawn on our page (he breaks the fourth wall).
  "movie:293660": { id: "doodles", slot: "overlay" },
  // Guardians of the Galaxy: Quill's mixtape floating in zero-g; scroll winds the tape.
  "movie:118340": { id: "mixtape", slot: "overlay" },
  // Iron Man: JARVIS's head-up display tracks and locks on.
  "movie:1726": { id: "hud", slot: "overlay" },
  // The Avengers: the Tesseract.
  "movie:24428": { id: "tesseract", slot: "overlay" },
  // Up: the bunch of balloons tied to the logo; drag them and they swing back.
  "movie:14160": { id: "balloons", slot: "overlay" },
  // Star Wars: Luke's lightsaber under the title; its blade extends and lights our logo.
  "movie:11": { id: "saber", slot: "overlay" },
  // Prisoner of Azkaban: the Time-Turner; scroll runs time forward and back.
  "movie:673": { id: "time-turner", slot: "overlay" },
  // Spirited Away: a shy crowd of soot sprites carrying coal; they swarm to thrown candy.
  "movie:129": { id: "soot-sprites", slot: "overlay" },
  // Back to the Future: the flux capacitor; its light chase follows pointer and scroll speed until it fires.
  "movie:105": { id: "flux", slot: "overlay" },
  // Pirates: Jack's compass; the needle hunts, overshoots and settles on what you want.
  "movie:22": { id: "compass", slot: "overlay" },
  // Chamber of Secrets: Riddle's diary; write with the pointer, the ink soaks in and it writes back.
  "movie:672": { id: "diary", slot: "overlay" },
  // Frozen: fern frost grows in from the edge and where the pointer rests, then melts back.
  "movie:109445": { id: "frost", slot: "overlay" },
  // Goblet of Fire: the Goblet's blue flame leans from the pointer, turns red and throws a burning scrap.
  "movie:674": { id: "goblet-fire", slot: "overlay" },
  // Inside Out: glowing memory orbs roll along the letter tops and turn blue under a resting pointer.
  "movie:150540": { id: "memory-orbs", slot: "overlay" },
  // Thor: Mjolnir stands on the logo, will not be dragged, flies to a click and back.
  "movie:10195": { id: "mjolnir", slot: "overlay" },
  // Spider-Man: Homecoming: elastic web strands strung from the letters; a click shoots a new line.
  "movie:315635": { id: "web", slot: "overlay" },
  // Doctor Strange: circle the pointer and a ring of sparks opens.
  "movie:284052": { id: "sling-ring", slot: "overlay" },
  // Gladiator: wheat stalks behind the text that part under the passing hand.
  "movie:98": { id: "wheat", slot: "behind-title" },
  "movie:862": { id: "cowboy-hat", slot: "overlay" }, // Toy Story: Dec 11 batch (the builder may change the slot)
  "movie:1771": { id: "shield", slot: "overlay" }, // Captain America: The First Avenger: Dec 11 batch (the builder may change the slot)
  "movie:85": { id: "idol", slot: "overlay" }, // Raiders of the Lost Ark: Dec 11 batch (the builder may change the slot)
  "movie:872585": { id: "marbles", slot: "overlay" }, // Oppenheimer: Dec 11 batch (the builder may change the slot)
  "movie:348": { id: "alien-egg", slot: "overlay" }, // Alien: Dec 11 batch (the builder may change the slot)
  "movie:274": { id: "hawkmoth", slot: "overlay" }, // The Silence of the Lambs: Dec 11 batch (the builder may change the slot)
  "movie:321612": { id: "rose", slot: "overlay" }, // Beauty and the Beast: Dec 11 batch (the builder may change the slot)
  "movie:272": { id: "bats", slot: "overlay" }, // Batman Begins: Dec 11 batch (the builder may change the slot)
  "movie:329": { id: "amber", slot: "overlay" }, // Jurassic Park: Dec 10 batch (the builder may change the slot)
  "movie:680": { id: "briefcase", slot: "overlay" }, // Pulp Fiction: Dec 10 batch (the builder may change the slot)
  "series:93405": { id: "dalgona", slot: "overlay" }, // Squid Game: Dec 10 batch (the builder may change the slot)
  "movie:771": { id: "paint-can", slot: "overlay" }, // Home Alone: Dec 10 batch (the builder may change the slot)
  "series:1399": { id: "raven", slot: "overlay" }, // Game of Thrones: Dec 10 batch (the builder may change the slot)
  "movie:10681": { id: "seedling", slot: "overlay" }, // WALL·E: Dec 10 batch (the builder may change the slot)
  // Breaking Bad: a tumbleweed blowing across the desert floor.
  "series:1396": { id: "tumbleweed", slot: "behind-title" },
};

export function getTitleSkin(mediaType: "movie" | "series", id: number): TitleSkinDef | null {
  return SKINS[`${mediaType}:${id}`] ?? null;
}
