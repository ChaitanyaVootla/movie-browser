import type { TitleLook } from "../types";

/** Top 100, one hand-made prop each (Dec 24 2026), group G. */
export const BATCH_14G: TitleLook[] = [
  {
    key: "movie:238",
    version: 2,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "The Godfather: Vito in the dark office, lit from above, the blinds behind; old gold accent, the rose's red secondary. Beside the title a torn paper bag of oranges has tipped over: one rolls out, a click drops the next, and when the third falls the light goes out for a breath. No weather: a still room and a still man.",
    images: {
      backdrop: { tmdbPath: "/rSPw7tgCH9c6NqICZef4kZjFOQ5.jpg", focal: { x: 0.74, y: 0.35 } },
      logo: { tmdbPath: "/qM3ijO4nlgATOPtXci6hkKRccI7.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.1, h: 80 },
      secondary: { l: 0.56, c: 0.18, h: 25 },
      base: { l: 0.1, c: 0.01, h: 60 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "oranges" },
    },
  },
  {
    key: "movie:245891",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "John Wick: he walks out of the teal smoke between two wrecks, black suit, gun down, tie blown aside, sparks still in the air. Beside the title a heavy worn gold coin lies on wet stone (our own relief: a dog, on the back a pencil), the one warm thing besides the fire; a click throws it and it runs round on its rim, faster and faster, until it stops with the other face up. Thin rain in the teal of the smoke over the wet ground. Gold accent from the coin and the flames.",
    images: {
      // His face at (0.65, 0.17), the gun hand at (0.54, 0.72). Runner-up /ipyxbPJrLB1g9AfHq4xH5nLWmew.jpg.
      backdrop: { tmdbPath: "/4XkiCklfaQVsIQuwgn7hIUCwbmJ.jpg", focal: { x: 0.66, y: 0.3 } },
      logo: { tmdbPath: "/oYvg00n8nObDkkK8KFnvj1L54ya.png" },
    },
    palette: {
      accent: { l: 0.78, c: 0.12, h: 82 },
      secondary: { l: 0.68, c: 0.1, h: 212 },
      base: { l: 0.15, c: 0.035, h: 222 },
    },
    layers: {
      // Thin, in the teal of the smoke; the sparks in the picture stay the brighter thing.
      air: [{ kind: "rain", zone: "stage", intensity: 0.8, density: 0.4, speed: 1.2, wind: 7, color: "secondary", mist: false, band: { from: 0, to: 0.85 }, seed: 2458 }],
      light: null,
      film: null,
      skin: { id: "gold-coin" },
    },
  },
  {
    key: "movie:496243",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Parasite: the poster scene, both families on the rich lawn in hard daylight with bars over their eyes, everything calm and wrong. The boy in the doorway holds the scholar's rock; beside the title the same rock sits on its carved stand in the same sun. A click brings what the picture does not show yet, the brown flood, and the rock, which cannot, floats and knocks about before the water drains and leaves its line. Lawn green accent, the dark glass of the house as secondary and ground; no rain.",
    images: {
      // The father at (0.7, 0.24), the boy with the rock at (0.47, 0.3), the rock at (0.475, 0.56). Runner-up /hiKmpZMGZsrkA3cdce8a7Dpos1j.jpg.
      backdrop: { tmdbPath: "/cI1RBfqXbWaITTjcKGYLhd9F083.jpg", focal: { x: 0.72, y: 0.3 } },
      logo: { tmdbPath: "/eEGZWCv0OYbMLCaNsDl1cgrvnWR.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.13, h: 132 },
      secondary: { l: 0.6, c: 0.07, h: 200 },
      base: { l: 0.15, c: 0.03, h: 212 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "scholar-rock" },
    },
  },
  {
    key: "movie:263115",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Logan: a tired man in a cold wood, the sun coming through the trees behind him. Beside the title two rough branches tied with cord stand in a heap of stones; a click turns them and sets them down again, and after a while they are put right. Low mist; the prop brings its own needles.",
    images: {
      backdrop: { tmdbPath: "/qTdCfGyDisY9e8BLycszlyTsPWx.jpg", focal: { x: 0.3, y: 0.3 } },
      logo: { tmdbPath: "/qDbxobWA4J2xVqwuDl71vg8JZxX.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.08, h: 85 },
      secondary: { l: 0.55, c: 0.1, h: 45 },
      base: { l: 0.13, c: 0.012, h: 235 },
    },
    layers: {
      air: [
        { kind: "fog", zone: "stage", intensity: 0.4, density: 0.6, speed: 0.4, color: "cool", band: { from: 0.55, to: 1 }, seed: 7 },
      ],
      light: null,
      film: null,
      skin: { id: "grave-x" },
    },
  },
];
