import type { TitleLook } from "../types";

/** Dec 11 batch 13c: new custom-prop titles (owned by one Fable builder). */
export const BATCH_13C: TitleLook[] = [
  {
    key: "movie:862",
    version: 1,
    frozenAt: "2026-12-11",
    tier: "top",
    notes:
      "Toy Story: Andy's hands full of Buzz, the new favourite, in the bright bedroom; Woody is out of frame, and his hat is not in the picture. Logo yellow accent, the logo's red secondary, the wallpaper's deep blue as the ground. The one living thing is the cowboy's worn brown hat hooked on a corner of the logo: the pointer's wind lifts its brim, a click flips it through the air to another letter. No weather: it is a sunny room.",
    images: {
      // Andy's hand playing Buzz in the room, no hat in frame; runner-up /2lhpf6ymXxDHSPQ3TlcQFQrTDgK.jpg (the aliens).
      backdrop: { tmdbPath: "/ed5mA8kaM5hhVT1k0pmhPKwoVhu.jpg", focal: { x: 0.42, y: 0.55 } },
      logo: { tmdbPath: "/eX8LcW1zdjxvWNB5ZsZuhPO7NtP.png" },
    },
    palette: {
      accent: { l: 0.88, c: 0.17, h: 95 },
      secondary: { l: 0.62, c: 0.22, h: 27 },
      base: { l: 0.17, c: 0.05, h: 255 },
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
