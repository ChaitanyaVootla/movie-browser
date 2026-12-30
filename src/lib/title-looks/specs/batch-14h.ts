import type { TitleLook } from "../types";

/** Top 100, one hand-made prop each (Dec 24 2026), group H. */
export const BATCH_14H: TitleLook[] = [
  {
    key: "movie:76341",
    version: 3,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Mad Max: Fury Road: Max and Furiosa with guns drawn, the war party in the toxic storm behind them. The Doof Warrior's double-neck of scrap hangs in that storm on bungee cords and fires by itself at uneven times, from a cough to a long riff; the wind bends the flame, which lights sand, photo and title. Sand runs over the ground and the letters in gusts, a tumbleweed or a motorbike wheel bounces past, dry lightning lights the clouds. A click or a strum plays it, more playing is more fire, and every third go sprays the title chrome. The skin makes the storm itself, so there is no air layer.",
    images: {
      // Max and Furiosa back to back with guns drawn, the war party in the dust behind them, a strip of sand in front.
      backdrop: { tmdbPath: "/gqrnQA6Xppdl8vIb2eJc58VC1tW.jpg", focal: { x: 0.5, y: 0.4 } },
      logo: { tmdbPath: "/iuQ4XVqH8S6ztJopadow5QgEpod.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.16, h: 65 },
      secondary: { l: 0.74, c: 0.1, h: 205 },
      base: { l: 0.14, c: 0.03, h: 215 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "doof-guitar" },
    },
  },
  {
    key: "movie:286217",
    version: 3,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "The Martian: Watney sitting alone under a cliff on the red sand. The old lander he digs out stands half buried beside the title, its two-eyed camera awake on the mast between two hand-lettered cards: it watches the pointer in servo steps and answers a click with YES, NO or a nod. Rust dust drifts low and thin over the plain.",
    images: {
      // Watney seated on the right under the cliff; open sand and sky to the left.
      backdrop: { tmdbPath: "/qJfF062BqxitA5v0hbyGVz9wvFl.jpg", focal: { x: 0.8, y: 0.6 } },
      logo: { tmdbPath: "/aLQGKtChgaTIjt2TF7gtzgEfm2R.png" },
    },
    palette: {
      accent: { l: 0.76, c: 0.14, h: 45 },
      secondary: { l: 0.78, c: 0.07, h: 230 },
      base: { l: 0.13, c: 0.025, h: 45 },
    },
    layers: {
      air: [{ kind: "dust", intensity: 0.8, density: 0.8, speed: 1.3, scale: 0.8, wind: 185, color: "accent", band: { from: 0.45, to: 0.85 }, seed: 286217 }],
      light: null,
      film: null,
      skin: { id: "pathfinder" },
    },
  },
  {
    key: "movie:135397",
    version: 3,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Jurassic World: Owen riding with the raptor squad through the wet night jungle. One of the park's glass balls stands empty in the grass beside the badge, its cabin always level: the pointer rolls it, a click is something big hitting it and starring the glass. A light rain falls (stage zone, off the raptors).",
    images: {
      // Owen on the motorbike on the right, the raptors around him; dark jungle to the left.
      backdrop: { tmdbPath: "/dF6FjTZzRTENfB4R17HDN20jLT2.jpg", focal: { x: 0.72, y: 0.45 } },
      // The round badge is tall: 1.15 brings it to the other wordmarks' weight.
      logo: { tmdbPath: "/vleUbBFlEGdxaazvzBMoZ5dHDoY.png", scale: 1.15, stretch: true },
    },
    palette: {
      accent: { l: 0.8, c: 0.14, h: 70 },
      secondary: { l: 0.72, c: 0.1, h: 150 },
      // The still is blue night: a navy ground, the amber stays for the accent.
      base: { l: 0.15, c: 0.03, h: 230 },
    },
    layers: {
      air: [{ kind: "rain", intensity: 0.8, density: 0.7, zone: "stage", color: "warm", seed: 135397 }],
      light: null,
      film: null,
      skin: { id: "gyrosphere" },
    },
  },
  {
    key: "movie:140607",
    version: 3,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "The Force Awakens: the Starkiller forest duel. Finn holds the blue saber on the right; Kylo Ren's crossguard, cracked and spitting, stands in the snow beside the title and faces him: it leans at the pointer, and a click makes it overload, gutter out and strike again. Heavy night snow; flakes that touch the blade go up in steam.",
    images: {
      // Finn in the snow forest, the blue blade raised, looking left; the red saber is not in this one.
      backdrop: { tmdbPath: "/ue9mA7YkXfAWsL89nge7rqQFhfD.jpg", focal: { x: 0.6, y: 0.3 } },
      logo: { tmdbPath: "/qFQtbbGKVtPv67JEnHWIdh5ZwJy.png" },
    },
    palette: {
      accent: { l: 0.7, c: 0.19, h: 27 },
      secondary: { l: 0.8, c: 0.06, h: 235 },
      // The forest still is snow-blue night: a navy ground, the red stays for the saber.
      base: { l: 0.155, c: 0.035, h: 245 },
    },
    layers: {
      air: [{ kind: "snow", zone: "stage", intensity: 1.15, density: 1.8, scale: 0.85, wind: 75, color: "cool", seed: 140607 }],
      light: null,
      film: null,
      skin: { id: "crossguard" },
    },
  },
];
