/**
 * Choose a title's effect combination.
 *
 * Order of authority: an authored look spec (src/lib/title-looks, applied by the
 * caller), else a hand-picked combo for the title (CURATED), else conservative
 * rules over what we know (genres, release year, AI vibes/themes/hook, overview).
 *
 * The rules run on every title on the site (~800k), so they are built to say
 * nothing rather than something wrong (Dec 7 2026: The Avengers showed an
 * aurora because its AI vibes said "cosmic ego clash"):
 *   - Kinds that suit only specific films (CURATED_ONLY) never come from rules.
 *   - A rule fires only on a concrete setting phrase ("underwater", "Christmas",
 *     "astronaut"), matched as a whole word, often together with a genre. Mood
 *     and abstract words ("grief", "cosmic", "war", "emotional") never pick.
 *   - At most ONE air layer, no second air layer, and the only automatic light
 *     is the projector for films from 1950 or earlier.
 *   - Film stock: grain, or nothing for animation (it was never shot on film).
 *
 * Deterministic: the page is ISR-cached, so a title must always get the same
 * effects.
 */

import type { Atmosphere, FxCombo, Light, Texture } from "./catalog";

/**
 * Kinds that suit only specific films. Rules never return them; only a CURATED
 * entry (or an authored look) may.
 */
export const CURATED_ONLY = [
  "rain-glass",
  "aurora",
  "police",
  "lightning",
  "neon",
  "confetti",
  "spotlight",
  "searchlight",
  "vhs",
  "crt",
  "glitch",
  "halftone",
  "chromatic",
  "paper",
] as const;

type CuratedOnly = (typeof CURATED_ONLY)[number];
type AutoAtmosphere = Exclude<Atmosphere, CuratedOnly>;

const CURATED_ONLY_SET: ReadonlySet<string> = new Set(CURATED_ONLY);

/**
 * Hand-picked combos. Rules for adding one (owner review, Dec 7 2026): the
 * effect comes from the film's own imagery, at most one strong layer, nothing
 * that reads as a filter over the film, aurora never over the picture, police
 * only for plain cop stories, lightning only where it reads as lightning,
 * VHS/CRT only for films about tape or screens, no rain or aurora for
 * superhero films. Grain alone (or nothing, for animation) when nothing fits.
 */
export const CURATED: Record<string, FxCombo> = {
  // ---- Original 24 (Dec 6-7 2026). Several also have an authored look now.
  "movie:157336": { atmosphere: "dust", light: "god-rays", texture: "grain" }, // Interstellar: the farmhouse dust
  "movie:693134": { atmosphere: "sand", atmosphere2: "dust", light: "sunset", texture: "grain" }, // Dune: Part Two
  "movie:335984": { atmosphere: "rain", atmosphere2: "smoke", light: "neon", texture: "grain" }, // Blade Runner 2049
  "movie:76341": { atmosphere: "ash", light: "sunset", texture: "grain" }, // Mad Max: Fury Road
  "movie:76600": { atmosphere: "bubbles", light: "caustics", texture: null }, // Avatar: The Way of Water
  "movie:129": { atmosphere: "dust", light: "god-rays", texture: "paper" }, // Spirited Away: window light on the train
  "series:66732": { atmosphere: "fog", atmosphere2: null, light: "lightning", texture: null }, // Stranger Things
  // Joker: Arthur's cigarettes. Was smoke + police: not a cop story.
  "movie:475557": { atmosphere: "smoke", light: null, texture: "grain" },
  "movie:313369": { atmosphere: "orbs", light: "spotlight", texture: "grain" }, // La La Land
  "movie:109445": { atmosphere: "snow", atmosphere2: "fog", light: "aurora", texture: null }, // Frozen
  "movie:493922": { atmosphere: "fog", atmosphere2: "dust", light: "candle", texture: "vignette" }, // Hereditary
  "series:119051": { atmosphere: "fog", atmosphere2: "rain", light: "lightning", texture: "grain" }, // Wednesday
  "series:93405": { atmosphere: "dust", light: "searchlight", texture: "vignette" }, // Squid Game
  "movie:569094": { atmosphere: null, light: "neon", texture: "halftone" }, // Spider-Verse
  "series:126308": { atmosphere: "petals", light: "candle", texture: "grain" }, // Shogun
  "series:100088": { atmosphere: "spores", atmosphere2: "dust", light: "god-rays", texture: "grain" }, // The Last of Us
  "movie:872585": { atmosphere: "embers", light: "sunset", texture: "grain" }, // Oppenheimer
  "movie:346698": { atmosphere: "confetti", light: "neon", texture: null }, // Barbie
  // Inside Out 2: the memory orbs. Was orbs + aurora: no northern lights in this film.
  "movie:1022789": { atmosphere: "orbs", light: null, texture: null },
  "movie:414906": { atmosphere: "rain", atmosphere2: "smoke", light: "police", texture: "grain" }, // The Batman
  "movie:424": { atmosphere: "ash", light: "projector", texture: "grain" }, // Schindler's List
  "movie:496243": { atmosphere: "rain-glass", light: null, texture: "grain" }, // Parasite
  "series:1396": { atmosphere: "sand", light: "sunset", texture: "grain" }, // Breaking Bad
  "movie:120467": { atmosphere: "snow", light: "candle", texture: "paper" }, // The Grand Budapest Hotel

  // ---- Control-set titles without an authored look (Dec 7 2026).
  "movie:24428": { atmosphere: "embers", light: null, texture: "grain" }, // The Avengers: Manhattan burning in the Chitauri battle
  "movie:155": { atmosphere: "embers", light: null, texture: "grain" }, // The Dark Knight: the burning bat symbol, the burning pile of cash
  "movie:293660": { atmosphere: null, light: null, texture: "grain" }, // Deadpool: nothing fits without reading as a filter
  "movie:299536": { atmosphere: "ash", light: null, texture: "grain" }, // Avengers: Infinity War: the snap's drifting ash
  "movie:550": { atmosphere: "smoke", light: null, texture: "grain" }, // Fight Club: the smoke of the basement fights, Marla's cigarettes
  "movie:278": { atmosphere: null, light: null, texture: "grain" }, // The Shawshank Redemption: its still already rains; a rain layer fell over his face
  "movie:680": { atmosphere: "smoke", light: null, texture: "grain" }, // Pulp Fiction: Mia's cigarette at Jack Rabbit Slim's
  "movie:13": { atmosphere: "dust", light: null, texture: "grain" }, // Forrest Gump: a life remembered on a bench, dust on the running roads
  "movie:118340": { atmosphere: "stars", light: null, texture: "grain" }, // Guardians of the Galaxy: space opera
  "movie:299534": { atmosphere: "dust", light: null, texture: "grain" }, // Avengers: Endgame: the ruined compound's battlefield dust
  "movie:1726": { atmosphere: "embers", light: null, texture: "grain" }, // Iron Man: the Mark I forged in the cave
  "movie:68718": { atmosphere: "dust", light: null, texture: "grain" }, // Django Unchained: a western's dust
  "movie:106646": { atmosphere: "confetti", light: null, texture: "grain" }, // The Wolf of Wall Street: the Stratton Oakmont parties
  "movie:11324": { atmosphere: "fog", light: null, texture: "grain" }, // Shutter Island: the ferry out of the fog
  "movie:99861": { atmosphere: "dust", light: null, texture: "grain" }, // Avengers: Age of Ultron: rubble dust as Sokovia lifts
  "movie:49026": { atmosphere: "dust", light: null, texture: "grain" }, // The Dark Knight Rises: dust in the light of the Pit
  "movie:16869": { atmosphere: "smoke", light: null, texture: "grain" }, // Inglourious Basterds: Landa's pipe, the cinema's smoke
  "movie:271110": { atmosphere: null, light: null, texture: "grain" }, // Captain America: Civil War: nothing specific fits
  "movie:807": { atmosphere: null, light: null, texture: "grain" }, // Se7en: its rain fits, but rain covers the whole hero (faces); grain only
  "movie:315635": { atmosphere: null, light: null, texture: "grain" }, // Spider-Man: Homecoming: nothing specific fits
  "movie:284054": { atmosphere: null, light: null, texture: "grain" }, // Black Panther: nothing specific fits
  "movie:284052": { atmosphere: "embers", light: null, texture: "grain" }, // Doctor Strange: the sparks of the sling-ring portals
  "movie:68721": { atmosphere: null, light: null, texture: "grain" }, // Iron Man 3: Christmas snow fell over the faces of a warm poster; grain only
  "movie:150540": { atmosphere: "orbs", light: null, texture: null }, // Inside Out: the memory orbs
  "movie:70160": { atmosphere: "embers", light: null, texture: "grain" }, // The Hunger Games: the girl on fire
  "movie:238": { atmosphere: "smoke", light: null, texture: "grain" }, // The Godfather: smoke in the Corleone office
  "movie:283995": { atmosphere: "stars", light: null, texture: "grain" }, // Guardians of the Galaxy Vol. 2: space opera
  "movie:634649": { atmosphere: "embers", light: null, texture: "grain" }, // Spider-Man: No Way Home: Strange's spell sparks
  "movie:272": { atmosphere: null, light: null, texture: "grain" }, // Batman Begins: snow is only its first act, and covers the whole hero; grain only
  "movie:1771": { atmosphere: null, light: null, texture: "grain" }, // Captain America: The First Avenger: nothing fits (sepia would be a filter)
  "movie:10138": { atmosphere: null, light: null, texture: "grain" }, // Iron Man 2: nothing specific fits
  "movie:10195": { atmosphere: null, light: null, texture: "grain" }, // Thor: lightning fits, but no bolt read in 10 s of render and it strikes over the figure; grain only
  "movie:284053": { atmosphere: null, light: "neon", texture: "grain" }, // Thor: Ragnarok: Sakaar's 80s neon
  "movie:297761": { atmosphere: null, light: "neon", texture: "grain" }, // Suicide Squad: its pink and green neon
  "movie:14160": { atmosphere: "orbs", light: null, texture: null }, // Up: the balloons, out of focus, rising
  "movie:354912": { atmosphere: "lanterns", light: null, texture: null }, // Coco: the lights of Día de Muertos
  "movie:557": { atmosphere: null, light: null, texture: "grain" }, // Spider-Man (2002): nothing fits except rain, and not rain for a superhero
  "movie:245891": { atmosphere: null, light: "neon", texture: "grain" }, // John Wick: the Red Circle club
  "movie:102899": { atmosphere: null, light: null, texture: "grain" }, // Ant-Man: nothing specific fits
  "movie:297762": { atmosphere: "ash", light: null, texture: "grain" }, // Wonder Woman: No Man's Land, the trenches of WWI
  "movie:37165": { atmosphere: null, light: null, texture: "grain" }, // The Truman Show: a studio spotlight would fit, but it did not show over the sky still; grain only
  "movie:12": { atmosphere: "bubbles", light: null, texture: null }, // Finding Nemo: under the sea
  "movie:10681": { atmosphere: "dust", light: null, texture: null }, // WALL·E: the dust of the abandoned Earth
  "movie:263115": { atmosphere: "dust", light: null, texture: "grain" }, // Logan: a western on the border roads
  "movie:346364": { atmosphere: "fog", light: null, texture: "grain" }, // It: Derry's sewers and the dread
  "movie:862": { atmosphere: null, light: null, texture: null }, // Toy Story: nothing fits; digital animation, no grain
  "movie:100402": { atmosphere: null, light: null, texture: "grain" }, // Captain America: The Winter Soldier: nothing fits (no snow: the title is a name)
  "movie:210577": { atmosphere: null, light: null, texture: "grain" }, // Gone Girl: cold and still, nothing fits
  "movie:585": { atmosphere: null, light: null, texture: null }, // Monsters, Inc.: nothing fits; digital animation, no grain
  "series:63174": { atmosphere: "embers", light: null, texture: "grain" }, // Lucifer: the devil's hellfire
  "series:69050": { atmosphere: "fog", light: null, texture: "grain" }, // Riverdale: mist on Sweetwater River
  "series:85271": { atmosphere: null, light: null, texture: "grain" }, // WandaVision: a show about TV, but CRT read as a filter over the faces; grain only
  "series:1418": { atmosphere: null, light: null, texture: "grain" }, // The Big Bang Theory: nothing fits
  "series:71712": { atmosphere: null, light: null, texture: "grain" }, // The Good Doctor: nothing fits
  "series:84958": { atmosphere: null, light: null, texture: "grain" }, // Loki: nothing specific fits
  "series:60625": { atmosphere: "spores", light: null, texture: null }, // Rick and Morty: alien worlds, other dimensions
  "series:456": { atmosphere: null, light: null, texture: null }, // The Simpsons: nothing fits; animation, no grain
  "series:85552": { atmosphere: null, light: "neon", texture: "grain" }, // Euphoria: its purple and pink club light
  "series:1416": { atmosphere: null, light: null, texture: "grain" }, // Grey's Anatomy: nothing fits
  "series:18165": { atmosphere: "fog", light: null, texture: "grain" }, // The Vampire Diaries: the misty woods of Mystic Falls
  "series:1668": { atmosphere: null, light: null, texture: "grain" }, // Friends: nothing fits
  "series:76669": { atmosphere: null, light: null, texture: "grain" }, // Elite: nothing fits
};

export interface PickInput {
  mediaType: "movie" | "series";
  id: number;
  genres: string[];
  /** Release or first-air year. */
  year?: number | null;
  /** Kept for callers; the rules ignore mood (it never names a setting). */
  mood?: { pacing?: string | null; intensity?: string | null; tone?: string | null; emotional?: string | null } | null;
  /** AI vibes + themes + hook + overview. */
  words: string[];
  /** Black-and-white art: no colored particles. */
  mono?: boolean;
}

interface AirRule {
  id: AutoAtmosphere;
  /** Concrete setting phrases, whole words only. Must be a global regex. */
  words?: RegExp;
  /** Distinct-occurrence hits needed (default 1). */
  minHits?: number;
  /** The title must have one of these genres (a gate, not a score). */
  genres?: readonly string[];
  /** The genre alone is the signal (Western). */
  genreOnly?: boolean;
}

/**
 * Each rule names a SETTING the film is literally in, never a feeling. Order
 * breaks ties (more specific first). Every pattern is anchored on whole words:
 * the old prefix patterns matched "coping" as cop, "campaign" as camp,
 * "search" as sea, "staged" as stage.
 */
const AIR_RULES: AirRule[] = [
  {
    id: "bubbles",
    words: /\b(underwater|undersea|under the sea|ocean floor|seabed|sea floor|deep sea|coral reefs?|scuba|mermaids?)\b/g,
  },
  {
    id: "stars",
    words: /\b(astronauts?|outer space|space stations?|spacecraft|space shuttle|spacewalk|moon landing|lunar mission|cosmonauts?)\b/g,
  },
  { id: "spores", words: /\b(fung(us|al|i)|spores?|cordyceps|mycelium)\b/g },
  {
    id: "ash",
    words: /\b(post-apocalyptic|post apocalyptic|nuclear (war|holocaust|winter|fallout|apocalypse)|volcan(o|oes|ic)|eruption|pompeii)\b/g,
  },
  {
    id: "snow",
    words: /\b(christmas|xmas|blizzards?|snowstorms?|snowbound|snowed in|north pole|santa claus|antarctic(a)?|arctic|ski resort|(?<!nuclear )winter(?! soldier))\b/g,
  },
  { id: "sand", words: /\b(sandstorms?|sand dunes|sahara|arrakis)\b/g },
  // "desert" alone is a common word in a plot; two mentions, or the rule above.
  { id: "sand", words: /\b(deserts?|desert sands)\b/g, minHits: 2 },
  { id: "rain", words: /\b(monsoon|downpours?|torrential rain|rain-soaked|rainstorms?|hurricanes?|typhoons?)\b/g },
  { id: "petals", words: /\b(cherry blossoms?|sakura|hanami)\b/g },
  {
    id: "lanterns",
    words: /\b(lantern festival|sky lanterns|floating lanterns|paper lanterns|d[ií]a de (los )?muertos|lunar new year|chinese new year|mid-autumn festival)\b/g,
  },
  { id: "leaves", words: /\b(autumn|halloween|thanksgiving)\b/g },
  { id: "fireflies", words: /\bfireflies\b/g },
  { id: "embers", words: /\b(dragons?|blacksmiths?)\b/g, genres: ["Fantasy", "Sci-Fi & Fantasy"] },
  {
    id: "fog",
    words: /\b(haunted|haunting|ghosts?|ghostly|possessed|possession|exorcisms?|exorcist|demons?|demonic|s[ée]ances?|poltergeists?|witch(es|craft)?)\b/g,
    genres: ["Horror"],
  },
  {
    id: "smoke",
    words: /\b(gangsters?|mafia|mobsters?|mob boss|crime family|speakeasy|prohibition|noir)\b/g,
    genres: ["Crime"],
  },
  { id: "dust", words: /\b(dust bowl|dust storms?|old west|wild west)\b/g },
  { id: "dust", genres: ["Western"], genreOnly: true },
];

/** Colored kinds: kept off black-and-white art. */
const COLORED: ReadonlySet<Atmosphere> = new Set<Atmosphere>([
  "embers",
  "fireflies",
  "petals",
  "leaves",
  "confetti",
  "lanterns",
  "orbs",
  "spores",
]);

/** The year up to which a film gets the projector flicker. */
export const PROJECTOR_MAX_YEAR = 1950;

function pickAir(i: PickInput, text: string): AutoAtmosphere | null {
  const genres = new Set(i.genres);
  let top: { id: AutoAtmosphere; hits: number } | null = null;
  for (const r of AIR_RULES) {
    if (r.genres && !r.genres.some((g) => genres.has(g))) continue;
    const hits = r.genreOnly ? 1 : r.words ? (text.match(r.words) ?? []).length : 0;
    if (hits < (r.minHits ?? 1)) continue;
    if (!top || hits > top.hits) top = { id: r.id, hits };
  }
  return top?.id ?? null;
}

export function pickCombo(i: PickInput): FxCombo {
  const curated = CURATED[`${i.mediaType}:${i.id}`];
  if (curated) return curated;

  const text = i.words.join(" ").toLowerCase();
  let atmosphere: Atmosphere | null = pickAir(i, text);
  if (atmosphere && i.mono && COLORED.has(atmosphere)) atmosphere = null;
  // Belt and braces: the types already keep these out of the rules.
  if (atmosphere && CURATED_ONLY_SET.has(atmosphere)) atmosphere = null;

  const light: Light | null = i.year && i.year <= PROJECTOR_MAX_YEAR ? "projector" : null;
  // Grain is the default stock. Animation was never shot on film.
  const texture: Texture | null = i.genres.includes("Animation") ? null : "grain";
  return { atmosphere, light, texture };
}
