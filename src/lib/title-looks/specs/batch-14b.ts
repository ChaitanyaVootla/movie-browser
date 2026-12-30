import type { TitleLook } from "../types";

/** Top 100, one hand-made prop each (Dec 24 2026), group B. */
export const BATCH_14B: TitleLook[] = [
  {
    key: "movie:284053",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Thor: Ragnarok: Thor with his hair cut and the red cape on, back turned to the green and gold arena, the film's loud colour and its swagger. Arena gold accent, the smoke's green secondary and ground. The hammer Hela broke hangs in pieces beside the title, lit by the arena's gold from the right, thin lightning between them: he stands there without it.",
    images: {
      // His face at (0.45, 0.25), looking left into the green smoke. Runner-up /kaIfm5ryEOwYg8mLbq8HkPuM1Fo.jpg.
      backdrop: { tmdbPath: "/wBzMnQ01R9w58W6ucltdYfOyP4j.jpg", focal: { x: 0.52, y: 0.25 } },
      logo: { tmdbPath: "/fh576LcR2WsbDVzXxlfNAsZi629.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.17, h: 92 },
      secondary: { l: 0.7, c: 0.18, h: 143 },
      base: { l: 0.15, c: 0.045, h: 152 },
    },
    layers: {
      air: [],
      // The storm stayed behind with the old picture; the only lightning is the hammer's own.
      light: null,
      film: null,
      skin: { id: "mjolnir-shards" },
    },
  },
  {
    key: "movie:99861",
    version: 3,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Age of Ultron: Ultron himself, red eyes in cold blue-grey with debris in the air. A torn chunk of Sokovia hangs beside the title, church and streets on a ragged root of rock, crumbs falling into a thin band of dust.",
    images: {
      // Ultron's face right of centre; debris already in the air.
      backdrop: { tmdbPath: "/xnqust9Li4oxfhXD5kcPi3UC8i4.jpg", focal: { x: 0.52, y: 0.4 } },
      logo: { tmdbPath: "/20LDr1XcZV7e9vIDZadm8iRsDcx.png" },
    },
    palette: {
      accent: { l: 0.64, c: 0.21, h: 27 },
      secondary: { l: 0.78, c: 0.04, h: 230 },
      base: { l: 0.14, c: 0.02, h: 225 },
    },
    layers: {
      // The ash and crumbs belong to the prop; an ash layer of its own did not read as debris (Dec 9).
      air: [],
      light: null,
      film: null,
      skin: { id: "sokovia" },
    },
  },
  {
    key: "movie:284054",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Black Panther: Wakanda at night from the stone panther above it, the title in gold with a violet edge. A bracelet of kimoyo beads leans beside the title, a few of them breathing violet; one throws up a running cat in black vibranium sand. No weather.",
    images: {
      // The king on the stone panther, far right; blue mountains and the city on the left.
      backdrop: { tmdbPath: "/AlFqBwJnokrp9zWTXOUv7uhkaeq.jpg", focal: { x: 0.62, y: 0.35 } },
      logo: { tmdbPath: "/sHJDZObeyq1h2GHe8untt6upgf3.png", scale: 1.15 },
    },
    palette: {
      accent: { l: 0.8, c: 0.14, h: 82 },
      secondary: { l: 0.68, c: 0.17, h: 285 },
      base: { l: 0.13, c: 0.05, h: 262 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "kimoyo" },
    },
  },
  {
    key: "movie:634649",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "The spell that went wrong, and the last night of the film: New York under light snow. Prop: the box that holds the botched spell, a dark bronze puzzle cube whose engraved faces slide while gold and violet light leaks from its seams; it unlocks a turn and cracks the sky.",
    images: {
      backdrop: { tmdbPath: "/uyrOU4BDm2kbVxFsMiDFIHDhc4d.jpg", focal: { x: 0.5, y: 0.45 } },
      logo: { tmdbPath: "/xsqfOa3EXQKjLj2HFgUs1fbKBea.png" },
    },
    palette: {
      accent: { l: 0.78, c: 0.14, h: 75 },
      secondary: { l: 0.62, c: 0.2, h: 300 },
      base: { l: 0.13, c: 0.045, h: 265 },
    },
    layers: {
      air: [{ kind: "snow", zone: "full", intensity: 0.6, density: 0.45, speed: 0.6, scale: 0.7, wind: 14, color: "cool", seed: 634649 }],
      light: null,
      film: null,
      skin: { id: "runic-box" },
    },
  },
];
