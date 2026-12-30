import type { TitleLook } from "../types";

/** Dec 11 batch 13d: new custom-prop titles (owned by one Fable builder). */
export const BATCH_13D: TitleLook[] = [
  {
    key: "movie:348",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Alien: the ship's own long corridor, empty, and we stand in it with a torch. The still's pipes and ducts go on under the title as wet black metal of our own design in the same perspective, nearly invisible until the light finds them: drops, rust, frost, hanging cables, cold mist in the beam. Whatever hung at the edge of the light has just moved; there is never anything there. A valve lets off steam, one amber lamp under the ceiling fails and comes back; once everything goes out, and in the silence something breathes on the glass right in front of us. White wide-spaced title, the ceiling lamp's amber as the accent, the corridor's far cold light as secondary, blue-black ground. No creature, no egg, nothing copied from the film. No catalog air (the mist belongs to the torch).",
    images: {
      // The long corridor with nobody in it: pipes run to a cold blue far end (0.89, 0.34), yellow lamps under the ceiling.
      // dark-duct is fitted to this still's perspective (its layout.ts): another picture needs new numbers there.
      backdrop: { tmdbPath: "/zUYFrUA9s9kmE8ngDm3NsVRXtn7.jpg", focal: { x: 0.8, y: 0.4 } },
      logo: { tmdbPath: "/lTXB6JCQ0k8kBcDIwZXuR6orx1w.png" },
    },
    palette: {
      accent: { l: 0.81, c: 0.12, h: 76 },
      secondary: { l: 0.66, c: 0.06, h: 232 },
      base: { l: 0.1, c: 0.012, h: 228 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "dark-duct", slot: "behind-title" },
    },
  },
  {
    key: "movie:274",
    version: 1,
    frozenAt: "2026-12-11",
    tier: "top",
    notes:
      "The Silence of the Lambs: the masked face looks straight at us, right of centre, strapped to its board; the left is dark. The title's own dried orange as the accent, the bone of the padding as secondary, a near-black ground with a trace of olive from the mask's leather. The one living thing is a big silk moth of a species of our own: it has just come out of the rough cocoon that hangs at the end of the title, its wings fill in front of you, then it sits on the letters, breathes, walks on. A slow pointer may carry it, a quick one is shown two pale rings; a knock sends it round the title. Never on or over the face; no hawkmoth, no mark on its back, nothing else from the film. Nothing in the air but the dust of its own wings.",
    images: {
      // The masked face in full light (head and straps x 0.28-0.68, eyes at y 0.4), dark board and pale room round it.
      // The title is a little smaller, so that at 1024 it ends before his eye.
      backdrop: { tmdbPath: "/mW2hISHs00yihyYQBqahGYoCcHy.jpg", focal: { x: 0.48, y: 0.4 } },
      logo: { tmdbPath: "/6dR8wDGToUpEfPg9GVynSrOSemz.png", scale: 0.8 },
    },
    palette: {
      accent: { l: 0.67, c: 0.19, h: 40 },
      secondary: { l: 0.8, c: 0.06, h: 82 },
      base: { l: 0.11, c: 0.01, h: 95 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "silk-moth" },
    },
  },
  {
    key: "movie:321612",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Beauty and the Beast (2017): the golden ballroom, the dance in front of the bright window, candles everywhere, dark to the left. The rose is the film's own clock, so a real old garden rose of ours grows out of the dark beside the stairs and winds round the title: woody stem, thorns, leaves with dew, big dark red velvet blooms lit by that same window from the right, gold dust in the air. It passes behind and in front of the letters. By itself a bud opens and a petal sails down; the hand bends the branch and plucks petals, a click opens a bud, the next shakes petals down, the third turns the whole branch to gold and sends golden petals round the title. Window, faces and edges are measured on this still (rose-vine/layout.ts), so a new image needs new numbers.",
    images: {
      // The dance on the stairs: the Beast's face at (0.495, 0.23), Belle's at (0.545, 0.29), the window's light at (0.52, 0.25).
      // Runner-up /yx6XaA6YIDC2sOUcIB4GDxobSVf.jpg (the two of them close, blue and dim, snow in the air).
      backdrop: { tmdbPath: "/qM5BnuNyyR7PqE5DKoGLD7zUmTW.jpg", focal: { x: 0.52, y: 0.3 } },
      logo: { tmdbPath: "/6vXzw5USU3723C0NGlpm8GxOe3x.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.125, h: 80 },
      secondary: { l: 0.5, c: 0.19, h: 22 },
      base: { l: 0.105, c: 0.018, h: 50 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "rose-vine" },
    },
  },
  {
    key: "movie:272",
    version: 1,
    frozenAt: "2026-12-11",
    tier: "top",
    notes:
      "Batman Begins: Batman against the burning sky on the right, his cape breaking up into bats; the left half is black. Fire-orange accent, ember-brown secondary, warm black ground. The still's own swarm is alive: bats peel off the cape, cross the dark and hang under the letters. They drop and follow the hand, gather round it in a ball while it is held, and burst when thrown. A click is the cave: the whole cape leaves, circles over the title against a flare of the same sky, and comes back; every second click it gathers far off behind him and comes at the lens instead, black for a blink. Nothing in the air: the still has the swarm.",
    images: {
      // Batman right of centre (cowl at 0.66, 0.2), bats streaming off him; pure black on the left for the logo and the roost.
      // The prop knows this still by heart (his outline, the cape, six painted bats: bat-swarm/picture.ts); another one needs new numbers there.
      // Runner-up /fxuGd4ADkpuAQrqdG9KmfHArhNw.jpg (on the ledge at night, no bats: lit windows under the logo).
      backdrop: { tmdbPath: "/y9AuabF1SXnn3xZ0tAJLLhv33Uj.jpg", focal: { x: 0.68, y: 0.25 } },
      // The plain wide-spaced wordmark: one line, so every letter has a clear underside to hang from.
      logo: { tmdbPath: "/g5lIFFaRA1bYU6u5QO6BbdyWkZm.png", scale: 1.2 },
    },
    palette: {
      accent: { l: 0.72, c: 0.16, h: 55 },
      secondary: { l: 0.5, c: 0.1, h: 40 },
      base: { l: 0.1, c: 0.012, h: 50 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "bat-swarm" },
    },
  },
];
