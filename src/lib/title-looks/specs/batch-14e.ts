import type { TitleLook } from "../types";

/** Top 100, one hand-made prop each (Dec 24 2026), group E. */
export const BATCH_14E: TitleLook[] = [
  {
    key: "movie:550",
    version: 2,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Fight Club: the last shot, two silhouettes hand in hand at the glass as the towers burn in the night. Soap pink accent, sodium teal secondary. The still itself is the prop: every building on the skyline is wired and comes down where it is clicked, and when nothing is left the film slips in the gate (Tyler is a projectionist) and the city is back. The fires and the blasts light the hero, so no other light and no weather.",
    images: {
      // The two silhouettes at the window, centred, dark at both sides.
      backdrop: { tmdbPath: "/c6OLXfKAk5BKeR6broC8pYiCquX.jpg", focal: { x: 0.5, y: 0.5 } },
      logo: { tmdbPath: "/7Uqhv24pGJs4Ns31NoOPWFJGWNG.png" },
    },
    palette: {
      accent: { l: 0.72, c: 0.2, h: 355 },
      secondary: { l: 0.74, c: 0.07, h: 200 },
      base: { l: 0.13, c: 0.025, h: 215 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "last-shot" },
    },
  },
  {
    key: "movie:807",
    version: 3,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Se7en: Mills and Somerset in hard amber light on black, sodium amber accent, sick green secondary. The box stands beside the title in the rain that never stops: damp spots soak into the lid, something in it settles, a blade opens one flap on black, and it never shows anything.",
    images: {
      // Mills and Somerset right of centre, the whole left black. Runner-up /noxYRqcrkymLxAGf3kgjaUueMoW.jpg.
      backdrop: { tmdbPath: "/ofuRAvunP8yDynf1D2bQGBaRZF5.jpg", focal: { x: 0.66, y: 0.35 } },
      logo: { tmdbPath: "/gGAh3tGqCKFCwxOUClyDvszJxL3.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.13, h: 70 },
      secondary: { l: 0.72, c: 0.08, h: 150 },
      base: { l: 0.1, c: 0.01, h: 60 },
    },
    layers: {
      // Colour unset on purpose: grey city rain. Render Dec 9: read at once; the band (added)
      // keeps its splashes from lining up beside the Watch row.
      air: [{ kind: "rain", zone: "stage", intensity: 1.2, density: 1.1, speed: 1.1, wind: 10, mist: false, band: { from: 0, to: 0.8 }, seed: 807 }],
      light: null,
      film: null,
      skin: { id: "the-box" },
    },
  },
  {
    key: "movie:210577",
    version: 2,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Gone Girl: Amy in front, Nick behind her, a cold blue dusk on the river. Envelope blue accent, the last warm light as secondary. The anniversary treasure hunt leans on the title: CLUE ONE in neat pen, a card that slides out with a line in her hand, then TWO, then THREE. The weather is the sugar storm: fine white powder, sweet and wrong, that settles on the envelope's edge.",
    images: {
      // Amy and Nick at the right, blue dusk with nothing in it at the left.
      backdrop: { tmdbPath: "/2KLuF9YYrXhUyBpmIcVQabQUPaG.jpg", focal: { x: 0.8, y: 0.3 } },
      logo: { tmdbPath: "/sVaOWeUA2T34gtTnlZagD4d1PSk.png", scale: 1 },
    },
    palette: {
      accent: { l: 0.78, c: 0.08, h: 240 },
      secondary: { l: 0.78, c: 0.08, h: 62 },
      base: { l: 0.13, c: 0.025, h: 235 },
    },
    layers: {
      air: [{ kind: "snow", zone: "stage", intensity: 0.95, density: 1.7, speed: 0.55, scale: 0.5, wind: 12, seed: 210577 }],
      light: null,
      film: null,
      skin: { id: "clue-envelope" },
    },
  },
  {
    key: "movie:11324",
    version: 3,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Shutter Island: Teddy's face behind the match, half of it in the dark. Match-flame accent, storm blue secondary. The lighthouse he keeps being pulled to stands on its rock beside the title; the hurricane drives rain across the hero, and the beam lights what it sweeps through. A click and the light fails: black, then it stutters back on.",
    images: {
      // Teddy's face and the match on the right, black at the left; no lighthouse in it (the wide versions of this still have one).
      backdrop: { tmdbPath: "/ntxArhtReGCqQSWFXk0c0Yt8uDO.jpg", focal: { x: 0.75, y: 0.4 } },
      logo: { tmdbPath: "/fDBh4okHVZ8WIORMybMeK87sgiY.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.14, h: 65 },
      secondary: { l: 0.7, c: 0.09, h: 235 },
      base: { l: 0.11, c: 0.03, h: 240 },
    },
    layers: {
      // Low sea fog (stage, cool, 0.8) was tried and dropped (render Dec 9): it laid a grey bank
      // behind the badges and the Watch row. The rain alone is the storm.
      air: [{ kind: "rain", zone: "full", density: 0.75, speed: 1.5, wind: 30, color: "cool", mist: false, seed: 11325 }],
      light: null,
      film: null,
      skin: { id: "lighthouse" },
    },
  },
];
