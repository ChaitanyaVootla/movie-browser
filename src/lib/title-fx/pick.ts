/**
 * Choose a title's effect combination.
 *
 * Order of authority: a hand-picked combo for the title (CURATED), else rules
 * over what we know (genres, release year, AI mood, vibes, themes, overview).
 * Later the AI enrichment can return a combo directly (see the design doc);
 * it would slot in between the two.
 *
 * Deterministic: the page is ISR-cached, so a title must always get the same
 * effects.
 */

import type { Atmosphere, FxCombo, Light, Texture } from "./catalog";

export const CURATED: Record<string, FxCombo> = {
  "movie:157336": { atmosphere: "dust", light: "god-rays", texture: "grain" }, // Interstellar: the farmhouse dust
  "movie:693134": { atmosphere: "sand", atmosphere2: "dust", light: "sunset", texture: "grain" }, // Dune: Part Two
  "movie:335984": { atmosphere: "rain", atmosphere2: "smoke", light: "neon", texture: "grain" }, // Blade Runner 2049
  "movie:76341": { atmosphere: "ash", light: "sunset", texture: "grain" }, // Mad Max: Fury Road
  "movie:76600": { atmosphere: "bubbles", light: "caustics", texture: null }, // Avatar: The Way of Water
  "movie:129": { atmosphere: "dust", light: "god-rays", texture: "paper" }, // Spirited Away: window light on the train
  "series:66732": { atmosphere: "spores", atmosphere2: "fog", light: "lightning", texture: "vhs" }, // Stranger Things
  "movie:475557": { atmosphere: "smoke", light: "police", texture: "grain" }, // Joker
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
  "movie:1022789": { atmosphere: "orbs", light: "aurora", texture: null }, // Inside Out 2
  "movie:414906": { atmosphere: "rain", atmosphere2: "smoke", light: "police", texture: "grain" }, // The Batman
  "movie:424": { atmosphere: "ash", light: "projector", texture: "grain" }, // Schindler's List
  "movie:496243": { atmosphere: "rain-glass", light: null, texture: "grain" }, // Parasite
  "series:1396": { atmosphere: "sand", light: "sunset", texture: "grain" }, // Breaking Bad
  "movie:120467": { atmosphere: "snow", light: "candle", texture: "paper" }, // The Grand Budapest Hotel
};

export interface PickInput {
  mediaType: "movie" | "series";
  id: number;
  genres: string[];
  /** Release or first-air year. */
  year?: number | null;
  mood?: { pacing?: string | null; intensity?: string | null; tone?: string | null; emotional?: string | null } | null;
  /** AI vibes + themes + hook + overview. */
  words: string[];
  /** Black-and-white art: no colored particles. */
  mono?: boolean;
}

interface Rule<T> {
  id: T;
  genres?: string[];
  words?: RegExp;
  /** Extra score from the mood / year. */
  bonus?: (i: PickInput) => number;
}

const ATMOSPHERE_RULES: Rule<Atmosphere>[] = [
  { id: "snow", words: /\b(christmas|winter|snow|frozen|arctic|santa|blizzard|holiday season)/ },
  { id: "sand", words: /\b(desert|dune|sand|wasteland|arrakis|sahara|drought)/ },
  { id: "bubbles", words: /\b(ocean|underwater|sea creature|submarine|diving|reef|mermaid|deep sea)/ },
  { id: "stars", words: /\b(astronaut|outer space|galax|spaceship|starship|space station|cosmos|interstellar|orbit)/ },
  { id: "spores", words: /\b(infect|fung|spore|alien world|parasite|other dimension|upside down|mutation)/ },
  { id: "ash", words: /\b(apocalyp|nuclear|aftermath|ruins|wasteland|holocaust|disaster|volcano)/ },
  { id: "embers", words: /\b(fire|dragon|forge|blaze|inferno|revolution|rebellion|battle)/, bonus: (i) => (i.mood?.intensity === "high" ? 1 : 0) },
  { id: "lanterns", words: /\b(festival|lantern|spirit|folklore|wish|fairy tale|legend)/ },
  { id: "petals", words: /\b(romance|first love|spring|wedding|japan|samurai|cherry)/, genres: ["Romance"] },
  { id: "leaves", words: /\b(autumn|fall semester|halloween|small town|boarding school|harvest)/ },
  { id: "fireflies", words: /\b(summer|coming[- ]of[- ]age|childhood|enchanted|forest|nostalgi)/ },
  { id: "confetti", words: /\b(party|celebrat|musical|carnival|championship|wedding|prom)/, genres: ["Music"] },
  { id: "orbs", words: /\b(emotion|magic|dream|memory|memories|imagination|wonder)/, genres: ["Animation", "Family"] },
  { id: "smoke", words: /\b(gangster|mob|mafia|jazz|noir|cigarette|interrogat|outlaw|saloon)/, genres: ["Crime"] },
  { id: "fog", words: /\b(haunt|ghost|supernatural|occult|gothic|curse|dread|moor|possession)/, genres: ["Horror", "Mystery"] },
  { id: "rain-glass", words: /\b(grief|loss|lonel|heartbreak|longing|melanchol|waiting)/, bonus: (i) => (i.mood?.emotional === "heavy" ? 1 : 0) },
  { id: "rain", words: /\b(storm|rain|detective|city at night|neo-noir)/, genres: ["Thriller"] },
  { id: "dust", words: /\b(western|farm|frontier|period drama|old house|memoir|prairie)/, genres: ["Western", "History"] },
];

const LIGHT_RULES: Rule<Light>[] = [
  { id: "projector", bonus: (i) => (i.year && i.year < 1965 ? 4 : 0) },
  { id: "neon", words: /\b(cyberpunk|neon|nightlife|1980s|80s|synth|las vegas|tokyo|arcade|night club)/ },
  { id: "police", words: /\b(police|cop|detective|crime scene|fbi|chase|heist)/, genres: ["Crime"] },
  { id: "lightning", words: /\b(storm|gothic|monster|frankenstein|witch|vampire|mad scientist)/, genres: ["Horror"] },
  { id: "candle", words: /\b(castle|period drama|vampire|candle|victorian|medieval|regency|monaster)/, genres: ["History"] },
  { id: "caustics", words: /\b(ocean|underwater|pool|sea|island|beach|lagoon)/ },
  { id: "aurora", words: /\b(magic|north|arctic|wonder|cosmic|fairy)/, genres: ["Fantasy"] },
  { id: "sunset", words: /\b(western|road trip|desert|summer|frontier|cowboy|outlaw)/, genres: ["Western"] },
  { id: "searchlight", words: /\b(prison|escape|war|dystopi|heist|interrogat|camp)/, genres: ["War", "War & Politics"] },
  { id: "spotlight", words: /\b(musical|stage|theater|theatre|performer|stand-up|fame|broadway|singer)/, genres: ["Music"] },
  { id: "god-rays", words: /\b(epic|kingdom|faith|religio|ancient|myth|god|biblical|ruins)/ },
  { id: "lens-flare", words: /\b(spaceship|starship|alien invasion|space battle)/, genres: ["Science Fiction"] },
];

const TEXTURE_RULES: Rule<Texture>[] = [
  { id: "vhs", bonus: (i) => (i.year && i.year >= 1980 && i.year < 2000 ? 2 : 0), words: /\b(1980s|80s|1990s|found footage|vhs|retro)/ },
  { id: "halftone", words: /\b(comic|superhero|graphic novel|marvel|dc comics|pop art)/ },
  { id: "glitch", words: /\b(simulation|artificial intelligence|hacker|virtual reality|cyber|matrix|algorithm)/ },
  { id: "crt", words: /\b(video game|television|tv show|hacker|arcade|broadcast)/ },
  { id: "paper", words: /\b(storybook|fairy tale|hand-drawn|letters|novel|literary)/, genres: ["Animation"] },
  { id: "sepia", words: /\b(western|1920s|1930s|frontier|cowboy|old west)/, genres: ["Western"] },
  { id: "vignette", words: /\b(paranoi|psychological|obsession|claustrophob|madness|gaslight)/ },
  { id: "chromatic", words: /\b(dream|drug|hallucinat|surreal|trip|psychedelic)/ },
];

function best<T>(rules: Rule<T>[], i: PickInput, text: string, threshold: number): T | null {
  const genres = new Set(i.genres);
  let top: { id: T; score: number } | null = null;
  for (const r of rules) {
    // A specific word is the real signal; a genre alone is too broad to pick an
    // effect on its own (every animated film is not "orbs"), but it breaks ties.
    const g = r.genres?.some((x) => genres.has(x)) ? 1.5 : 0;
    const hits = r.words ? Math.min(3, (text.match(new RegExp(r.words.source, "g")) ?? []).length) : 0;
    const score = g + hits * 2.2 + (r.bonus?.(i) ?? 0);
    if (score > (top?.score ?? 0)) top = { id: r.id, score };
  }
  return top && top.score >= threshold ? top.id : null;
}

const COLORED: Atmosphere[] = ["embers", "fireflies", "petals", "leaves", "confetti", "lanterns", "orbs", "spores"];

export function pickCombo(i: PickInput): FxCombo {
  const curated = CURATED[`${i.mediaType}:${i.id}`];
  if (curated) return curated;

  const text = i.words.join(" ").toLowerCase();
  let atmosphere = best(ATMOSPHERE_RULES, i, text, 2);
  if (i.mono && atmosphere && COLORED.includes(atmosphere)) atmosphere = null;
  const light = best(LIGHT_RULES, i, text, 2.2);
  // Grain is the default stock; something specific replaces it.
  const texture = best(TEXTURE_RULES, i, text, 2) ?? "grain";
  return { atmosphere, light, texture };
}
