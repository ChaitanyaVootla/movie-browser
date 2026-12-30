import type { TitleLook } from "../types";

/** Top 100, one hand-made prop each (Dec 24 2026), group C. Each prop is the film's own object in our drawing, with no logos or lettering. */
export const BATCH_14C: TitleLook[] = [
  {
    key: "movie:283995",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Guardians of the Galaxy Vol. 2: the crew bursting out of an orange nova on the right, open star field on the left. The brown music player from the end of the film (rounded slab, olive edge, lit screen, one round pad, earbuds on a long cable; no brand mark) hangs weightless beside the title; a few slow stars, nothing else.",
    images: {
      // Crew right of centre, deep blue space with stars on the left.
      backdrop: { tmdbPath: "/56H9Li9DhUj7SmUpAEZe3EdDIdK.jpg", focal: { x: 0.78, y: 0.35 } },
      logo: { tmdbPath: "/joNmoirJBDaHbWGlG6VbZh82n3l.png" },
    },
    palette: {
      accent: { l: 0.78, c: 0.15, h: 62 },
      secondary: { l: 0.6, c: 0.2, h: 28 },
      base: { l: 0.13, c: 0.045, h: 282 },
    },
    layers: {
      air: [{ kind: "stars", intensity: 0.6, density: 0.6, speed: 0.4 }],
      light: null,
      film: null,
      skin: { id: "zune" },
    },
  },
  {
    key: "movie:557",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Spider-Man (2002): the climb up the glass tower, daylight behind him. A brown wolf spider of our own drawing (not the film's lab spider, no emblem) lives on the title and the glass: it walks the letters, lets itself down on its thread, jumps to the pointer and spins a web over the title's end. Lit from the bright glass; it never acts on the figure in the picture.",
    images: {
      backdrop: { tmdbPath: "/zQ8AxTPiCiS5nnwXpwTBPBHSaa5.jpg", focal: { x: 0.45, y: 0.4 } },
      logo: { tmdbPath: "/kNPXwReF35JpWBqGw8HadykznPT.png" },
    },
    palette: {
      accent: { l: 0.63, c: 0.22, h: 27 },
      secondary: { l: 0.6, c: 0.1, h: 245 },
      base: { l: 0.12, c: 0.02, h: 235 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "spider" },
    },
  },
  {
    key: "movie:102899",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes: "Ant-Man: the mouth of an ant tunnel, light falling in through the grass. A file of black ants walks the letters, two of them carrying a sugar cube; dust in the light.",
    images: {
      backdrop: { tmdbPath: "/lnRBzJMLt5gF6ayHQyuZoEreYuZ.jpg", focal: { x: 0.5, y: 0.4 } },
      logo: { tmdbPath: "/2TVezfKmWbEStfKGupFhPOfqVe1.png" },
    },
    palette: {
      accent: { l: 0.64, c: 0.21, h: 28 },
      secondary: { l: 0.75, c: 0.09, h: 105 },
      base: { l: 0.13, c: 0.02, h: 80 },
    },
    layers: {
      air: [{ kind: "dust", intensity: 0.7, density: 0.7, speed: 0.6 }],
      light: null,
      film: null,
      skin: { id: "ants" },
    },
  },
  {
    key: "movie:297762",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes: "Wonder Woman: No Man's Land, grey smoke over the mud. The golden lasso, a worn braided cord with a low light of its own, is tied to the last letter, coiled at the knot and held by somebody above the frame; drifting smoke.",
    images: {
      backdrop: { tmdbPath: "/AaABt75ZzfMGrscUR2seabz4PEX.jpg", focal: { x: 0.45, y: 0.2 } },
      logo: { tmdbPath: "/triPIUVt1WIIoT8R6lRLUwC0F4F.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.14, h: 78 },
      secondary: { l: 0.55, c: 0.18, h: 25 },
      base: { l: 0.13, c: 0.025, h: 215 },
    },
    layers: {
      air: [{ kind: "smoke", intensity: 0.5, density: 0.6, speed: 0.6, color: "cool" }],
      light: null,
      film: null,
      skin: { id: "lasso" },
    },
  },
];
