// Batch 09: Thrillers, horror and auteurs
import type { TitleLook } from "../types";

export const BATCH_09: TitleLook[] = [
  {
    key: "movie:11324",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Shutter Island: Teddy's face behind the match on the right, the island and its lighthouse in a storm on the left. Match-flame accent, storm blue secondary. The hurricane that traps them: thin storm rain over the whole hero, and the walls closing in (vignette).",
    images: {
      // Teddy's face and the match on the right; the island in the storm on the left.
      backdrop: { tmdbPath: "/jCAtxJHGWZkVaBPhxc8XuR5YgJp.jpg", focal: { x: 0.8, y: 0.4 } },
      logo: { tmdbPath: "/dBXmlMoygo7x6FM5kwXxCMs3me2.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.14, h: 65 },
      secondary: { l: 0.7, c: 0.09, h: 235 },
      base: { l: 0.11, c: 0.03, h: 240 },
    },
    layers: {
      // Low sea fog (stage, cool, 0.8) was tried and dropped (render Dec 9): it laid a grey bank
      // behind the badges and the Watch row. The rain alone is the storm.
      air: [{ kind: "rain", zone: "full", density: 0.45, speed: 1.2, wind: 18, color: "cool", mist: false, seed: 11325 }],
      light: null,
      film: { kind: "vignette", intensity: 0.5 },
      skin: null,
    },
  },
];
