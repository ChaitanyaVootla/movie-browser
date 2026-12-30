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
  "amber",
  "ants",
  "arrow",
  "balloons",
  "bat-swarm",
  "black-hole",
  "briefcase",
  "chained-doors",
  "chalkboard",
  "christmas-lights",
  "closet-door",
  "clue-envelope",
  "coco-guitar",
  "code-rain",
  "compass",
  "compound-v",
  "cowboy-hat",
  "crossguard",
  "dalgona",
  "devil-wings",
  "diary",
  "hot-dense",
  "doodles",
  "doof-guitar",
  "dune",
  "era-tv",
  "eywa-wisps",
  "anemone",
  "speed-force",
  "flux",
  "frost",
  "glitter-tears",
  "go-sign",
  "goblet-fire",
  "gold-coin",
  "grave-x",
  "gyrosphere",
  "harley-bat",
  "hud",
  "idol",
  "joker-card",
  "kimoyo",
  "lasso",
  "lighthouse",
  "locket",
  "marbles",
  "mark42",
  "memory-orbs",
  "milkshake",
  "mixtape",
  "mjolnir",
  "mjolnir-shards",
  "napkin-pen",
  "ocean-heart",
  "one-ring",
  "oranges",
  "origami",
  "paint-can",
  "paper-boat",
  "pathfinder",
  "peephole-frame",
  "pensieve",
  "portal",
  "post-it",
  "prophecy-orb",
  "protego-dome",
  "raven",
  "razor-cap",
  "repulsor",
  "runic-box",
  "scholar-rock",
  "seedling",
  "shield",
  "sling-ring",
  "snap-dust",
  "last-shot",
  "sokovia",
  "soot-sprites",
  "spider",
  "iron-chain",
  "studio-light",
  "tesseract",
  "the-box",
  "time-turner",
  "totem",
  "toy-scalpel",
  "trophy",
  "tumbleweed",
  "umbrella",
  "web",
  "wheat",
  "witch-candles",
  "zune",
  "pride-sunrise",
  "round-door",
  "mouse-spool",
  "beast-case",
  "radio-dial",
  "wet-oil",
  "cave-drip",
  "glow-forest",
  "xray-plate",
  "green-sill",
  "weightless",
  "still-water",
  "one-way-glass",
  "ink-scroll",
  "leaf-spiral",
  "brush-water",
  "magnifier",
  "bare-bulb",
  "road-lights",
  "pine-boards",
  "bow-string",
  "light-nerves",
  "black-glass",
  "orange-haze",
  "bubble-gum",
  "tracing-paper",
  "piano-roll",
  "voxel-wall",
  "soft-vinyl",
  "wooden-blocks",
  "yellow-jelly",
  "chocolate-river",
  "sugar-icing",
  "neon-glass",
  "salt-crust",
  "lake-ice",
  "red-blade",
  "fern-fog",
  "mycelium",
  "climbing-grains",
  "night-shutters",
  "six-paints",
  "card-wall",
  "guilloche",
  "false-smoke",
  "tiny-sun",
  "dominoes",
  "hot-grain",
  "rain-marble",
  "one-flame",
  "vinyl-groove",
  "stage-lamps",
  "brass-cymbal",
  "cold-tide",
  "instant-photos",
  "red-enamel",
  "print-dots",
  "silver-etch",
  "black-feathers",
  "ferrofluid",
  "steam-wall",
  "slate-scales",
  "rose-vine",
  "dark-duct",
  "storm-front",
  "chocolate-box",
  "stone-breach",
  "pinstripe",
  "magic-silk",
  "ivy-walls",
  "letter-wheels",
  "fizz-glass",
  "snow-field",
  "star-saber",
  "velvet",
  "black-lacquer",
  "knitwork",
  "ribbed-glass",
  "basalt",
  "leaf-pile",
  "match-field",
  "copper-pan",
  "letter-towers",
  "elastic",
  "stray-shadows",
  "ember-bed",
  "breath-glass",
  "bog-bubbles",
  "silk-moth",
  "creeping-frost",
  "brass-works",
  "night-lights",
  "living-ink",
  "live-cables",
  "force-lift",
  "ash-bat",
  "fire-bat",
  "twin-katanas",
  "sunken-place",
  "ring-mail",
  "shield-wall",
  "gold-hoard",
  "liquid-steel",
  "steel-press",
  "lava-river",
  "grave-earth",
  "living-sand",
  "stick-lines",
  "sleep-pod",
  "glow-tide",
  "gold-trident",
  "sea-tail",
  "galaxy-marble",
  "trapped-lightning",
  "blind-slats",
  "mirror-hall",
  "echo-rain",
  "torn-posters",
  "paper-punch",
  "cut-paper",
  "windsor-knot",
  "puppet-strings",
  "big-sail",
  "corn-rows",
  "wet-moss",
  "hatch-light",
  "nailed-door",
  "violin-wood",
  "jungle-drums",
  "candy-paint",
  "stair-spring",
  "stapler-jelly",
  "thin-garlic",
  "black-notebook",
  "plastic-wrap",
  "mesh-skin",
  "voice-thread",
  "rabbit-hole",
  "silent-ring",
  "ceiling-chess",
  "pointing-knives",
  "glacier-nut",
  "power-aura",
  "rewind-blast",
  "data-rot",
  "cliff-net",
  "stolen-plans",
  "photon-fire",
  "sea-chest",
  "bearded-axe",
  "tree-proof",
  "ring-chart",
  "red-cape",
  "yellow-umbrella",
  "pay-phone",
  "pocket-building",
  "steel-wing",
] as const;
export type SkinId = (typeof SKIN_IDS)[number];

/**
 * Skins registered but still being built: their component renders nothing yet.
 * The review page (/design/title-fx/top) lists their titles as "in progress"
 * instead of under the live props. Remove an id when its prop ships.
 */
export const SKINS_IN_PROGRESS: ReadonlySet<SkinId> = new Set<SkinId>([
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
  // The Philosopher's Stone: wax lamps on the photo's own lake, which runs on
  // under the title. Every later film has a prop of its own.
  "movie:671": { id: "night-lights", slot: "behind-title" },
  // The Matrix: falling green code over a live-action still.
  "movie:603": { id: "code-rain", slot: "behind-title" },
  // Inception: Cobb's spinning top on the roof, wobbling, never falling.
  "movie:27205": { id: "totem", slot: "overlay" },
  // Forrest Gump: the white feather on the wind; the pointer is the wind.
  "movie:13": { id: "chocolate-box", slot: "overlay" },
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
  "movie:11": { id: "star-saber", slot: "overlay" },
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
  "movie:348": { id: "dark-duct", slot: "overlay" }, // Alien: Dec 11 batch (the builder may change the slot)
  "movie:274": { id: "silk-moth", slot: "overlay" }, // The Silence of the Lambs: Dec 11 batch (the builder may change the slot)
  "movie:321612": { id: "rose-vine", slot: "overlay" }, // Beauty and the Beast: Dec 11 batch (the builder may change the slot)
  "movie:272": { id: "bat-swarm", slot: "overlay" }, // Batman Begins: Dec 11 batch (the builder may change the slot)
  "movie:329": { id: "amber", slot: "overlay" }, // Jurassic Park: Dec 10 batch (the builder may change the slot)
  "movie:680": { id: "briefcase", slot: "overlay" }, // Pulp Fiction: Dec 10 batch (the builder may change the slot)
  "series:93405": { id: "dalgona", slot: "overlay" }, // Squid Game: Dec 10 batch (the builder may change the slot)
  "movie:771": { id: "paint-can", slot: "overlay" }, // Home Alone: Dec 10 batch (the builder may change the slot)
  "series:1399": { id: "raven", slot: "overlay" }, // Game of Thrones: Dec 10 batch (the builder may change the slot)
  "movie:10681": { id: "seedling", slot: "overlay" }, // WALL·E: Dec 10 batch (the builder may change the slot)
  // Breaking Bad: a tumbleweed blowing across the desert floor.
  "series:1396": { id: "tumbleweed", slot: "behind-title" },
  // Dec 24 2026: the rest of the top 100, one prop each.
  "movie:68721": { id: "mark42", slot: "overlay" }, // Iron Man 3
  "movie:100402": { id: "creeping-frost", slot: "overlay" }, // Captain America: The Winter Soldier
  "movie:271110": { id: "repulsor", slot: "overlay" }, // Captain America: Civil War
  "movie:10138": { id: "live-cables", slot: "overlay" }, // Iron Man 2
  "movie:284053": { id: "mjolnir-shards", slot: "overlay" }, // Thor: Ragnarok
  "movie:99861": { id: "sokovia", slot: "overlay" }, // Avengers: Age of Ultron
  "movie:284054": { id: "kimoyo", slot: "overlay" }, // Black Panther
  "movie:634649": { id: "runic-box", slot: "overlay" }, // Spider-Man: No Way Home
  "movie:283995": { id: "zune", slot: "overlay" }, // Guardians of the Galaxy Vol
  "movie:557": { id: "spider", slot: "overlay" }, // Spider-Man (2002)
  "movie:102899": { id: "ants", slot: "overlay" }, // Ant-Man
  "movie:297762": { id: "lasso", slot: "overlay" }, // Wonder Woman
  "movie:49026": { id: "fire-bat", slot: "overlay" }, // The Dark Knight Rises
  "movie:297761": { id: "harley-bat", slot: "overlay" }, // Suicide Squad
  "movie:475557": { id: "go-sign", slot: "overlay" }, // Joker
  "series:76479": { id: "compound-v", slot: "overlay" }, // The Boys
  "movie:550": { id: "last-shot", slot: "overlay" }, // Fight Club
  "movie:807": { id: "the-box", slot: "overlay" }, // Se7en
  "movie:210577": { id: "clue-envelope", slot: "overlay" }, // Gone Girl
  "movie:11324": { id: "lighthouse", slot: "overlay" }, // Shutter Island
  "movie:278": { id: "stone-breach", slot: "overlay" }, // The Shawshank Redemption
  "movie:68718": { id: "iron-chain", slot: "overlay" }, // Django Unchained
  "movie:16869": { id: "ash-bat", slot: "overlay" }, // Inglourious Basterds
  "movie:106646": { id: "napkin-pen", slot: "overlay" }, // The Wolf of Wall Street
  "movie:238": { id: "oranges", slot: "overlay" }, // The Godfather
  "movie:245891": { id: "gold-coin", slot: "overlay" }, // John Wick
  "movie:496243": { id: "scholar-rock", slot: "overlay" }, // Parasite
  "movie:263115": { id: "grave-x", slot: "overlay" }, // Logan
  "movie:76341": { id: "doof-guitar", slot: "overlay" }, // Mad Max: Fury Road
  "movie:286217": { id: "pathfinder", slot: "overlay" }, // The Martian
  "movie:135397": { id: "gyrosphere", slot: "overlay" }, // Jurassic World
  "movie:140607": { id: "crossguard", slot: "overlay" }, // Star Wars: The Force Awakens
  "movie:37165": { id: "studio-light", slot: "overlay" }, // The Truman Show
  "movie:12": { id: "anemone", slot: "overlay" }, // Finding Nemo
  "movie:585": { id: "closet-door", slot: "overlay" }, // Monsters, Inc
  "movie:354912": { id: "coco-guitar", slot: "overlay" }, // Coco
  "movie:597": { id: "ocean-heart", slot: "overlay" }, // Titanic
  "movie:70160": { id: "arrow", slot: "overlay" }, // The Hunger Games
  "movie:346364": { id: "paper-boat", slot: "overlay" }, // It
  "series:82856": { id: "force-lift", slot: "overlay" }, // The Mandalorian
  "movie:675": { id: "prophecy-orb", slot: "overlay" }, // Order of the Phoenix
  "movie:767": { id: "pensieve", slot: "overlay" }, // Half-Blood Prince
  "movie:12444": { id: "locket", slot: "overlay" }, // Deathly Hallows: Part 1
  "movie:12445": { id: "protego-dome", slot: "overlay" }, // Deathly Hallows: Part 2
  "series:119051": { id: "living-ink", slot: "overlay" }, // Wednesday
  "series:75006": { id: "umbrella", slot: "overlay" }, // The Umbrella Academy
  "series:63174": { id: "devil-wings", slot: "behind-title" }, // Lucifer
  "series:60735": { id: "speed-force", slot: "overlay" }, // The Flash
  "series:84958": { id: "brass-works", slot: "overlay" }, // Loki
  "series:60625": { id: "portal", slot: "overlay" }, // Rick and Morty
  "series:85271": { id: "era-tv", slot: "overlay" }, // WandaVision
  "series:71446": { id: "origami", slot: "overlay" }, // Money Heist
  "series:60574": { id: "razor-cap", slot: "overlay" }, // Peaky Blinders
  "series:1402": { id: "chained-doors", slot: "overlay" }, // The Walking Dead
  "series:76669": { id: "trophy", slot: "overlay" }, // Elite
  "series:456": { id: "chalkboard", slot: "overlay" }, // The Simpsons
  "series:1668": { id: "peephole-frame", slot: "overlay" }, // Friends
  "series:1418": { id: "hot-dense", slot: "overlay" }, // The Big Bang Theory
  "series:69050": { id: "milkshake", slot: "overlay" }, // Riverdale
  "series:1416": { id: "post-it", slot: "overlay" }, // Grey's Anatomy
  "series:71712": { id: "toy-scalpel", slot: "overlay" }, // The Good Doctor
  "series:85552": { id: "glitter-tears", slot: "overlay" }, // Euphoria
  "series:18165": { id: "witch-candles", slot: "overlay" }, // The Vampire Diaries
  // The next 100 by votes (Dec 25 2026)
  "movie:8587": { id: "pride-sunrise", slot: "overlay" }, // The Lion King
  "movie:49051": { id: "round-door", slot: "overlay" }, // The Hobbit: An Unexpected Journey
  "movie:329865": { id: "breath-glass", slot: "overlay" }, // Arrival
  "movie:497": { id: "mouse-spool", slot: "overlay" }, // The Green Mile
  "movie:259316": { id: "beast-case", slot: "overlay" }, // Fantastic Beasts and Where to Find Them
  "movie:281957": { id: "ember-bed", slot: "overlay" }, // The Revenant
  "movie:383498": { id: "twin-katanas", slot: "overlay" }, // Deadpool 2
  "movie:24": { id: "black-lacquer", slot: "overlay" }, // Kill Bill: Vol. 1
  "movie:694": { id: "stray-shadows", slot: "overlay" }, // The Shining
  "movie:419430": { id: "sunken-place", slot: "overlay" }, // Get Out
  "movie:808": { id: "bog-bubbles", slot: "overlay" }, // Shrek
  "movie:209112": { id: "storm-front", slot: "overlay" }, // Batman v Superman: Dawn of Justice
  "movie:9806": { id: "elastic", slot: "overlay" }, // The Incredibles
  "movie:1930": { id: "letter-towers", slot: "overlay" }, // The Amazing Spider-Man
  "movie:2062": { id: "copper-pan", slot: "overlay" }, // Ratatouille
  "movie:101299": { id: "match-field", slot: "overlay" }, // The Hunger Games: Catching Fire
  "movie:1891": { id: "snow-field", slot: "behind-title" }, // The Empire Strikes Back
  "movie:77338": { id: "leaf-pile", slot: "overlay" }, // The Intouchables
  "movie:76338": { id: "basalt", slot: "overlay" }, // Thor: The Dark World
  "movie:381288": { id: "ribbed-glass", slot: "overlay" }, // Split
  "movie:269149": { id: "knitwork", slot: "overlay" }, // Zootopia
  "movie:313369": { id: "velvet", slot: "overlay" }, // La La Land
  "movie:18785": { id: "fizz-glass", slot: "overlay" }, // The Hangover
  "movie:205596": { id: "letter-wheels", slot: "overlay" }, // The Imitation Game
  "movie:198663": { id: "ivy-walls", slot: "overlay" }, // The Maze Runner
  "movie:1124": { id: "magic-silk", slot: "overlay" }, // The Prestige
  "movie:207703": { id: "pinstripe", slot: "overlay" }, // Kingsman: The Secret Service
  "movie:324857": { id: "print-dots", slot: "overlay" }, // Spider-Man: Into the Spider-Verse
  "movie:374720": { id: "cold-tide", slot: "overlay" }, // Dunkirk
  "movie:424694": { id: "stage-lamps", slot: "overlay" }, // Bohemian Rhapsody
  "movie:424": { id: "one-flame", slot: "overlay" }, // Schindler's List
  "movie:857": { id: "rain-marble", slot: "overlay" }, // Saving Private Ryan
  "movie:429617": { id: "false-smoke", slot: "overlay" }, // Spider-Man: Far From Home
  "movie:640": { id: "guilloche", slot: "overlay" }, // Catch Me If You Can
  "movie:58": { id: "sea-chest", slot: "overlay" }, // Pirates of the Caribbean: Dead Man's Chest
  "movie:335983": { id: "ferrofluid", slot: "overlay" }, // Venom
  "movie:333339": { id: "voxel-wall", slot: "overlay" }, // Ready Player One
  "movie:6479": { id: "night-shutters", slot: "overlay" }, // I Am Legend
  "movie:1892": { id: "fern-fog", slot: "overlay" }, // Return of the Jedi
  "movie:240832": { id: "light-nerves", slot: "overlay" }, // Lucy
  "movie:244786": { id: "brass-cymbal", slot: "overlay" }, // Whiplash
  "movie:339403": { id: "vinyl-groove", slot: "overlay" }, // Baby Driver
  "movie:299537": { id: "photon-fire", slot: "overlay" }, // Captain Marvel
  "movie:75656": { id: "card-wall", slot: "overlay" }, // Now You See Me
  "movie:131631": { id: "radio-dial", slot: "overlay" }, // The Hunger Games: Mockingjay - Part 1
  "movie:72190": { id: "climbing-grains", slot: "overlay" }, // World War Z
  "movie:558": { id: "tiny-sun", slot: "overlay" }, // Spider-Man 2
  "movie:177572": { id: "soft-vinyl", slot: "overlay" }, // Big Hero 6
  "movie:77": { id: "instant-photos", slot: "overlay" }, // Memento
  "movie:38": { id: "lake-ice", slot: "overlay" }, // Eternal Sunshine of the Spotless Mind
  "movie:330459": { id: "stolen-plans", slot: "overlay" }, // Rogue One: A Star Wars Story
  "movie:1422": { id: "one-way-glass", slot: "overlay" }, // The Departed
  "movie:127585": { id: "still-water", slot: "overlay" }, // X-Men: Days of Future Past
  "movie:49047": { id: "weightless", slot: "overlay" }, // Gravity
  "movie:181808": { id: "salt-crust", slot: "overlay" }, // Star Wars: The Last Jedi
  "movie:49521": { id: "red-cape", slot: "overlay" }, // Man of Steel
  "movie:101": { id: "green-sill", slot: "overlay" }, // Léon: The Professional
  "movie:120467": { id: "sugar-icing", slot: "overlay" }, // The Grand Budapest Hotel
  "movie:37724": { id: "neon-glass", slot: "overlay" }, // Skyfall
  "movie:118": { id: "chocolate-river", slot: "overlay" }, // Charlie and the Chocolate Factory
  "movie:20352": { id: "yellow-jelly", slot: "overlay" }, // Despicable Me
  "movie:10193": { id: "wooden-blocks", slot: "overlay" }, // Toy Story 3
  "movie:1893": { id: "red-blade", slot: "overlay" }, // Star Wars: Episode I - The Phantom Menace
  "movie:752": { id: "dominoes", slot: "overlay" }, // V for Vendetta
  "movie:335984": { id: "orange-haze", slot: "overlay" }, // Blade Runner 2049
  "movie:44214": { id: "black-feathers", slot: "overlay" }, // Black Swan
  "movie:285": { id: "ring-chart", slot: "overlay" }, // Pirates of the Caribbean: At World's End
  "movie:500": { id: "six-paints", slot: "overlay" }, // Reservoir Dogs
  "series:88396": { id: "steel-wing", slot: "overlay" }, // The Falcon and the Winter Soldier
  "series:48866": { id: "glow-forest", slot: "overlay" }, // The 100
  "series:1622": { id: "road-lights", slot: "overlay" }, // Supernatural
  "series:31910": { id: "leaf-spiral", slot: "overlay" }, // Naruto Shippūden
  "series:87108": { id: "hot-grain", slot: "overlay" }, // Chernobyl
  "series:81356": { id: "bubble-gum", slot: "overlay" }, // Sex Education
  "series:1408": { id: "xray-plate", slot: "overlay" }, // House
  "series:44217": { id: "bearded-axe", slot: "overlay" }, // Vikings
  "series:70523": { id: "cave-drip", slot: "overlay" }, // Dark
  "series:1429": { id: "steam-wall", slot: "overlay" }, // Attack on Titan
  "series:85937": { id: "brush-water", slot: "overlay" }, // Demon Slayer: Kimetsu no Yaiba
  "series:100088": { id: "mycelium", slot: "overlay" }, // The Last of Us
  "series:94997": { id: "slate-scales", slot: "overlay" }, // House of the Dragon
  "series:60059": { id: "pay-phone", slot: "overlay" }, // Better Call Saul
  "series:77169": { id: "pine-boards", slot: "overlay" }, // Cobra Kai
  "series:71912": { id: "silver-etch", slot: "overlay" }, // The Witcher
  "series:19885": { id: "magnifier", slot: "overlay" }, // Sherlock
  "series:42009": { id: "black-glass", slot: "overlay" }, // Black Mirror
  "series:1412": { id: "bow-string", slot: "overlay" }, // Arrow
  "series:63247": { id: "piano-roll", slot: "overlay" }, // Westworld
  "series:94605": { id: "wet-oil", slot: "overlay" }, // Arcane
  "series:1413": { id: "bare-bulb", slot: "overlay" }, // American Horror Story
  "series:2288": { id: "tracing-paper", slot: "overlay" }, // Prison Break
  "series:46260": { id: "ink-scroll", slot: "overlay" }, // Naruto
  "series:95557": { id: "red-enamel", slot: "overlay" }, // INVINCIBLE
  // Dec 26 2026: ranks 201 to 250, one prop each.
  "movie:122917": { id: "ring-mail", slot: "overlay" }, // The Hobbit: The Battle of the Five Armies
  "movie:1271": { id: "shield-wall", slot: "overlay" }, // 300
  "movie:57158": { id: "gold-hoard", slot: "overlay" }, // The Hobbit: The Desolation of Smaug
  "movie:280": { id: "liquid-steel", slot: "overlay" }, // Terminator 2: Judgment Day
  "movie:218": { id: "steel-press", slot: "overlay" }, // The Terminator
  "movie:1895": { id: "lava-river", slot: "overlay" }, // Star Wars: Episode III - Revenge of the Sith
  "movie:393": { id: "grave-earth", slot: "overlay" }, // Kill Bill: Vol. 2
  "movie:559": { id: "living-sand", slot: "overlay" }, // Spider-Man 3
  "movie:10191": { id: "stick-lines", slot: "overlay" }, // How to Train Your Dragon
  "movie:274870": { id: "sleep-pod", slot: "overlay" }, // Passengers
  "movie:76600": { id: "glow-tide", slot: "overlay" }, // Avatar: The Way of Water
  "movie:297802": { id: "gold-trident", slot: "overlay" }, // Aquaman
  "movie:1865": { id: "sea-tail", slot: "overlay" }, // Pirates of the Caribbean: On Stranger Tides
  "movie:607": { id: "galaxy-marble", slot: "overlay" }, // Men in Black
  "movie:102382": { id: "trapped-lightning", slot: "overlay" }, // The Amazing Spider-Man 2
  "movie:78": { id: "blind-slats", slot: "overlay" }, // Blade Runner
  "movie:324552": { id: "mirror-hall", slot: "overlay" }, // John Wick: Chapter 2
  "series:61889": { id: "echo-rain", slot: "overlay" }, // Marvel's Daredevil
  "movie:466272": { id: "torn-posters", slot: "overlay" }, // Once Upon a Time in... Hollywood
  "series:65930": { id: "paper-punch", slot: "overlay" }, // My Hero Academia
  "series:2190": { id: "cut-paper", slot: "overlay" }, // South Park
  "series:37680": { id: "windsor-knot", slot: "overlay" }, // Suits
  "movie:240": { id: "puppet-strings", slot: "overlay" }, // The Godfather Part II
  "series:37854": { id: "big-sail", slot: "overlay" }, // One Piece
  "movie:447332": { id: "corn-rows", slot: "overlay" }, // A Quiet Place
  "movie:8966": { id: "wet-moss", slot: "overlay" }, // Twilight
  "series:4607": { id: "hatch-light", slot: "overlay" }, // Lost
  "movie:273248": { id: "nailed-door", slot: "overlay" }, // The Hateful Eight
  "movie:10528": { id: "violin-wood", slot: "overlay" }, // Sherlock Holmes
  "movie:353486": { id: "jungle-drums", slot: "overlay" }, // Jumanji: Welcome to the Jungle
  "movie:920": { id: "candy-paint", slot: "overlay" }, // Cars
  "series:1100": { id: "yellow-umbrella", slot: "overlay" }, // How I Met Your Mother
  "movie:863": { id: "stair-spring", slot: "overlay" }, // Toy Story 2
  "series:2316": { id: "stapler-jelly", slot: "overlay" }, // The Office
  "movie:769": { id: "thin-garlic", slot: "overlay" }, // GoodFellas
  "series:13916": { id: "black-notebook", slot: "overlay" }, // Death Note
  "series:1405": { id: "plastic-wrap", slot: "overlay" }, // Dexter
  "movie:264660": { id: "mesh-skin", slot: "overlay" }, // Ex Machina
  "movie:152601": { id: "voice-thread", slot: "overlay" }, // Her
  "movie:12155": { id: "rabbit-hole", slot: "overlay" }, // Alice in Wonderland
  "movie:363088": { id: "pocket-building", slot: "overlay" }, // Ant-Man and the Wasp
  "movie:1894": { id: "silent-ring", slot: "overlay" }, // Star Wars: Episode II - Attack of the Clones
  "series:87739": { id: "ceiling-chess", slot: "overlay" }, // The Queen's Gambit
  "movie:546554": { id: "pointing-knives", slot: "overlay" }, // Knives Out
  "movie:425": { id: "glacier-nut", slot: "overlay" }, // Ice Age
  "series:62715": { id: "power-aura", slot: "overlay" }, // Dragon Ball Super
  "movie:137113": { id: "rewind-blast", slot: "overlay" }, // Edge of Tomorrow
  "series:62560": { id: "data-rot", slot: "overlay" }, // Mr. Robot
  "movie:324786": { id: "cliff-net", slot: "overlay" }, // Hacksaw Ridge
  "movie:489": { id: "tree-proof", slot: "overlay" }, // Good Will Hunting
};

export function getTitleSkin(mediaType: "movie" | "series", id: number): TitleSkinDef | null {
  return SKINS[`${mediaType}:${id}`] ?? null;
}
