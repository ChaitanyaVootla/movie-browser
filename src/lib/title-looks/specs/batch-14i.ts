import type { TitleLook } from "../types";

/** Top 100, one hand-made prop each (Dec 24 2026), group I. */
export const BATCH_14I: TitleLook[] = [
  {
    key: "movie:37165",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "The Truman Show: Truman on the stairs, his hand on the painted sky at the end of his world. Sky-blue secondary, the logo's red as accent, night-blue panel. The studio lantern (the one marked SIRIUS that fell out of that sky) hangs in the same light and looks at him; a click lights it, the next one lets it fall, and it rains only on the pointer. In narrow windows the prop darkens the bright sky behind the words. No grain.",
    images: {
      backdrop: { tmdbPath: "/rmiG2uwcNoGFmBKMoa1pIcf514L.jpg", focal: { x: 0.4, y: 0.5 } },
      logo: { tmdbPath: "/aJ2AF1aAyOENToUMEmNAGKSSC4x.png" },
    },
    palette: {
      accent: { l: 0.64, c: 0.2, h: 22 },
      secondary: { l: 0.78, c: 0.08, h: 255 },
      base: { l: 0.2, c: 0.045, h: 262 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "studio-light" },
    },
  },
  {
    key: "movie:12",
    version: 2,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Finding Nemo: Marlin and Dory in open teal water over the reef. Clownfish orange accent, Dory blue secondary, deep-water base so the bright still fades into sea. The play is the title: a sea anemone on the reef with a young clownfish (a wild one, our own drawing) in it. Click him and he hides in the still, behind the tube sponge, Dory's tail, the purple coral, the reef or the letters; find him three times and the sun breaks through while he swims home through the O. Weather: a few bubbles.",
    images: {
      backdrop: { tmdbPath: "/jpnwNUmph2nFzLYXhD91Xe8DYhd.jpg", focal: { x: 0.72, y: 0.45 } },
      logo: { tmdbPath: "/aTQuG0z538uhIfkqZp2cyBnvSdD.png" },
    },
    palette: {
      accent: { l: 0.76, c: 0.18, h: 50 },
      secondary: { l: 0.7, c: 0.15, h: 255 },
      base: { l: 0.17, c: 0.05, h: 215 },
    },
    layers: {
      // A few only: his own bubbles are the hint where he hides (dense bubbles never read on this still, Dec 9).
      air: [{ kind: "bubbles", zone: "stage", intensity: 0.8, density: 0.35, scale: 0.9, speed: 0.6, color: "white", seed: 12 }],
      light: null,
      film: null,
      skin: { id: "anemone" },
    },
  },
  {
    key: "movie:585",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Monsters, Inc.: the scare floor, Sulley in the door station and Mike with his clipboard, thumbs up. The next door for that station is Boo's: white, pink flowers painted over its panels, it hangs from the factory rail beside the title, a caged red lamp above it like the one on the station. A click lights the lamp, it opens on her warm bedroom, slams, and the rail takes it for a ride. Mike's green accent, Sulley's turquoise secondary, the navy of the hall as panel. No layer: its own dust rides in that light.",
    images: {
      backdrop: { tmdbPath: "/6gcgtaiWgkFJptFG7l3dkfxJF75.jpg", focal: { x: 0.55, y: 0.4 } },
      logo: { tmdbPath: "/grDBSGzGzDDvKezYNQWB65MkJXu.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.19, h: 125 },
      secondary: { l: 0.77, c: 0.09, h: 195 },
      base: { l: 0.13, c: 0.045, h: 262 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "closet-door" },
    },
  },
  {
    key: "movie:354912",
    version: 2,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Coco: Hector, Miguel and Dante playing on the marigold bridge, the Land of the Dead and its fireworks behind them. Marigold accent, the city's night violet as secondary and panel. A third guitar, the white skull one, stands on the same bridge at the front, half in the petals and lit by them from below, its head leaning the other way than Miguel's; a click strums it and lifts the petals at its foot. Weather: marigold petals, kept above the tagline. No grain.",
    images: {
      backdrop: { tmdbPath: "/rYr391KuafR6Yql4hhpk5EPZFu7.jpg", focal: { x: 0.55, y: 0.42 } },
      logo: { tmdbPath: "/piI1AMDUzJTZVcIjcJiJzdbzd4A.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.17, h: 62 },
      secondary: { l: 0.62, c: 0.16, h: 285 },
      base: { l: 0.14, c: 0.055, h: 278 },
    },
    layers: {
      // Marigold petals drifting left past the picture. The band ends above the tagline, on phones too.
      air: [{ kind: "petals", zone: "stage", intensity: 1.2, density: 1.1, scale: 0.7, speed: 0.5, wind: 200, color: "warm", band: { from: 0, to: 0.56 }, seed: 354912 }],
      light: null,
      film: null,
      skin: { id: "coco-guitar" },
    },
  },
];
