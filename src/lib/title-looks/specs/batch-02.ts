// Batch 02: Middle-earth and epics (LOTR, Game of Thrones, Gladiator, Shōgun, Star Wars, The Mandalorian, Titanic)
import type { TitleLook } from "../types";

/*
 * Families:
 *  - The Lord of the Rings: one logo family (the gold engraved wordmark), gold accents
 *    from the Middle-earth Spotlight page (#c8a24a / #e7c573, ember #ff6a2b, river
 *    #2f5568), each film told by its own place: Moria; Edoras in Rohan; Minas Tirith.
 *  - Star Wars: one logo family (the white stacked wordmark), each by its own world:
 *    Tatooine's twin suns; Starkiller's snow forest; the Mandalorian's blue salt flat.
 *    The Tatooine amber recurs as the Mandalorian's secondary.
 */
export const BATCH_02: TitleLook[] = [
  {
    key: "movie:120",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Fellowship: the Ring's burnished gold over Moria's dark halls, Gandalf's staff the only light. Large warm dust motes hang in that light around the title and a candle glow warms the stone; Shire green held back for the counter-colour.",
    images: {
      // Gandalf in the Mines of Moria, staff raised, on the right; the dark stone on the left holds the title.
      backdrop: { tmdbPath: "/k14FKUpgcEzPOMwLm9lfh2L0tXK.jpg", focal: { x: 0.66, y: 0.4 } },
      logo: { tmdbPath: "/87sl6r7n7Qx0fALtLZFxM3mU3KM.png" },
    },
    palette: {
      accent: { l: 0.83, c: 0.11, h: 88 },
      secondary: { l: 0.76, c: 0.09, h: 135 },
      base: null,
    },
    layers: {
      air: [{ kind: "dust", intensity: 1.15, density: 1.2, scale: 1.2, color: "warm", seed: 120 }],
      light: { kind: "candle", intensity: 0.7 },
      film: { kind: "grain", intensity: 0.8 },
      skin: null,
    },
  },
  {
    key: "movie:121",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Two Towers: Rohan. Éowyn on the steps of Meduseld over the wind-swept plain; straw-gold of the Golden Hall against a river-grey sky, chaff driving across the dark beside the title on the wind she faces.",
    images: {
      // Éowyn at Edoras, right of centre, the open plain and mountains to her left.
      backdrop: { tmdbPath: "/6hqRs43s9F5BLz1LVEe8fvJYYtg.jpg", focal: { x: 0.62, y: 0.45 } },
      logo: { tmdbPath: "/wQKPueRWijP8kxqVvT4KtkjFHJ0.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.1, h: 92 },
      secondary: { l: 0.74, c: 0.05, h: 232 },
      // The still is grey-green Rohan daylight: a cool slate ground meets it without a seam.
      base: { l: 0.155, c: 0.016, h: 215 },
    },
    layers: {
      air: [{ kind: "dust", intensity: 1.15, density: 1.3, speed: 1.5, scale: 1.15, wind: 190, color: "warm", seed: 121 }],
      light: null,
      film: { kind: "grain", intensity: 0.6 },
      skin: null,
    },
  },
  {
    key: "movie:122",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Return of the King: Gondor. Minas Tirith with Gandalf riding for the gate; beacon-fire gold accent and Mount Doom's ember secondary. Sparks from the lit beacons drift up through the dark mountainside beside the title, away from the White City.",
    images: {
      // Minas Tirith right of centre, Gandalf's white horse on the plain; dark mountain side on the left.
      backdrop: { tmdbPath: "/9xOmYwIKLX8pTlDaLKdrvkao8Ju.jpg", focal: { x: 0.55, y: 0.45 } },
      logo: { tmdbPath: "/mZtF6SOsVddoK3I3VLi2oTZ5BR2.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.13, h: 72 },
      secondary: { l: 0.72, c: 0.17, h: 41 },
      base: null,
    },
    layers: {
      air: [{ kind: "embers", intensity: 1, density: 0.8, seed: 122 }],
      light: null,
      film: { kind: "grain", intensity: 0.8 },
      skin: null,
    },
  },
  {
    key: "series:1399",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Game of Thrones: the Iron Throne in the dark. A song of ice and fire: snow drifting from the North and Targaryen embers rising together around the title; steel-blue accent, dragon-fire secondary.",
    images: {
      // The Iron Throne on black; the throne sits right of the title on desktop and centred on phone.
      backdrop: { tmdbPath: "/zZqpAXxVSBtxV9qPBcscfXBcL2w.jpg", focal: { x: 0.5, y: 0.55 } },
      logo: { tmdbPath: "/6pObznbCoxVpY1lPQwJxETd7Phe.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.06, h: 232 },
      secondary: { l: 0.68, c: 0.17, h: 35 },
      base: null,
    },
    layers: {
      air: [
        { kind: "snow", intensity: 0.95, density: 0.6, wind: 20, color: "cool", seed: 1399 },
        { kind: "embers", intensity: 0.95, density: 0.4, seed: 1400 },
      ],
      light: null,
      film: { kind: "grain", intensity: 0.8 },
      skin: null,
    },
  },
  {
    key: "movie:98",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Gladiator: Elysium. Maximus walking into the wheat at dusk; wheat gold and Roman crimson over a dusk-blue ground, large golden chaff motes drifting on a slow wind beside the title, the field's seed heads in the last light.",
    images: {
      // Maximus walking into the wheat on the right; the field and the road open to the left.
      backdrop: { tmdbPath: "/hND7xAaxxBgaIspp9iMsaEXOSTz.jpg", focal: { x: 0.68, y: 0.5 } },
      logo: { tmdbPath: "/liF6t2gp6C5JTCvfF3biCCqFDx9.png", scale: 1.2 },
    },
    palette: {
      accent: { l: 0.82, c: 0.11, h: 80 },
      secondary: { l: 0.64, c: 0.16, h: 27 },
      // The Elysium still is graded dusk-blue: a blue-black ground, so the gold reads as the wheat.
      base: { l: 0.155, c: 0.03, h: 245 },
    },
    layers: {
      air: [{ kind: "dust", intensity: 1.15, density: 1.2, scale: 1.2, wind: 10, color: "warm", seed: 98 }],
      light: null,
      film: { kind: "grain", intensity: 0.8 },
      skin: null,
    },
  },
  {
    key: "series:126308",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Shōgun: the show's own sumi-e key art, crimson ink over teal mist. Crimson accent, teal secondary; teal ink-wash smoke curls up through the black beside the title, carrying the art's brushed mist across.",
    images: {
      // Toranaga on horseback in a sweep of red ink on the right; the left is black, made for a title.
      backdrop: { tmdbPath: "/vr1njg1TGQEXUSJm1ChVpy05p8p.jpg", focal: { x: 0.72, y: 0.35 } },
      logo: { tmdbPath: "/zjKGNDF2Kr6RQvONfiM0t2tm92T.png" },
    },
    palette: {
      accent: { l: 0.7, c: 0.18, h: 25 },
      secondary: { l: 0.74, c: 0.08, h: 195 },
      // The key art is black on the left: a near-black teal ground, not the accent red-brown.
      base: { l: 0.13, c: 0.014, h: 200 },
    },
    layers: {
      air: [{ kind: "smoke", intensity: 0.9, density: 1, color: "secondary", seed: 126308 }],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: null,
    },
  },
  {
    key: "movie:11",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Star Wars (1977): Luke under Tatooine's twin suns. Binary-sunset amber accent, lightsaber blue secondary; the first stars coming out over the homestead in the dark sky by the title (the still holds its suns, so no added light), 70s film grain.",
    images: {
      // The binary sunset: Luke and the suns right of centre, the homestead dark on the left.
      backdrop: { tmdbPath: "/4qCqAdHcNKeAHcK8tJ8wNJZa9cx.jpg", focal: { x: 0.62, y: 0.45 } },
      logo: { tmdbPath: "/a9snrFoKRQjebd8fbHgV9SefmoO.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.12, h: 62 },
      secondary: { l: 0.76, c: 0.12, h: 245 },
      base: null,
    },
    layers: {
      air: [{ kind: "stars", intensity: 1.3, density: 1.4, seed: 11 }],
      light: null,
      film: { kind: "grain", intensity: 0.9 },
      skin: null,
    },
  },
  {
    key: "movie:140607",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Force Awakens: the Starkiller forest duel. Kylo Ren's crossguard red against snow-blue night, small fast snow blowing sideways through the trees and over the title, one Abrams flare.",
    images: {
      // Kylo Ren in the snow forest, red saber lowered, right of centre; dark trees on the left.
      backdrop: { tmdbPath: "/4duv9lZltPGx7rCEv6Ir4EN4DRn.jpg", focal: { x: 0.62, y: 0.4 } },
      logo: { tmdbPath: "/qFQtbbGKVtPv67JEnHWIdh5ZwJy.png" },
    },
    palette: {
      accent: { l: 0.7, c: 0.19, h: 27 },
      secondary: { l: 0.8, c: 0.06, h: 235 },
      // The forest still is snow-blue night: a navy ground, the red stays for the saber.
      base: { l: 0.155, c: 0.035, h: 245 },
    },
    layers: {
      air: [{ kind: "snow", intensity: 0.9, density: 0.6, scale: 0.75, wind: 70, color: "cool", seed: 140607 }],
      light: { kind: "lens-flare", intensity: 0.5 },
      film: { kind: "grain", intensity: 0.8 },
      skin: null,
    },
  },
  {
    key: "series:82856",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Mandalorian: Din Djarin and Grogu on a mirror salt flat at dusk. Beskar steel-blue accent, Tatooine amber as the secondary (the Star Wars family). The dusk sky over the flat is dark beside the title, and a starfield comes out there: the galaxy he travels.",
    images: {
      // Mando and Grogu on the right; empty sky and salt flat to the left.
      backdrop: { tmdbPath: "/mleEJUPlGvckJWHMNZVjpPGMSL8.jpg", focal: { x: 0.78, y: 0.45 } },
      logo: { tmdbPath: "/qowGjblJme2BV2z5zOnKUR6zQVy.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.07, h: 245 },
      secondary: { l: 0.8, c: 0.12, h: 62 },
      base: null,
    },
    layers: {
      air: [{ kind: "stars", intensity: 1.3, density: 1.4, seed: 82856 }],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: null,
    },
  },
  {
    key: "movie:597",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Titanic: Jack and Rose flying at the bow at sunset. Rose-gold sunset accent, Heart of the Ocean blue secondary; warm sea spray and sunlit motes stream back past the title on the bow's wind (no sunset light: the still holds the real one).",
    images: {
      // The bow at sunset: the couple right of centre, open sea to the left.
      backdrop: { tmdbPath: "/AjoaBmNAmEPkAcQyhOk08u0mCcu.jpg", focal: { x: 0.6, y: 0.4 } },
      logo: { tmdbPath: "/rLzHguwcdni9Jam8rMtMlg5XG2D.png", scale: 0.85 },
    },
    palette: {
      accent: { l: 0.8, c: 0.1, h: 55 },
      secondary: { l: 0.72, c: 0.12, h: 250 },
      base: null,
    },
    layers: {
      air: [{ kind: "dust", intensity: 1.2, density: 1.3, speed: 2, wind: 180, color: "warm", seed: 597 }],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: null,
    },
  },
];
