import type { TitleLook } from "../types";

/** Dec 11 batch 13c: new custom-prop titles (owned by one Fable builder). */
export const BATCH_13C: TitleLook[] = [
  {
    key: "movie:862",
    version: 1,
    frozenAt: "2026-12-11",
    tier: "top",
    notes:
      "Toy Story: falling with style, Buzz carrying Woody through the open morning sky, the friendship and the joy of the film in one picture. Logo yellow accent, the logo's red secondary, a deep version of that sky's blue as the ground. The one living thing is the cowboy's worn brown hat hooked on a corner of the logo, the same felt as the one he wears up there: the pointer's wind lifts its brim, a click flips it through the air to another letter. No weather: it is a clear day.",
    images: {
      // The two in the middle of a clear sky; runner-up /yarBuMXgUffnoNMJWaZuyaghIRq.jpg.
      backdrop: { tmdbPath: "/1pFGRMwuVPcbk0fHeV5IFCj7w8W.jpg", focal: { x: 0.55, y: 0.42 } },
      logo: { tmdbPath: "/eX8LcW1zdjxvWNB5ZsZuhPO7NtP.png" },
    },
    palette: {
      accent: { l: 0.88, c: 0.17, h: 95 },
      secondary: { l: 0.62, c: 0.22, h: 27 },
      base: { l: 0.21, c: 0.065, h: 247 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "cowboy-hat" },
    },
  },
  {
    key: "movie:1771",
    version: 1,
    frozenAt: "2026-12-11",
    tier: "top",
    notes:
      "Captain America: The First Avenger: Steve in profile against the worn flag, set right, with no shield in the picture. Flag red accent, steel blue secondary, a blue-black ground. The one living thing is the round shield standing on the logo, its paint worn at the rim: a click sets it spinning on its edge and it rings down like a dropped lid; the next click kicks it back up. No weather: the still has none.",
    images: {
      // Profile close-up, face right of centre, flag on the left, no shield; runner-up /bUpV3bh1pp15Jw7xGR5NhpTM6SV.jpg.
      backdrop: { tmdbPath: "/ryf1UaxSxwKV0gshQOkLgdmcF7M.jpg", focal: { x: 0.62, y: 0.3 } },
      logo: { tmdbPath: "/cLNcYSCBtdZylLXScQYhEorqmSg.png" },
    },
    palette: {
      accent: { l: 0.62, c: 0.2, h: 25 },
      secondary: { l: 0.72, c: 0.07, h: 245 },
      base: { l: 0.16, c: 0.03, h: 250 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "shield" },
    },
  },
  {
    key: "movie:85",
    version: 1,
    frozenAt: "2026-12-11",
    tier: "top",
    notes:
      "Raiders of the Lost Ark: the boulder coming down the temple passage behind Indy: what happens after the idol is lifted. Idol gold accent, the logo's orange-red secondary, cave brown-black as the ground. The one living thing is our own golden idol on its stone pedestal beside the logo: a click lifts it, the pedestal sinks a finger's width and dust falls from above. The temple's dust hangs in the air, thin.",
    images: {
      // The boulder chase in the temple, Indy small and centre; no idol on a pedestal in frame.
      backdrop: { tmdbPath: "/buwzWhDaIH8VRYtj0wiFp9JTNnj.jpg", focal: { x: 0.55, y: 0.4 } },
      logo: { tmdbPath: "/pQwAK7zj1tU8bYdVI47v7bUpv5B.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.14, h: 82 },
      secondary: { l: 0.66, c: 0.19, h: 45 },
      base: { l: 0.14, c: 0.02, h: 70 },
    },
    layers: {
      presets: [{ id: "dust-motes", intensity: 1.0, density: 0.8 }],
      light: null,
      film: null,
      skin: { id: "idol" },
    },
  },
];
