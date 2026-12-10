// Batch 07: Crime and drama classics
import type { TitleLook } from "../types";

export const BATCH_07: TitleLook[] = [
  {
    key: "movie:550",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Fight Club: the last shot, two silhouettes hand in hand at the glass as the towers stand in the night. Soap pink accent, sodium teal secondary. Nothing drifts in this film: what it has is the print itself (Tyler is a projectionist), so coarse 1999 grain and a faint projector gate flicker.",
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
      light: { kind: "projector", intensity: 0.35 },
      film: { kind: "grain", intensity: 1 },
      skin: null,
    },
  },
  {
    key: "movie:278",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Shawshank Redemption: Andy in the rain, arms out, lit gold from above with dark all round him. Backlit gold accent, prison slate secondary, the art's warm black as the ground. The rain IS the film and the still's own painted rain carries it; our rain layer could not match it (grey, wrong slant), so grain only.",
    images: {
      // Andy centre-right in the rain, darkness all round; the title sits in real dark.
      backdrop: { tmdbPath: "/2YYOTdAI7vN4Iid3ckvtfr4NhTE.jpg", focal: { x: 0.52, y: 0.45 } },
      logo: { tmdbPath: "/1K53E8WXQW76Scg8upBObXSrbgN.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.13, h: 78 },
      secondary: { l: 0.7, c: 0.04, h: 240 },
      base: { l: 0.13, c: 0.025, h: 60 },
    },
    layers: {
      // Rain was tried and removed (render Dec 9): the engine's rain stays blue-grey under a warm
      // tint (12% mix), slants top-left to bottom-right against the art's right-to-left streaks
      // whatever the wind, and lays a grey mist bank behind the Watch row. The still's own rain
      // carries the moment until rain gets a gold tint and a mirrored slant.
      // Backlit gold rain at the still's own slant (streaks 38-42 deg, falling right to left).
      // Presets (Dec 10): the rain preset (no lightning: the still is backlit, not a storm sky) expands
      // to exactly the raw layers it had (seed = id, mist off). Pinned in presets.test.ts.
      presets: [
        { id: "rain", intensity: 0.9, density: 0.8, speed: 1.1, wind: -40, color: "warm" },
        { id: "film-grain", amount: 0.7 },
      ],
    },
  },
  {
    key: "movie:680",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Pulp Fiction: Vincent and Jules, guns up, pointing left straight at the title. Title-card yellow accent, pulp red secondary. The one living thing is the briefcase, closed, beside the logo: a line of gold leaks from its seam, and a click lifts the lid a hand's width so the light spills over the letters before it shuts again. We never see what is inside. Nothing else.",
    images: {
      // Vincent and Jules right of centre, guns pointing left at the title.
      backdrop: { tmdbPath: "/suaEOtk1N1sgg2MTM7oZd2cfVp3.jpg", focal: { x: 0.58, y: 0.35 } },
      logo: { tmdbPath: "/oU7zwos6WQC69G18eD5FkoUf9hS.png" },
    },
    palette: {
      accent: { l: 0.86, c: 0.16, h: 95 },
      secondary: { l: 0.6, c: 0.21, h: 27 },
      base: { l: 0.13, c: 0.02, h: 80 },
    },
    layers: {
      // Thin warm smoke was tried and removed (render Dec 9): it showed as grey puffs low by
      // the Watch row, not haze in the doorway light. With the prop: no air, light or grain.
      air: [],
      light: null,
      film: null,
      skin: { id: "briefcase" },
    },
  },
  {
    key: "movie:13",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Forrest Gump: Forrest on the bench set to the right, open sky on the left and no painted feather. Sky blue accent, the suit's cream secondary, a dark step of the sky as the ground so the pale still fades into blue-black. The one living thing is the feather, see-sawing down through the open sky. Nothing else.",
    images: {
      // Forrest on the bench right of centre; open sky on the left for the title.
      backdrop: { tmdbPath: "/yHLeRdHlEqeoKvbQqHkPZdAXnSR.jpg", focal: { x: 0.72, y: 0 } },
      logo: { tmdbPath: "/as10mpHSWebQVXwMbwQfWYfR27F.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.09, h: 235 },
      secondary: { l: 0.9, c: 0.04, h: 90 },
      base: { l: 0.17, c: 0.03, h: 240 },
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.4 },
      skin: { id: "feather" },
    },
  },
  {
    key: "movie:68718",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Django Unchained: the teaser, two silhouettes walking on a red field set hard right, the left empty. Title-card cream accent, blood red secondary, a dark step of the still's red as the ground. A flat poster field is a graphic: nothing drifts over it, only a grindhouse print's grain.",
    images: {
      // Two silhouettes on a red field, hard right; the whole left is empty.
      backdrop: { tmdbPath: "/s4cJQaj40SwMifUrrdtdOJsjnRO.jpg", focal: { x: 0.78, y: 0.45 } },
      logo: { tmdbPath: "/jazJuNCTgENTamRtGIOG4rlqNF5.png" },
    },
    palette: {
      accent: { l: 0.92, c: 0.05, h: 95 },
      secondary: { l: 0.58, c: 0.22, h: 27 },
      base: { l: 0.16, c: 0.06, h: 27 },
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 1 },
      skin: null,
    },
  },
  {
    key: "movie:106646",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Wolf of Wall Street: Jordan, arms wide, the office party behind him with gold confetti already in the air. The poster's yellow accent, money green secondary. The party's confetti drifts out of the picture around the title, gold and cream only. Digital and glossy: no grain.",
    images: {
      // Jordan centred, arms wide, confetti in the air.
      backdrop: { tmdbPath: "/7Nwnmyzrtd0FkcRyPqmdzTPppQa.jpg", focal: { x: 0.5, y: 0.3 } },
      logo: { tmdbPath: "/2A8goscJLYq99rIQupJ4iYnKgGQ.png" },
    },
    palette: {
      accent: { l: 0.86, c: 0.16, h: 92 },
      secondary: { l: 0.72, c: 0.12, h: 150 },
      base: { l: 0.14, c: 0.015, h: 80 },
    },
    layers: {
      air: [{ kind: "confetti", zone: "stage", intensity: 0.8, density: 0.5, speed: 0.6, color: "warm", seed: 106646 }],
      light: null,
      film: null,
      skin: null,
    },
  },
];
