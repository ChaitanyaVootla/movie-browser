import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group L: Catch Me If You Can, Pirates of the Caribbean: Dead Man's Chest, Venom. */
export const BATCH_15L: TitleLook[] = [
  {
    key: "movie:335983",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Half man, half black: the black on his shoulder goes on to the left as real ferrofluid, a liquid magnet oil that stands up in hundreds of spikes round the chrome title. It feels the hand: spikes rise and lean after it, a stroke pulls the liquid out over the sky, and it creeps back. The blob is fitted to this still (ferrofluid/ferrofluid.ts, people outline): change the still only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/mUBsvochQCt4r0ezwEC1j2JIafp.jpg", focal: { x: 0.7, y: 0.3 } },
      logo: { tmdbPath: "/v1Q2CQKqFbS6JZzSryg3oqlZI2h.png", scale: 1.15 },
    },
    palette: {
      accent: { l: 0.78, c: 0.09, h: 235 },
      secondary: { l: 0.68, c: 0.17, h: 48 },
      base: { l: 0.1, c: 0.02, h: 250 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "ferrofluid", slot: "overlay" },
    },
  },
  {
    key: "movie:640",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Forged paper and a chase: the picture's own two arrows run on to the left under both lines of the title as fine line engraving, their strands moving against each other, with one giant rosette behind the men. All of it is our own abstract line work from sine waves, no picture of a real note. A stroke plucks the lines and inks them gold, a click engraves a seal and prints the title in another version, the third shows all three versions at once. Arrows and people are measured on this still (guilloche/guilloche.ts): change it only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/tMR4r33ukEoyfnxkkNnZ848BG9x.jpg", focal: { x: 0.6, y: 0.12 } },
      logo: { tmdbPath: "/4eM3QrHERkBCyHZtg3VXaJnO7nu.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.12, h: 228 },
      secondary: { l: 0.74, c: 0.17, h: 52 },
      base: { l: 0.2, c: 0.1, h: 262 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "guilloche", slot: "overlay" },
    },
  },
];
