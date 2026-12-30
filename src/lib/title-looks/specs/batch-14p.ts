import type { TitleLook } from "../types";

/** Top 100, one hand-made prop each (Dec 24 2026), group P. */
export const BATCH_14P: TitleLook[] = [
  {
    key: "series:1416",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Grey's Anatomy: Meredith and Derek in the hospital corridor; scrubs blue and the title's red over the ward's brown dusk. The prop is their wedding: a blue sticky note stuck by the title with a pen that writes the vows on it and signs. Thin Seattle drizzle.",
    images: {
      // The two of them right of centre; the dim corridor on the left.
      backdrop: { tmdbPath: "/3edg4gbQxT8QukP1OWz6vjJvUzn.jpg", focal: { x: 0.62, y: 0.35 } },
      logo: { tmdbPath: "/keAZqhg9lmOHEhmG5njqIsuxf0f.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.08, h: 250 },
      secondary: { l: 0.62, c: 0.19, h: 25 },
      base: { l: 0.14, c: 0.016, h: 80 },
    },
    layers: {
      air: [{ kind: "rain", intensity: 0.5, density: 0.35, speed: 0.75, scale: 0.8, wind: 6, color: "cool", mist: false, zone: "stage", seed: 1416 }],
      light: null,
      film: null,
      skin: { id: "post-it" },
    },
  },
  {
    key: "series:71712",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "The Good Doctor: Shaun half in the dark, looking up into a sheet of teal light. The prop is the yellow plastic toy scalpel his brother gave him, scratched and loved, turning in unseen fingers; a click draws what he sees, organs in fine glowing lines with their measures. No weather: the dark is his quiet.",
    images: {
      // Shaun right of centre, teal light behind him; black on the left.
      backdrop: { tmdbPath: "/vEjPLgJ53X5P9CmoiTf2IQo26br.jpg", focal: { x: 0.72, y: 0.3 } },
      logo: { tmdbPath: "/uXcbl1daRBs7qsEG8TwZbGV7JxP.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.1, h: 210 },
      secondary: { l: 0.84, c: 0.15, h: 92 },
      base: { l: 0.13, c: 0.02, h: 215 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "toy-scalpel" },
    },
  },
  {
    key: "series:85552",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Euphoria: Rue's face in blue light with one glitter tear on her cheek, the image of the whole show. The prop is that make-up put on the show's own name: glitter lies on the letters and runs down them like the tear in the picture, every flake catching the pointer's light on its own. Blue club haze with a breath of magenta. Rose accent from the tear, the blue of her skin secondary.",
    images: {
      // Her face at x 0.5-0.8, the tear at (0.69, 0.5). Runner-up /oqMcvhfJO4jkSqrpNYNs9VmcPbF.jpg.
      backdrop: { tmdbPath: "/lcJ8S992xGr20KfNCbY4Fg3Xz6s.jpg", focal: { x: 0.65, y: 0.42 } },
      logo: { tmdbPath: "/hp9ztcz0fMyztCKeQmNQg0F5dao.png" },
    },
    palette: {
      accent: { l: 0.74, c: 0.16, h: 352 },
      secondary: { l: 0.66, c: 0.15, h: 268 },
      base: { l: 0.145, c: 0.05, h: 274 },
    },
    layers: {
      // The haze is the prop's own: the shared smoke is always grey.
      air: [],
      light: null,
      film: null,
      skin: { id: "glitter-tears" },
    },
  },
  {
    key: "series:18165",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "The Vampire Diaries: the picture the show began with, Elena in the grass between Stefan and Damon at sunset, the crow on her knee and the willow behind. Sunset orange accent, the red of her dress secondary, a brown dusk as ground. The prop is Bonnie's magic: five dripping candles that light as the pointer comes near, leap up and go out together on a click while white pillow feathers rise.",
    images: {
      // Three faces in a row low in the picture: x 0.36, 0.52, 0.64, y 0.62-0.72; the crow at (0.5, 0.26). Runner-up /lDyeGSHduJUWszpw40QGnj6dPY3.jpg.
      backdrop: { tmdbPath: "/kFTX3MEt7GAas2JNODVERV9Uu21.jpg", focal: { x: 0.5, y: 0.5 } },
      logo: { tmdbPath: "/xhv9MgwuLwRkRZUokS1bEdXFt6E.png" },
    },
    palette: {
      accent: { l: 0.77, c: 0.12, h: 52 },
      secondary: { l: 0.56, c: 0.2, h: 24 },
      base: { l: 0.15, c: 0.013, h: 68 },
    },
    layers: {
      // The fog round the candles' feet is the prop's own; a layer of it lay over the tagline.
      air: [],
      light: null,
      film: null,
      skin: { id: "witch-candles" },
    },
  },
];
