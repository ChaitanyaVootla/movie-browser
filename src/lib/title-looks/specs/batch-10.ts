// Batch 10: Series: genre and dark
import type { TitleLook } from "../types";

export const BATCH_10: TitleLook[] = [
  {
    key: "series:66732",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Stranger Things: the Mind Flayer over Hawkins in a red storm, the kids on their bikes. Joyce's string lights across the top (the skin) are the star and carry the look alone: with the drifting fog of the Upside Down under them. No VHS/CRT (owner).",
    images: {
      // The Mind Flayer in the red sky and the bikes on the right; a dark tree fills the left for the title.
      backdrop: { tmdbPath: "/1BYl7gRNkDN5RUSSrq96jmG8jig.jpg", focal: { x: 0.74, y: 0.4 } },
      logo: { tmdbPath: "/uyVM5qGksUzCgwo6UU0UrHex8Oj.png" },
    },
    palette: {
      // The skin's own palette, frozen: title-card red, Upside Down blue.
      accent: { l: 0.64, c: 0.23, h: 25 },
      secondary: { l: 0.72, c: 0.12, h: 250 },
      base: null,
    },
    // The christmas-lights skin alone weighs 29 of the 30-point cap, so it carries the look by
    // itself: the fog and lightning that rode with it (36.8) are dropped.
    layers: {
      // The moving fog it had before (owner, Dec 10): the lights now blink on the compositor, so it fits.
      air: [{ kind: "fog", intensity: 0.55 }],
      // The Upside Down's storm: thunder flashes over the fog (owner, Dec 10).
      light: { kind: "lightning" },
      film: null,
      skin: { id: "christmas-lights" },
    },
  },
  {
    key: "series:1396",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Breaking Bad: the pilot's standoff in the New Mexico desert, Walt in his underwear with the RV and its pink smoke behind him. Hazmat yellow accent, periodic-table green secondary; the tumbleweed prop rolling across the desert is the star, with grain as its only support (a crisp clear day, so no dust).",
    images: {
      // Walt with the pistol right of centre; the RV and the open desert sky to his left.
      backdrop: { tmdbPath: "/sp1RSDvoVsbvDouQx1A75ebU35e.jpg", focal: { x: 0.6, y: 0.45 } },
      logo: { tmdbPath: "/chw44B2VnLha8iiTdyZcIW0ZELC.png" },
    },
    palette: {
      accent: { l: 0.86, c: 0.15, h: 100 },
      secondary: { l: 0.72, c: 0.12, h: 155 },
      base: null,
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.8 },
      skin: { id: "tumbleweed" },
    },
  },
  {
    key: "series:93405",
    version: 2,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Squid Game: the square-masked guard in pink under the dormitory's cold light. Guard pink accent, tracksuit teal secondary. The one living thing is the dalgona in its tin beside the logo, an umbrella pressed into it: the pointer is the needle scoring along the line, a click sends a crack running, three cracks and it snaps. Nothing else in the air.",
    images: {
      // The square guard centred between two circle guards; it sits right of the title on desktop.
      backdrop: { tmdbPath: "/kYd5XcqkoepnZ7MJjtIicfcdTlJ.jpg", focal: { x: 0.5, y: 0.4 } },
      logo: { tmdbPath: "/6YFWTX7fiGjWpsnJWLLV4RSbJWd.png" },
    },
    palette: {
      accent: { l: 0.74, c: 0.19, h: 355 },
      secondary: { l: 0.72, c: 0.09, h: 180 },
      base: null,
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "dalgona" },
    },
  },
  {
    key: "series:100088",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Last of Us: Joel and Ellie before a stained concrete wall on which the fungus already grows. It grows on: out of the picture's own rust-red branches it creeps along the wall, over the edges of the letters and opens there in banded shelves like those on dead wood, our own kinds. The hand tears it off, the threads come back. The two of them and the growth are measured on this still (mycelium/), so a new image needs new numbers.",
    images: {
      // Joel and Ellie on the right, the dark wall with the growth on the left.
      backdrop: { tmdbPath: "/SqAZjEqqBAYvyu3KSrWq1d0QLB.jpg", focal: { x: 0.75, y: 0.2 } },
      logo: { tmdbPath: "/msYtgZbEo8tAOJ37T50kgqulpKf.png" },
    },
    palette: {
      accent: { l: 0.74, c: 0.12, h: 58 },
      secondary: { l: 0.8, c: 0.07, h: 140 },
      base: { l: 0.13, c: 0.014, h: 165 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "mycelium", slot: "overlay" },
    },
  },
];
