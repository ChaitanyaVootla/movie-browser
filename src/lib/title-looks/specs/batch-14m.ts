import type { TitleLook } from "../types";

/** Top 100, one hand-made prop each (Dec 24 2026), group M. */
export const BATCH_14M: TitleLook[] = [
  {
    key: "series:60735",
    version: 3,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "The Flash: the first poster, the mask in the dark with gold light running off its ear. The lightning is his: it leaves the bolt at his ear, crawls the seams of the suit, lights his cowl and runs down the painted trail into the steel letters. Hold and it jumps to the hand, drag and it follows; let go and he runs the line that was drawn, laps the title (behind the letters, then in front) and goes home into the emblem. A click is the plain run; every other time a yellow suit is after him. The lightning is all the weather and light there is.",
    images: {
      // The mask half turned away, right of centre; the dark blue on the left is where he runs.
      backdrop: { tmdbPath: "/6ZdQTBy20HzWudZthAV7NkZWfIb.jpg", focal: { x: 0.5, y: 0.3 } },
      logo: { tmdbPath: "/6Pdq7hLfWyuuA83IwwWbjlXfJGc.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.14, h: 85 },
      secondary: { l: 0.62, c: 0.21, h: 28 },
      base: { l: 0.13, c: 0.025, h: 262 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "speed-force" },
    },
  },
  {
    key: "series:84958",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Loki: a big old clock movement of our own, open and half hidden behind the four letters, runs out of the dark towards the amber clock face in the still. It beats, runs down, stands and winds itself; drag a wheel and the train follows, turn the barrel to wind it, click and the anchor is knocked out (forwards, then backwards, then the whole movement comes apart in the air and closes again). It brings its own dust, which hangs on the train.",
    images: {
      // Loki in the jumpsuit on the right, the amber clock behind him; near-black brown on the left.
      backdrop: { tmdbPath: "/rSumVltOLWsmsK5wqWIDZEFGL2H.jpg", focal: { x: 0.7, y: 0.25 } },
      logo: { tmdbPath: "/6yb7XUr6l7ctCwf8OJ9NN5brQ53.png", scale: 1 },
    },
    palette: {
      accent: { l: 0.78, c: 0.15, h: 68 },
      secondary: { l: 0.66, c: 0.16, h: 150 },
      base: { l: 0.125, c: 0.03, h: 55 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "brass-works", slot: "behind-title" },
    },
  },
  {
    key: "series:60625",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Rick and Morty: Rick with the portal gun and Morty running for their lives from every monster of the show, over a candy-coloured planet. The green portal they are running for stands open beside the title, a thick slow swirl with a slimy lip that drips; it bulges at the pointer, and a click slaps it shut and splats it open again, burping something out. Portal green accent, Rick's hair blue secondary, the violet night of that sky as panel. No weather: the picture is full enough.",
    images: {
      backdrop: { tmdbPath: "/8aCek7W6BovH7M4enWjqrGptvQ8.jpg", focal: { x: 0.55, y: 0.3 } },
      logo: { tmdbPath: "/t8ghkw0LJf4SCqFANt3Nm0TsUM6.png", scale: 1 },
    },
    palette: {
      accent: { l: 0.84, c: 0.2, h: 135 },
      secondary: { l: 0.78, c: 0.1, h: 222 },
      base: { l: 0.15, c: 0.06, h: 280 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "portal" },
    },
  },
  {
    key: "series:85271",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "WandaVision: the couple split down the middle by the broadcast that hides the truth. An old television stands beside the title and will not stay in one decade: wood cabinet, sixties walnut, seventies plastic, eighties black box, with our own test cards and silhouettes on the tube. Near it the picture tears and a red hexagon shows through. Only broadcast light, no weather.",
    images: {
      backdrop: { tmdbPath: "/9AwBsi6h50o9w2tkKJHvDrGICQS.jpg", focal: { x: 0.6, y: 0.3 } },
      logo: { tmdbPath: "/bqIhmrQcPTqDqIkNhdiK5Epvk2D.png", scale: 1 },
    },
    palette: {
      accent: { l: 0.66, c: 0.2, h: 18 },
      secondary: { l: 0.72, c: 0.1, h: 205 },
      base: { l: 0.13, c: 0.02, h: 125 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "era-tv" },
    },
  },
];
