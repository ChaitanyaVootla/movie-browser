// Batch 04: MCU II (Guardians, Thor, Black Panther, Doctor Strange, Ant-Man, Spider-Man MCU, Loki, WandaVision)
import type { TitleLook } from "../types";

export const BATCH_04: TitleLook[] = [
  {
    key: "movie:118340",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Guardians of the Galaxy: the five on the right against the blue nebula, black space on the left. Star-Lord orange accent, nebula blue secondary. Its prop (Quill's mixtape) is not built yet: until then nothing but the still, which has its own stars.",
    images: {
      // The five on the right, black space on the left for the gold title.
      backdrop: { tmdbPath: "/7O8ZDkC0pZNLIuux2w2WCUE6hLD.jpg", focal: { x: 0.66, y: 0.3 } },
      logo: { tmdbPath: "/qXUQy7begZiYrX2NpHDdqlYjchS.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.15, h: 60 },
      secondary: { l: 0.74, c: 0.12, h: 245 },
      base: { l: 0.11, c: 0.02, h: 255 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "mixtape" },
    },
  },
  {
    key: "movie:10195",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Thor: Thor's face on black, cape red and lightning blue-white; its prop is Mjolnir set down on the title.",
    images: {
      // Thor on one knee in blue lightning and flying rubble. Before: his face among four others (/cgRtc2ifBS9UHa0GbSmwg1Blahe.jpg).
      backdrop: { tmdbPath: "/1wOu8rdvPxU1ObHi20VcRhfNpbo.jpg", focal: { x: 0.5, y: 0.3 } },
      logo: { tmdbPath: "/hMsEkmuORDx0ohIU3pAFdTVCxME.png" },
    },
    palette: {
      accent: { l: 0.62, c: 0.2, h: 27 },
      secondary: { l: 0.86, c: 0.07, h: 235 },
      base: { l: 0.1, c: 0.01, h: 260 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "mjolnir" },
    },
  },
  {
    key: "movie:315635",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Spider-Man: Homecoming: Peter lying on a ledge over the East River in the suit, the school blazer and headphones, the city behind: a kid's summer with a mask on. Suit red accent, the blazer's yellow secondary, the river's deep blue as ground. Its prop is web strands strung from the title, kept clear of the mask.",
    images: {
      // 1920 wide; the mask at (0.9, 0.42), his knee at (0.29, 0.2), no webs shot. Runner-up /sDClXq6niPCHY2I6wwbYw2FZUU2.jpg.
      backdrop: { tmdbPath: "/tPpYGm2mVecue7Bk3gNVoSPA5qn.jpg", focal: { x: 0.75, y: 0.5 } },
      logo: { tmdbPath: "/dBuI6v9X484QeG3fb4oH8RJ7021.png" },
    },
    palette: {
      accent: { l: 0.63, c: 0.22, h: 25 },
      secondary: { l: 0.8, c: 0.15, h: 85 },
      base: { l: 0.165, c: 0.035, h: 245 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "web", params: { faceX: 0.9, faceY: 0.42, faceR: 0.08 } },
    },
  },
  {
    key: "movie:284052",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Doctor Strange: Strange in the cloak before the Sanctum's round window. Spark orange accent, cloak red secondary; its prop is a sling-ring portal.",
    images: {
      // 1920 wide; no portal in it. Runner-up /dGsr8AjDYs5JaboTpHiSJEXdwyp.jpg.
      backdrop: { tmdbPath: "/kkoiH8ZWxJ9WSAjOadGtuHUQxbm.jpg", focal: { x: 0.56, y: 0.18 } },
      logo: { tmdbPath: "/q6hKuJp19Gysimx9nNaNUzWqth5.png" },
    },
    palette: {
      accent: { l: 0.78, c: 0.16, h: 60 },
      secondary: { l: 0.56, c: 0.18, h: 25 },
      base: { l: 0.11, c: 0.02, h: 250 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "sling-ring" },
    },
  },
];
