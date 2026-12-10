// Batch 12: the atmosphere base (Dec 9 2026). Titles whose right answer is the
// still plus a tuned atmosphere (or nothing), chosen to teach the recipe
// (.superpowers/sdd/2026-12-07-title-looks/recipe.md, direction-atmosphere.md).
import type { TitleLook } from "../types";

export const BATCH_12: TitleLook[] = [
  {
    key: "movie:281957",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Revenant: Glass's frozen face in the cold teal light, frost in his beard. Ice-blue accent, firelight secondary; fine wind-driven snow crosses the whole frame, smaller and faster than a fairy-tale fall.",
    images: {
      // Glass's face on the right, the dark hill and trees on the left. Runner-up /tg2munh9vzWB0LpdNrhbZ2XYFc8.jpg.
      backdrop: { tmdbPath: "/jklhsnAJLbA7XGesIphSL1lf3Nv.jpg", focal: { x: 0.72, y: 0.3 } },
      logo: { tmdbPath: "/8VOJ1K9GYrcPXGUaBUHN8jZUOvp.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.06, h: 225 },
      secondary: { l: 0.76, c: 0.14, h: 55 },
      base: { l: 0.13, c: 0.025, h: 235 },
    },
    layers: {
      // Render Dec 9: at density 0.45 only a scatter of flakes on the left; 0.8 / 1.0 reads as
      // falling snow across the frame and into the picture. The snow kind's few near-field
      // bokeh discs stay at any scale (fixed share of the flakes); faint, accepted.
      // Presets (Dec 10): expands to exactly the raw layers it had (snow full, scale 0.75, cool,
      // seed = id; grain 0.6; no light, no skin). Pinned in presets.test.ts.
      presets: [
        { id: "snow", intensity: 1, density: 0.8, speed: 0.7, wind: 30 },
        { id: "film-grain", amount: 0.6 },
      ],
    },
  },
  {
    key: "movie:78",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Blade Runner: the city at night, the spinner, the towers, the face on the billboard. Neon red-orange accent, sodium teal secondary; thin near-vertical rain between the camera and the city.",
    images: {
      // The city, spinner and billboard face; dark towers on the left. Runner-up /caeMVEJFGqMp98L4TTGuTdDCwg8.jpg.
      backdrop: { tmdbPath: "/eIi3klFf7mp3oL5EEF4mLIDs26r.jpg", focal: { x: 0.6, y: 0.35 } },
      logo: { tmdbPath: "/7QJZOLvyImCRw9k66321wS84BUJ.png" },
    },
    palette: {
      accent: { l: 0.68, c: 0.2, h: 30 },
      secondary: { l: 0.78, c: 0.08, h: 200 },
      base: { l: 0.11, c: 0.02, h: 240 },
    },
    layers: {
      // Render Dec 9: at 0.8 / 0.5 the streaks barely showed on desktop; 1.15 / 0.9 reads as fine
      // blue-white rain over the black. Band keeps the splashes off the Watch row (phone).
      air: [{ kind: "rain", zone: "full", intensity: 1.15, density: 0.9, speed: 1.2, wind: 8, color: "cool", mist: false, band: { from: 0, to: 0.8 }, seed: 78 }],
      light: null,
      film: { kind: "grain", intensity: 0.8 },
      skin: null,
    },
  },
  {
    key: "movie:807",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Se7en: Mills and Somerset in hard amber light on black. Sodium amber accent, sick green secondary; it rains in every scene but the last, so grey city rain falls in the black beside the title (the constant-weather case), never on the faces.",
    images: {
      // Mills and Somerset right of centre, the whole left black. Runner-up /noxYRqcrkymLxAGf3kgjaUueMoW.jpg.
      backdrop: { tmdbPath: "/ofuRAvunP8yDynf1D2bQGBaRZF5.jpg", focal: { x: 0.66, y: 0.35 } },
      logo: { tmdbPath: "/gGAh3tGqCKFCwxOUClyDvszJxL3.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.13, h: 70 },
      secondary: { l: 0.72, c: 0.08, h: 150 },
      base: { l: 0.1, c: 0.01, h: 60 },
    },
    layers: {
      // Colour unset on purpose: grey city rain. Render Dec 9: read at once; the band (added)
      // keeps its splashes from lining up beside the Watch row.
      air: [{ kind: "rain", zone: "stage", intensity: 1.2, density: 1.1, speed: 1.1, wind: 10, mist: false, band: { from: 0, to: 0.8 }, seed: 807 }],
      light: null,
      film: { kind: "grain", intensity: 0.9 },
      skin: null,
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
    key: "movie:12",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Finding Nemo: Marlin and Dory in open teal water over the reef. Clownfish orange accent, Dory blue secondary, deep-water base so the bright still fades into sea. No layer: bubbles and caustics were tried and neither read.",
    images: {
      backdrop: { tmdbPath: "/jpnwNUmph2nFzLYXhD91Xe8DYhd.jpg", focal: { x: 0.72, y: 0.45 } },
      logo: { tmdbPath: "/aTQuG0z538uhIfkqZp2cyBnvSdD.png" },
    },
    palette: {
      accent: { l: 0.76, c: 0.18, h: 50 },
      secondary: { l: 0.7, c: 0.15, h: 255 },
      base: { l: 0.17, c: 0.05, h: 215 },
    },
    layers: {
      // Tried and removed (render Dec 9): bubbles (0.9 / 0.5, then 1.3 / 0.8 at scale 1.3) stayed a
      // few faint rings beside the logo; caustics at 0.4 did not show on the still at all.
      air: [],
      light: null,
      film: null,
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
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Gravity: an astronaut adrift beside the lit edge of the Earth, black space on the left. Earth-light accent, sunlit orange secondary. No layer: the emptiness is the film; stars were tried and read as greeting-card sparkles.",
    images: {
      backdrop: { tmdbPath: "/NPQyzyVb0ezZJlrp5sN4YKkOvq.jpg", focal: { x: 0.66, y: 0.45 } },
      logo: { tmdbPath: "/xUJEJHI8kJsYfFVAEzxxfCzRuC2.png" },
    },
    palette: {
      accent: { l: 0.88, c: 0.05, h: 230 },
      secondary: { l: 0.78, c: 0.14, h: 60 },
      base: { l: 0.1, c: 0.01, h: 250 },
    },
    layers: {
      // Stars tried (render Dec 9: stage, 1.0 / 0.9, cool, band 0-0.8): four-point twinkles, one by
      // the logo, the generic space page. Removed.
      air: [],
      light: null,
      film: null,
      skin: null,
    },
  },
  {
    key: "movie:857",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Saving Private Ryan: one soldier on the ridge against a wall of backlit smoke. Bleached khaki accent, smoke-lit amber secondary. The still's own smoke is enough: our smoke above the ridge did not read. The film's coarse bleached grain only.",
    images: {
      backdrop: { tmdbPath: "/9oguZXYDMH6X4LOOLiXFf1EtQzP.jpg", focal: { x: 0.5, y: 0.55 } },
      logo: { tmdbPath: "/jv2zZcZKcaCF1WgLWNqV5tIZhjv.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.05, h: 90 },
      secondary: { l: 0.74, c: 0.1, h: 60 },
      base: { l: 0.1, c: 0.01, h: 70 },
    },
    layers: {
      // Smoke tried and removed (render Dec 9): 0.85 / 1.0, then 0.9 / 1.3, band 0.05-0.55: only faint
      // cold wisps over the black above the logo, a different grey from the still's warm bank.
      air: [],
      light: null,
      film: { kind: "grain", intensity: 1 },
      skin: null,
    },
  },
  {
    key: "movie:238",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Godfather: Vito in the dark office, lit from above, the blinds behind. Old gold accent, the rose's red secondary. No layer: a still room and a still man; dust in the blinds would be the period-piece default. Gordon Willis's dark grain only.",
    images: {
      backdrop: { tmdbPath: "/rSPw7tgCH9c6NqICZef4kZjFOQ5.jpg", focal: { x: 0.74, y: 0.35 } },
      logo: { tmdbPath: "/qM3ijO4nlgATOPtXci6hkKRccI7.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.1, h: 80 },
      secondary: { l: 0.56, c: 0.18, h: 25 },
      base: { l: 0.1, c: 0.01, h: 60 },
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.9 },
      skin: null,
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
