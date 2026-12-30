import type { TitleLook } from "../types";

/** Done again after the owner's ratings of Dec 27 2026, row E: Dunkirk, Aquaman, Passengers. */
export const BATCH_17E: TitleLook[] = [
  {
    key: "movie:374720",
    version: 3,
    frozenAt: "2026-12-27",
    tier: "top",
    notes:
      "The man on the shore in front of the burning harbour. The still's own fog, sea and black wet stones go on over the dark side: a heavy pillar of black oil smoke rolls up from a fire on the horizon, the cold Channel surf comes in between the stones, a wave stands up behind the title and falls on it, and the letters stand in the water like the men who waited in it. The hand stirs the smoke and pushes the water. Third click: a shadow and a straight line of bombs, each tower of water nearer, beside the title. The still is drawn again up to the man without the page's dark band; the join (uEnd), the cut-off plane that is left out (fog in tide.glsl.ts) and the outline of the people are fitted to this still: change it only with a new trace. Eight small programs instead of one: they draw 0.8 s after linking, the single one needed 5.6 s.",
    images: {
      backdrop: { tmdbPath: "/ddIkmH3TpR6XSc47jj0BrGK5Rbz.jpg", focal: { x: 0.5, y: 0.5 } },
      logo: { tmdbPath: "/aGxTNETaoP97xGEUI6OIy68OM7L.png", scale: 1.1 },
    },
    palette: {
      accent: { l: 0.8, c: 0.07, h: 205 },
      secondary: { l: 0.68, c: 0.15, h: 20 },
      base: { l: 0.1, c: 0.018, h: 215 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "cold-tide", slot: "overlay" },
    },
  },
  {
    key: "movie:297802",
    version: 4,
    frozenAt: "2026-12-30",
    tier: "top",
    notes:
      "Aquaman: THE golden trident, of our own noble plain design (three barbed hollow-ground blades, a ribbed boss, a fluted socket, old wound wire, rings, a long hammered shaft), a real mesh of cast gold that mirrors his sea: worn bright at the edges, brown and a little green in the grooves, nets of light running over it, small bubbles sitting on it. It leans behind the title out of the page's top, its shaft goes down before the still's sharks into the haze. It is heavy and slow in the water: the hand turns its points and pulls them along, threads of spun water stay behind them; hold: the water (and the picture behind it) winds round the head and light gathers in it; click: it draws back and thrusts, a ring of pressure bends the picture like glass, silver air bursts, light runs down the shaft; third click: it rises upright behind the title, turns twice in a tall column of water, strikes, the letters are gold, and it goes home. No fish of ours, no sign or shape of the film's trident. He and his staff stay in front (people in gold-trident/trident.ts): change the still only with a new trace. Light water-blue accent, the gold as secondary.",
    images: { backdrop: { tmdbPath: "/qkOw5IZXESOiRH4wzdIYJlBZiCp.jpg", focal: { x: 0.5, y: 0.35 } }, logo: { tmdbPath: "/ielf90yr9V0TBFN4ct8m7MFjsIY.png", scale: 1.4 } },
    palette: {
      accent: { l: 0.8, c: 0.11, h: 215 },
      secondary: { l: 0.81, c: 0.13, h: 84 },
      // The deep water at the still's left edge.
      base: { l: 0.13, c: 0.04, h: 240 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "gold-trident", slot: "overlay" },
    },
  },
  {
    key: "movie:274870",
    version: 4,
    frozenAt: "2026-12-30",
    tier: "top",
    notes:
      "Passengers: five thousand people sleep, one pod opens ninety years too early. The still is the two of them hand in hand before the light at the end of a walkway; along that walkway, in its own perspective, stand ranks of sleeping pods of our own design: white shells, a warm metal frame, domed thick glass with frost grown on it, rings of light and a warm glow inside, nobody to be seen. By itself one lamp down the row turns amber, the rings climb in the near pod, its lid gives a breath of vapour, opens a hand's width and closes. The hand wipes the frost (it grows back) and pods under it stir; click: the lid swings open, mist rolls out, warm light falls on the letters and the light runs down the rows into the depth; third: all of them open from the door to us, blue and amber, and sleep again. The camera is the still's own (viewOf in sleep-pod/bay.ts) and the two stay clear (people in sleep-pod.ts): change the still only with a new trace and a new camera.",
    images: {
      backdrop: { tmdbPath: "/gHz4ZQytRs8YGrqFMwB3Vrr8pig.jpg", focal: { x: 0.5, y: 0.45 } },
      logo: { tmdbPath: "/dPUnw6Dhmuh5mOWYhdGPD7jdXwN.png", scale: 1.4 },
    },
    palette: {
      accent: { l: 0.8, c: 0.1, h: 222 },
      secondary: { l: 0.78, c: 0.12, h: 62 },
      base: { l: 0.095, c: 0.018, h: 12 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "sleep-pod", slot: "overlay" },
    },
  },
];
