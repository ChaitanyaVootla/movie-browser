import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group P: World War Z, Spider-Man 2, Big Hero 6. */
export const BATCH_15P: TitleLook[] = [
  {
    key: "movie:558",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The suit on the bin and the man walking off: the saddest picture of the film, all blue. On the dark side its alley goes on, lit by a sun no bigger than a lamp, the power of the sun this film is about. It pulls at the letters, hangs on the hand, throws arches at a click, and the third time falls in on itself: dark, only the hot letters glow, then it lights again.",
    images: {
      backdrop: { tmdbPath: "/l7YISsScUdvsyHoLlM7x4PIqbiA.jpg", focal: { x: 0.5, y: 0.5 } },
      logo: { tmdbPath: "/gMH3aMkosErazlAnb72fVCaEG2A.png", scale: 1.4 },
    },
    palette: {
      accent: { l: 0.8, c: 0.16, h: 62 },
      secondary: { l: 0.6, c: 0.2, h: 28 },
      base: { l: 0.1, c: 0.03, h: 268 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "tiny-sun", slot: "overlay" },
    },
  },
  {
    key: "movie:177572",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Big Hero 6: the boy on the soft white shoulders, on plain red. The title is made of what he sits on: big white inflated vinyl with welded seams, folds at the bends and a valve, red light coming through it. The hand dents it deep and it comes back slowly with a puff of air. Second click: a deep breath, let out through the valve. Third: all the air goes out, empty skins lie on the line, and letter by letter they are blown up again, the big 6 last.",
    images: {
      backdrop: { tmdbPath: "/xA3Eoha7oI0F1GmsKTVsUKuecZz.jpg", focal: { x: 0.5, y: 0.5 } },
      logo: { tmdbPath: "/498FEVjM4xD58rU1pA8PWUlstXi.png" },
    },
    palette: {
      accent: { l: 0.93, c: 0.01, h: 250 },
      secondary: { l: 0.62, c: 0.2, h: 262 },
      base: { l: 0.2, c: 0.09, h: 22 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "soft-vinyl", slot: "overlay" },
    },
  },
];
