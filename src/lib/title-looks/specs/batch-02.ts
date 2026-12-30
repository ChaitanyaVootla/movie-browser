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
      "Fellowship: the Argonath, the two kings over the river with the boats tiny below; Ring gold accent, river teal secondary, the cliff's blue-black as the ground. The one living thing is the One Ring (cold, mood 0): it hangs in the seam and comes to you, its writing waking only as you near. Nothing else in the air; grain.",
    images: {
      // The Argonath: the kings right of centre over the river, dark cliff on the left for the title.
      backdrop: { tmdbPath: "/z51Wzj94hvAIsWfknifKTqKJRwp.jpg", focal: { x: 0.62, y: 0.35 } },
      logo: { tmdbPath: "/87sl6r7n7Qx0fALtLZFxM3mU3KM.png" },
    },
    palette: {
      accent: { l: 0.83, c: 0.12, h: 88 },
      secondary: { l: 0.76, c: 0.07, h: 195 },
      // The cliff's blue-black edge, so the still fades with no seam.
      base: { l: 0.14, c: 0.02, h: 200 },
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: { id: "one-ring", params: { mood: 0 } },
    },
  },
  {
    key: "movie:121",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Two Towers: Rohan. Éowyn on the steps of Meduseld over the wind-swept plain; straw-gold of the Golden Hall against a river-grey sky. The One Ring (mood 0.5, a faint ember line always there) is the one living thing; the driving chaff is gone so nothing fights it. Grain.",
    images: {
      // Éowyn at Edoras, right of centre, the open plain and mountains to her left.
      backdrop: { tmdbPath: "/6hqRs43s9F5BLz1LVEe8fvJYYtg.jpg", focal: { x: 0.74, y: 0.45 } },
      logo: { tmdbPath: "/wQKPueRWijP8kxqVvT4KtkjFHJ0.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.1, h: 92 },
      secondary: { l: 0.74, c: 0.05, h: 232 },
      // The still is grey-green Rohan daylight: a cool slate ground meets it without a seam.
      base: { l: 0.155, c: 0.016, h: 215 },
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.6 },
      skin: { id: "one-ring", params: { mood: 0.5 } },
    },
  },
  {
    key: "movie:122",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Return of the King: Gondor. Minas Tirith with Gandalf riding for the gate; beacon-fire gold accent and Mount Doom's ember secondary over the storm sky's blue-black. The One Ring at mood 1 is the fire now: always smouldering, quick to blaze. No embers; grain.",
    images: {
      // Minas Tirith right of centre, Gandalf's white horse on the plain; dark mountain side on the left.
      backdrop: { tmdbPath: "/9xOmYwIKLX8pTlDaLKdrvkao8Ju.jpg", focal: { x: 0.55, y: 0.45 } },
      logo: { tmdbPath: "/mZtF6SOsVddoK3I3VLi2oTZ5BR2.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.13, h: 72 },
      secondary: { l: 0.72, c: 0.17, h: 41 },
      // The storm sky's edge.
      base: { l: 0.14, c: 0.015, h: 240 },
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.8 },
      skin: { id: "one-ring", params: { mood: 1 } },
    },
  },
  {
    key: "series:1399",
    version: 2,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Game of Thrones: the Iron Throne in the dark. Winter is coming: slow, sparse snow (a few large soft flakes near, many small far) falls across the whole hero, over the throne too, as in the season 2 vision. Steel-blue accent, dragon-fire secondary. The one living thing is a raven on the title, about a quarter of the hero's height: a real 3D bird (feathers, hackles, wedge tail, wet eye) lit by the snow, with a little red from the throne. He looks about in quick jerks, eyes the pointer with one eye and then the other, leans in and hops over to it. A click sends him past the lens, across the throne and round behind its blades onto a pommel (or home again): the dragon's eyes in the photo flare and follow him, and red light runs up the swords. Hold and he comes to your hand, and lands where you let go. The third go opens the third eye: white eyes, a cold picture, and a flock out from behind the throne. The snow stays (the raven sits in the weather).",
    images: {
      // The Iron Throne on black; the throne sits right of the title on desktop and centred on phone.
      backdrop: { tmdbPath: "/zZqpAXxVSBtxV9qPBcscfXBcL2w.jpg", focal: { x: 0.5, y: 0.55 } },
      logo: { tmdbPath: "/6pObznbCoxVpY1lPQwJxETd7Phe.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.06, h: 232 },
      secondary: { l: 0.68, c: 0.17, h: 35 },
      // The art is near-black.
      base: { l: 0.11, c: 0.01, h: 250 },
    },
    layers: {
      air: [{ kind: "snow", zone: "full", intensity: 0.9, density: 0.5, speed: 0.6, wind: 20, color: "cool", seed: 1399 }],
      light: null,
      film: null,
      skin: { id: "raven" },
    },
  },
  {
    key: "movie:98",
    version: 3,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Gladiator: a man in the wheat at dusk; wheat gold and Roman crimson over a dusk-blue ground. Its prop is the picture's own field: it goes on past the picture under the title, one wind crosses both, and the visitor's hand parts it.",
    images: {
      // Maximus walking into the wheat on the right; runner-up /Ar7QuJ7sJEiC0oP3I8fKBKIQD9u.jpg.
      backdrop: { tmdbPath: "/hND7xAaxxBgaIspp9iMsaEXOSTz.jpg", focal: { x: 0.68, y: 0.5 } },
      logo: { tmdbPath: "/liF6t2gp6C5JTCvfF3biCCqFDx9.png", scale: 1.2, stretch: true },
    },
    palette: {
      accent: { l: 0.82, c: 0.11, h: 80 },
      secondary: { l: 0.64, c: 0.16, h: 27 },
      base: { l: 0.155, c: 0.03, h: 245 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "wheat" },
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
    version: 4,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Star Wars (1977): the painted night in which the farm boy lifts his blade to the stars. A blade of light with a hilt of our own (worn steel, brass, leather) wakes at the foot of the painting; its black ground turns out to be rock that goes on under the title, and only the blade lights it. It goes where the hand goes with weight and a smear of light, cuts lines into rock and letters that glow and cool, slashes on a click, crosses it on the next, and on the third is thrown in a wheel of light behind the title. The skin's ground, the people it spares and its place are measured on this image: a new one needs new numbers in star-saber/layout.ts.",
    images: {
      // The raised blade under the stars, the mask behind it, black rock in front and an open sky on the left.
      // Runner-up /6gKl2AECISVsMM2gMglxeeTJC61.jpg.
      backdrop: { tmdbPath: "/zqkmTXzjkAgXmEWLRsY4UpTWCeo.jpg", focal: { x: 0.77, y: 0.35 } },
      logo: { tmdbPath: "/a9snrFoKRQjebd8fbHgV9SefmoO.png" },
    },
    palette: {
      // The gold light on the figures, the blue of the painted sky, the night under the mountains.
      accent: { l: 0.84, c: 0.12, h: 82 },
      secondary: { l: 0.72, c: 0.13, h: 245 },
      base: { l: 0.13, c: 0.03, h: 255 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "star-saber" },
    },
  },
];
