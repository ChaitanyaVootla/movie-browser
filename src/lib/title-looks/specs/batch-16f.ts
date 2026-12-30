import type { TitleLook } from "../types";

/** Ranks 201 to 250, one hand-made prop each (Dec 26 2026), row F: Blade Runner, John Wick: Chapter 2, Marvel's Daredevil. */
export const BATCH_16F: TitleLook[] = [
  {
    key: "movie:78",
    version: 3,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Blade Runner: Rachael in the back light, smoke round her, the most famous frame of the film. Rust-orange accent like the logo's edge and her cigarette, cold teal secondary. The prop is ours: her room goes on to the left and somebody has let the blinds down. Real heavy old slats, dusty, a little bent, hang behind the title; a searchlight wanders past outside, its light falls between the slats as blades into the smoke and as stripes over the letters. The hand bends and pushes slats, a click lets them rattle or turns them, on the third go a huge light passes close by, all of them turn and for some seconds one sees the wet city. No weather layer: the rain is outside the window.",
    images: {
      backdrop: { tmdbPath: "/wfQTVBIQj1wJUe0jV3OZ4zOivIO.jpg", focal: { x: 0.5, y: 0.2 } },
      logo: { tmdbPath: "/12RmhwyQ6Rg0cYCUEcqhQGhu7z7.png" },
    },
    palette: {
      accent: { l: 0.68, c: 0.2, h: 38 },
      secondary: { l: 0.74, c: 0.08, h: 215 },
      base: { l: 0.11, c: 0.022, h: 225 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "blind-slats" },
    },
  },
  {
    key: "movie:324552",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "John Wick: Chapter 2: the hall of mirrors in the museum, he comes at us down the endless corridor of white neon frames. Red from the logo's 2 as accent, the still's cold teal as secondary. The prop is ours: the hall goes on to the left. Tall bevelled mirrors stand there in the dark, each with one neon line in red, blue or violet; a second mirror wall stands before them (we look through it), so title, neon and picture come back in them again and again, each time smaller and dimmer. The hand turns a mirror and all reflections run, a click cracks one in a star, on the third go all of them turn and line up: an endless corridor of titles. One pane is aimed at him (mirror-hall/hall.ts): a new still needs a new aim.",
    images: {
      // He stands at 0.42 to 0.6; the frames run towards (0.43, 0.53).
      backdrop: { tmdbPath: "/y7CjRFHTVV5bYeu7jMv36u6AiFW.jpg", focal: { x: 0.5, y: 0.3 } },
      logo: { tmdbPath: "/qY9WQZMQdpVmMzyKe94OUWPV8Qn.png" },
    },
    palette: {
      accent: { l: 0.6, c: 0.23, h: 27 },
      secondary: { l: 0.74, c: 0.1, h: 205 },
      base: { l: 0.1, c: 0.02, h: 215 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "mirror-hall" },
    },
  },
  {
    key: "series:61889",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Marvel's Daredevil: he hears the city. The still shows him from behind in blood red, listening to the left, and rings of sound go out from his head. The prop lets them run on over the dark side: it is black there, and only where a ring passes does the rain on the roofs answer and draw them in fine red-orange lines, roof edges, windows, a fire escape, a water tank, with real depth. The hand is a sound too: near it things show, a stroke or a click sends a wave of its own, the second one comes back as an echo, the third brings a downpour in which all of it stands there at once, then silence and black until he listens again. White title, always readable. The rings are measured on this still (echo-rain/city.ts): a new still needs new numbers.",
    images: {
      // The rings' middle at (0.4, 0.28); his face at 0.28 to 0.38 looks to the left.
      backdrop: { tmdbPath: "/jYU7cj7ETOV3o7Bfk6cweAAbnq1.jpg", focal: { x: 0.45, y: 0.2 } },
      logo: { tmdbPath: "/ndkEe99huqwfvq3bgynJ35OJ2ip.png" },
    },
    palette: {
      accent: { l: 0.63, c: 0.22, h: 27 },
      secondary: { l: 0.76, c: 0.12, h: 52 },
      base: { l: 0.1, c: 0.035, h: 18 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "echo-rain" },
    },
  },
];
