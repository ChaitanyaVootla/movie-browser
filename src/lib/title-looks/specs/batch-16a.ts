import type { TitleLook } from "../types";

/** Ranks 201 to 250, one hand-made prop each (Dec 26 2026), row A: The Hobbit: The Battle of the Five Armies, 300, The Hobbit: The Desolation of Smaug. */
export const BATCH_16A: TitleLook[] = [
  {
    key: "movie:122917",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Hobbit: The Battle of the Five Armies: he kneels in the open gate in the snow, the sword before him. Before the battle, armour: a heavy curtain of ring mail hangs in that gate, thousands of rings in four-in-one weave that catch its winter light, brass ones along the forged title. The hand drags folds into it, a blow runs through it as a wave of glints; the third lets it fall into a heap and draws it up again.",
    images: {
      backdrop: { tmdbPath: "/3UbaCMmqOd7mca4Y5DOzY2ZVTyX.jpg", focal: { x: 0.5, y: 0.35 } },
      logo: { tmdbPath: "/ojy7tlFLv6ZsgQxZXGNx760lmE6.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.045, h: 215 },
      secondary: { l: 0.76, c: 0.1, h: 70 },
      base: { l: 0.13, c: 0.02, h: 225 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "ring-mail" },
    },
  },
  {
    key: "movie:1271",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "300: the shield wall from the front, one pair of eyes above it. The same wall goes on across the dark side: big round shields of hammered bronze, plain or with a raised ring, the title in red paint on the foremost one. The hand pushes them, they lean, scrape sparks and lock again; clicks send arrows that stick and quiver; the third brings the shade of a cloud of arrows, then the wall opens as one and the sun is back. On a narrow desk it keeps below the faces.",
    images: {
      backdrop: { tmdbPath: "/ohAtFu88OpGA7ncecOD2HPVpFCB.jpg", focal: { x: 0.6, y: 0.4 } },
      logo: { tmdbPath: "/8mkufVXJvaL4otpC0LA3QyPYjVh.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.11, h: 80 },
      secondary: { l: 0.58, c: 0.21, h: 28 },
      base: { l: 0.13, c: 0.025, h: 65 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "shield-wall" },
    },
  },
];
