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
    key: "series:1402",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Walking Dead: Rick on the overturned bus at the prison, gun pointed toward the title. The show's sick olive-sepia grade as the accent, dried-blood rust secondary; smoke from the burning prison yard curls up through the grey beside the title.",
    images: {
      // Rick on the bus right of centre, the prison wall and an open grey sky on the left.
      backdrop: { tmdbPath: "/qpUAdvHZDe7Cl7X2uHO3K8swW6A.jpg", focal: { x: 0.6, y: 0.4 } },
      logo: { tmdbPath: "/7CIJHjFz2fh4bo6kg1gfE51oENa.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.08, h: 100 },
      secondary: { l: 0.62, c: 0.15, h: 30 },
      base: null,
    },
    layers: {
      air: [{ kind: "smoke", intensity: 0.9, density: 1, seed: 1402 }],
      light: null,
      film: { kind: "grain", intensity: 0.8 },
      skin: null,
    },
  },
  {
    key: "series:93405",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Squid Game: the square-masked guard in pink under the dormitory's cold light. Guard pink accent, tracksuit teal secondary. NEEDS A CUSTOM PROP: nothing in the catalog is this show (its imagery is the circle/triangle/square shapes, the dalgona, the doll, the piggy bank); searchlight and stage spotlight were tried and neither shows on this bright, full-frame still. Grain only until the prop exists.",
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
      film: { kind: "grain", intensity: 0.6 },
      skin: null,
    },
  },
  {
    key: "series:71446",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Money Heist: the crew in red jumpsuits inside the Dalí mask on black. Jumpsuit red accent, Mint gold secondary; police searchlights sweep the black outside the Mint beside the title (the siege), light grain.",
    images: {
      // The red mask and the crew on the right; pure black on the left.
      backdrop: { tmdbPath: "/jfl5bCKQSI6oU00NAbJ3kaySDti.jpg", focal: { x: 0.62, y: 0.45 } },
      logo: { tmdbPath: "/rYE1Jv1dzoCyjf0oES7L12gwH3D.png" },
    },
    palette: {
      accent: { l: 0.7, c: 0.2, h: 27 },
      secondary: { l: 0.82, c: 0.12, h: 85 },
      base: null,
    },
    layers: {
      air: [],
      light: { kind: "searchlight", intensity: 0.8, seed: 71446 },
      film: { kind: "grain", intensity: 0.6 },
      skin: null,
    },
  },
  {
    key: "series:60574",
    version: 2,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Peaky Blinders: Tommy in cap and coat, the street behind him lost in smoke and steam. Furnace amber accent, steel grey-blue secondary; grey smoke drifts out of the still's own smoke, held off the Watch row. The embers are dropped.",
    images: {
      backdrop: { tmdbPath: "/aKy57ZG61xTOk7ho9Rn82drz4PS.jpg", focal: { x: 0.8, y: 0.3 } },
      logo: { tmdbPath: "/eKsi6bSHYJp6pGABTFjTp2uG8Ux.png" },
    },
    palette: {
      accent: { l: 0.78, c: 0.13, h: 65 },
      secondary: { l: 0.72, c: 0.04, h: 240 },
      base: { l: 0.15, c: 0.01, h: 240 },
    },
    layers: {
      air: [{ kind: "smoke", zone: "stage", intensity: 0.9, density: 1.3, speed: 0.5, band: { from: 0, to: 0.7 }, seed: 60574 }],
      light: null,
      film: { kind: "grain", intensity: 0.8 },
      skin: null,
    },
  },
  {
    key: "series:100088",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Last of Us: Joel and Ellie on the wreck above overgrown Boston. Moss green accent, cordyceps amber secondary; cordyceps spores drift up through the dark beside the title, the infection in the air of the ruined city.",
    images: {
      // Joel and Ellie on the right, the ruined towers in the middle, wreckage on the left.
      backdrop: { tmdbPath: "/kQdyZtEo4iBjoJ82SX5oTCoRwjR.jpg", focal: { x: 0.65, y: 0.45 } },
      logo: { tmdbPath: "/msYtgZbEo8tAOJ37T50kgqulpKf.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.08, h: 135 },
      secondary: { l: 0.72, c: 0.13, h: 55 },
      base: null,
    },
    layers: {
      air: [{ kind: "spores", intensity: 1, density: 1.2, scale: 1.2, seed: 100088 }],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: null,
    },
  },
  {
    key: "series:76479",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Boys: Homelander standing over a burning Earth, cape in the flag. Supe-blood red accent, Vought navy secondary; red embers off the burning planet drift through the dark space by the title.",
    images: {
      // Homelander on the right edge of the Earth; dark space on the left.
      backdrop: { tmdbPath: "/bq28ajZaoMyzEIm6REelqyqtEDZ.jpg", focal: { x: 0.72, y: 0.4 } },
      logo: { tmdbPath: "/xawDgfkBQaocXR9CljBMjkYpXNK.png" },
    },
    palette: {
      accent: { l: 0.7, c: 0.2, h: 25 },
      secondary: { l: 0.72, c: 0.1, h: 255 },
      base: null,
    },
    layers: {
      air: [{ kind: "embers", intensity: 1, density: 0.5, color: "accent", seed: 76479 }],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: null,
    },
  },
  {
    key: "series:119051",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Wednesday: under her black umbrella in the purple storm over Nevermore. Pale violet accent on the storm's purple ground; the still's rain carries on hard beside the title (stage zone). No added lightning: the bolts would land on her face.",
    images: {
      // Wednesday and her umbrella right of centre; storm cloud and Nevermore spires on the left.
      backdrop: { tmdbPath: "/boR3zZPyrO2DzSdsLQO0MqKgdLX.jpg", focal: { x: 0.62, y: 0.4 } },
      logo: { tmdbPath: "/tfFLrJbiv64mo8PANcTSI2kuhM8.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.08, h: 295 },
      secondary: { l: 0.7, c: 0.1, h: 260 },
      base: null,
    },
    layers: {
      air: [{ kind: "rain", intensity: 1.3, density: 1.3, zone: "stage", seed: 119051 }],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: null,
    },
  },
  {
    key: "series:75006",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Umbrella Academy: the siblings under umbrellas at Reginald's funeral. Academy-blazer crimson accent on a rain-slate ground; the funeral's downpour falls hard beside the title and fades out over the picture.",
    images: {
      // The family in a row under umbrellas, Luther scattering the ashes on the right.
      backdrop: { tmdbPath: "/8IZ2UxuFePxmMhzyqpBGNN6VznQ.jpg", focal: { x: 0.6, y: 0.5 } },
      logo: { tmdbPath: "/w1q14sj3wqwIqH2cqLvJLm0DVd5.png" },
    },
    palette: {
      accent: { l: 0.72, c: 0.15, h: 20 },
      secondary: { l: 0.74, c: 0.05, h: 240 },
      base: { l: 0.155, c: 0.025, h: 250 },
    },
    layers: {
      air: [{ kind: "rain", intensity: 1.4, density: 1.4, zone: "stage", seed: 75006 }],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: null,
    },
  },
  {
    key: "series:60735",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Flash: Barry running down a Central City street inside the Speed Force's golden lightning. Lightning gold accent, suit red secondary; fast gold sparks thrown off the Speed Force stream through the dark beside the title. No light layer: the still is already full of lightning, an added bolt vanished into it.",
    images: {
      // The Flash small in the centre of the street, lightning spreading out; dark buildings on the left.
      backdrop: { tmdbPath: "/gFkHcIh7iE5G0oVOgpmY8ONQjhl.jpg", focal: { x: 0.5, y: 0.45 } },
      logo: { tmdbPath: "/6Pdq7hLfWyuuA83IwwWbjlXfJGc.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.14, h: 85 },
      secondary: { l: 0.64, c: 0.2, h: 28 },
      base: null,
    },
    layers: {
      air: [{ kind: "embers", intensity: 1.2, density: 0.55, speed: 2, color: "accent", seed: 60735 }],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: null,
    },
  },
];
