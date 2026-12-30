// Batch 12: the atmosphere base (Dec 9 2026). Titles whose right answer is the
// still plus a tuned atmosphere (or nothing), chosen to teach the recipe
// (.superpowers/sdd/2026-12-07-title-looks/recipe.md, direction-atmosphere.md).
import type { TitleLook } from "../types";

export const BATCH_12: TitleLook[] = [
  {
    key: "movie:281957",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Revenant: his scarred face with the forest in his brow, cold blue air and long red traces of sparks. A small fire burns in the snow at the foot of the title, and its sparks fly across to the ones in the picture. The pointer is the wind: a breath feeds it, a gust nearly puts it out.",
    images: {
      // Runner-up /mNQtUJv1F3u0uSKILFrGjIHqkxx.jpg (the red glow low on the left).
      backdrop: { tmdbPath: "/7LAHNbTToy7KDsAa2Z1IOG6wLGC.jpg", focal: { x: 0.8, y: 0.2 } },
      logo: { tmdbPath: "/nmDxpqpztt10b17RKSCnLZLOy0x.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.06, h: 232 },
      secondary: { l: 0.66, c: 0.19, h: 32 },
      base: { l: 0.12, c: 0.025, h: 245 },
    },
    layers: {
      // The storm is the prop's own snow: no weather preset beside it.
      air: [],
      light: null,
      film: null,
      skin: { id: "ember-bed" },
    },
  },
  {
    key: "movie:4348",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Pride & Prejudice: Elizabeth and Darcy at dawn in the misty field. Dawn gold accent, sage secondary, the field's grey-green as the ground. No layer: the mist is already in the photograph, lit by the sunrise, and our grey fog would only bank behind the buttons.",
    images: {
      backdrop: { tmdbPath: "/3nSA1OeUViewHLqHVHgRx6vl1Dh.jpg", focal: { x: 0.58, y: 0.35 } },
      logo: { tmdbPath: "/o22Lps47NOBwxru74225Sirkesh.png" },
    },
    palette: {
      accent: { l: 0.86, c: 0.09, h: 85 },
      secondary: { l: 0.74, c: 0.06, h: 140 },
      base: { l: 0.16, c: 0.02, h: 130 },
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.5 },
      skin: null,
    },
  },
  {
    key: "movie:639",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "When Harry Met Sally...: the autumn walk in Central Park, the two small under orange trees on a path of leaves. Maple orange accent, bark secondary; a handful of leaves come down beside the title, turning, drifting left.",
    images: {
      backdrop: { tmdbPath: "/vokTgBgS215r2cUv2JWEq3Pls9E.jpg", focal: { x: 0.7, y: 0.55 } },
      logo: { tmdbPath: "/jikEcwi9YKLxMhdEdAKhTrsYyza.png" },
    },
    palette: {
      accent: { l: 0.78, c: 0.15, h: 55 },
      secondary: { l: 0.7, c: 0.04, h: 70 },
      base: { l: 0.15, c: 0.03, h: 50 },
    },
    layers: {
      // Render Dec 9: at 0.4 / scale 1 three tiny specks; 0.7 / scale 1.4 gives three or four plain
      // leaves (orange, yellow, a red maple) beside the title, none by the buttons.
      air: [{ kind: "leaves", zone: "stage", intensity: 1.2, density: 0.7, speed: 0.6, scale: 1.4, wind: 160, color: "warm", band: { from: 0, to: 0.75 }, seed: 639 }],
      light: null,
      film: { kind: "grain", intensity: 0.6 },
      skin: null,
    },
  },
  {
    key: "movie:11216",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Cinema Paradiso: Toto holding a strip of film up to the light. Projector-lamp gold accent, velvet red secondary; dust hangs in the lamp's beam beside him and the projector flickers, the film being about the booth.",
    images: {
      backdrop: { tmdbPath: "/yBIUodXIoLiH0QANDmTccDpM3fM.jpg", focal: { x: 0.72, y: 0.4 } },
      logo: { tmdbPath: "/ai7T0EYyCL2guG3o62jwuECvEjK.png" },
    },
    palette: {
      accent: { l: 0.86, c: 0.11, h: 88 },
      secondary: { l: 0.56, c: 0.16, h: 25 },
      base: { l: 0.12, c: 0.02, h: 75 },
    },
    layers: {
      // Render Dec 9: warm motes hang in the beam beside the boy's light at first try. The projector
      // flicker moves the picture ~6 of 77 luma levels and the Watch row under 1: kept.
      air: [{ kind: "dust", zone: "stage", intensity: 1.2, density: 1.3, scale: 1.2, speed: 0.5, color: "warm", band: { from: 0.1, to: 0.7 }, seed: 11216 }],
      light: { kind: "projector", intensity: 0.35 },
      film: { kind: "grain", intensity: 0.9 },
      skin: null,
    },
  },
  {
    key: "movie:49047",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Gravity: two astronauts adrift, the low sun and the thin blue edge of the Earth. The still's Earth goes on to the left and turns into night with its city lights, title and texts stand on it; the letters and a few pieces of wreckage float before it and turn slowly when pushed. The edge is a circle fitted to this still (weightless/orbit.ts): change the still only with a new fit.",
    images: {
      backdrop: { tmdbPath: "/bPEmabzC7hRJl0VUpksgJPR7coV.jpg", focal: { x: 0.42, y: 0.42 } },
      logo: { tmdbPath: "/xUJEJHI8kJsYfFVAEzxxfCzRuC2.png", scale: 1.25 },
    },
    palette: {
      accent: { l: 0.88, c: 0.05, h: 230 },
      secondary: { l: 0.78, c: 0.14, h: 60 },
      base: { l: 0.1, c: 0.01, h: 250 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "weightless", slot: "overlay" },
    },
  },
  {
    key: "movie:857",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Saving Private Ryan: a long white marble stone stands in the wet grass of the still's own ridge, the title cut into it like a name; rain, beads and runs of water, one autumn leaf. The hand wipes the stone dry. No crosses, no flags. Where the title stands on the soldier (upright tablet) there is no stone, the letters themselves are of marble.",
    images: {
      backdrop: { tmdbPath: "/9oguZXYDMH6X4LOOLiXFf1EtQzP.jpg", focal: { x: 0.5, y: 0.8 } },
      logo: { tmdbPath: "/jv2zZcZKcaCF1WgLWNqV5tIZhjv.png", scale: 1.1 },
    },
    palette: {
      accent: { l: 0.84, c: 0.05, h: 90 },
      secondary: { l: 0.74, c: 0.1, h: 60 },
      base: { l: 0.1, c: 0.01, h: 70 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "rain-marble", slot: "overlay" },
    },
  },
  {
    key: "movie:38757",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Tangled: Rapunzel at her tower window, the kingdom's lanterns across the water. Lantern gold accent, Rapunzel violet secondary. No layer: our lanterns either did not show or came out bigger than the painted ones, on the logo.",
    images: {
      backdrop: { tmdbPath: "/uzj6k9jcjCRWSZy5IPIunZ0rs47.jpg", focal: { x: 0.84, y: 0.5 } },
      logo: { tmdbPath: "/cvfhdrzcieECmif1byJ26b6cF2s.png" },
    },
    palette: {
      accent: { l: 0.86, c: 0.13, h: 80 },
      secondary: { l: 0.66, c: 0.14, h: 305 },
      base: { l: 0.14, c: 0.05, h: 280 },
    },
    layers: {
      // Lanterns tried and removed (render Dec 9): 1.0 / 0.6 showed one lantern behind the meta row; 1.2 /
      // 1.2 with a band 0-0.6 reads as paper lanterns, but the nearest is ~45px on the logo's T, far
      // bigger than the still's nearest (~20px). The still's own sky of lanterns carries it.
      air: [],
      light: null,
      film: null,
      skin: null,
    },
  },
  {
    key: "movie:12477",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Grave of the Fireflies: Seita carrying Setsuko through the night grass, fireflies round them. Firefly yellow-green accent, umbrella red secondary; a few fireflies drift, glow and fade beside the title, slow.",
    images: {
      backdrop: { tmdbPath: "/aHaqZpOL7UyVu0nKqp3SMz0o2E1.jpg", focal: { x: 0.58, y: 0.45 } },
      logo: { tmdbPath: "/f28Zh33GdTHEeMGQXXX77am2Su7.png" },
    },
    palette: {
      accent: { l: 0.88, c: 0.14, h: 105 },
      secondary: { l: 0.6, c: 0.17, h: 30 },
      base: { l: 0.1, c: 0.02, h: 80 },
    },
    layers: {
      // Render Dec 9: a few soft yellow-green glows beside the title, pulsing on and off (frames 2 s
      // apart differ), under a dozen, quiet. Kept at first try.
      air: [{ kind: "fireflies", zone: "stage", intensity: 1, density: 0.5, speed: 0.5, color: "warm", seed: 12477 }],
      light: null,
      film: null,
      skin: null,
    },
  },
];
