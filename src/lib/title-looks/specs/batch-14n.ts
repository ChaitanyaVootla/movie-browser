import type { TitleLook } from "../types";

/** Top 100, one hand-made prop each (Dec 24 2026), group N. */
export const BATCH_14N: TitleLook[] = [
  {
    key: "series:71446",
    version: 3,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Money Heist: the crew in red jumpsuits inside the Dalí mask on black. Jumpsuit red accent, Mint gold secondary. The Professor's red paper bird stands beside the title; a click unfolds it to a creased sheet and folds the next one. Weather: a few large banknotes of our own engraving falling slowly, and the siege's searchlight.",
    images: {
      // The red mask and the crew on the right; pure black on the left.
      backdrop: { tmdbPath: "/jfl5bCKQSI6oU00NAbJ3kaySDti.jpg", focal: { x: 0.62, y: 0.45 } },
      logo: { tmdbPath: "/rYE1Jv1dzoCyjf0oES7L12gwH3D.png" },
    },
    palette: {
      accent: { l: 0.7, c: 0.2, h: 27 },
      secondary: { l: 0.82, c: 0.12, h: 85 },
      base: { l: 0.11, c: 0.03, h: 25 },
    },
    layers: {
      air: [],
      light: { kind: "searchlight", intensity: 0.6, seed: 71446 },
      film: null,
      skin: { id: "origami" },
    },
  },
  {
    key: "series:60574",
    version: 4,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Peaky Blinders: Tommy on the black horse under a dirty Birmingham sky, in his cap. A second cap, one of the family's, lies on the title (on wide screens it hangs from the last letter): herringbone tweed, a greasy band, a razor's edge sewn in the peak that catches the light; a click throws it. Furnace amber accent, steel grey-blue secondary, soot-black panel. Weather: grey smoke off the Watch row, a little slow coal soot.",
    images: {
      backdrop: { tmdbPath: "/xqwY1TqwKECESoMnSpitrNGN5OO.jpg", focal: { x: 0.6, y: 0.25 } },
      logo: { tmdbPath: "/eKsi6bSHYJp6pGABTFjTp2uG8Ux.png" },
    },
    palette: {
      accent: { l: 0.78, c: 0.13, h: 65 },
      secondary: { l: 0.72, c: 0.04, h: 240 },
      base: { l: 0.13, c: 0.01, h: 110 },
    },
    layers: {
      air: [
        { kind: "smoke", zone: "stage", intensity: 0.8, density: 1.1, speed: 0.5, band: { from: 0, to: 0.5 }, seed: 60574 },
        { kind: "ash", zone: "stage", intensity: 0.7, density: 0.3, speed: 0.5, scale: 0.8, color: "cool", band: { from: 0, to: 0.55 }, seed: 1919 },
      ],
      light: null,
      film: null,
      skin: { id: "razor-cap" },
    },
  },
  {
    key: "series:1402",
    version: 3,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "The Walking Dead: Rick walking away down the farm road under a sick sky. The show's olive-sepia grade as the accent, dried-blood rust secondary. Beside the title stand the hospital's two dented doors, chained, with the warning painted across them; something behind pushes them against the chain. Weather: thin smoke above the text, a few flies in the light.",
    images: {
      // Dark field on the left, the road and Rick right of centre: the doors need the dark (was the bright prison sky, /qpUAdvHZDe7Cl7X2uHO3K8swW6A.jpg).
      backdrop: { tmdbPath: "/ugndFTbGW9G4iGOu0H5zE6NDp85.jpg", focal: { x: 0.6, y: 0.4 } },
      logo: { tmdbPath: "/7CIJHjFz2fh4bo6kg1gfE51oENa.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.08, h: 100 },
      secondary: { l: 0.62, c: 0.15, h: 30 },
      base: { l: 0.13, c: 0.02, h: 105 },
    },
    layers: {
      air: [{ kind: "smoke", zone: "stage", intensity: 0.7, density: 0.9, speed: 0.5, band: { from: 0, to: 0.5 }, seed: 1402 }],
      light: null,
      film: null,
      skin: { id: "chained-doors" },
    },
  },
  {
    key: "series:76669",
    version: 2,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Elite: the class of Las Encinas in blazers on black. Tie red accent, police blue secondary. The school's gold cup stands beside the title, fingerprints on the shine; a click rocks it to the edge of falling and a camera flashes. Weather: the light of the pool on the dark wall, and a police light that sweeps the room at intervals.",
    images: {
      // The first class, right of centre on pure black.
      backdrop: { tmdbPath: "/oxemi68i6enFcFwQ1MfoboTN4oW.jpg", focal: { x: 0.7, y: 0.4 } },
      logo: { tmdbPath: "/do6W20pUPPuKHTeZ5Qw2YGdTF2Q.png", scale: 0.86 },
    },
    palette: {
      accent: { l: 0.66, c: 0.2, h: 22 },
      secondary: { l: 0.66, c: 0.16, h: 255 },
      base: { l: 0.11, c: 0.02, h: 235 },
    },
    layers: {
      air: [],
      // The caustics layer refracts the picture: on this black wall it shows nothing. The prop paints the pool's light.
      light: null,
      film: null,
      skin: { id: "trophy" },
    },
  },
];
