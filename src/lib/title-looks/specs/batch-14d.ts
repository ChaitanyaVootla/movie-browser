import type { TitleLook } from "../types";

/** Top 100, one hand-made prop each (Dec 24 2026), group D. */
export const BATCH_14D: TitleLook[] = [
  {
    key: "movie:49026",
    version: 3,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Dark Knight Rises: Batman under the hole the falling towers leave in the sky, and that hole is a bat. Until somebody lights it, it is a cold night over Gotham. A burning flare lies by the title on a line of fuel; drag it along the line, or click, and the fire runs into the picture and the bat goes up, over the city, the man and the letters. Later goes: snow through the glow, or he is gone and the whole bat burns. No weather of the shared kind: fire, embers and snow are the prop's.",
    images: {
      // 3840 wide, the film's own poster. Runner-up /y2DB71C4nyIdMrANijz8mzvQtk6.jpg (the same city, colder, no bat).
      backdrop: { tmdbPath: "/c3OHQncTAnKFhdOTX7D3LTW6son.jpg", focal: { x: 0.5, y: 0.45 } },
      logo: { tmdbPath: "/tG9khwtatR3LxibeVqj34PXLL29.png" },
    },
    palette: {
      accent: { l: 0.78, c: 0.15, h: 62 },
      secondary: { l: 0.64, c: 0.19, h: 38 },
      base: { l: 0.1, c: 0.012, h: 40 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "fire-bat" },
    },
  },
  {
    key: "movie:297761",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Suicide Squad: Harley laughing between the Joker and Deadshot on the campaign's spray-paint wall, pink, green and purple, loud on purpose. She carries the bat over her shoulder in the picture; beside the title it stands within reach, inked by hand and taped at the grip, leaning on the last letter. A click swings it into the letter and the paint flies. The wall's pink and green lie low round it as thin smoke. Hot pink accent, acid green secondary, purple ground.",
    images: {
      // Joker (0.28, 0.27), Harley (0.47, 0.3), Deadshot (0.69, 0.17); her bat runs from (0.17, 0.62) to (0.77, 0.41). Runner-up /8XyX5Us7uzwQdXtAdnhCB9Gquek.jpg.
      backdrop: { tmdbPath: "/zNZ9ggA4Hhf8R3bLoCQ0vHwaaHi.jpg", focal: { x: 0.5, y: 0.3 } },
      logo: { tmdbPath: "/izUSyr4zGmJu9evZrytAsXf8Fg0.png", scale: 1.2 },
    },
    palette: {
      accent: { l: 0.7, c: 0.23, h: 352 },
      secondary: { l: 0.77, c: 0.18, h: 150 },
      base: { l: 0.16, c: 0.07, h: 322 },
    },
    layers: {
      // The smoke is the prop's own: the shared smoke stays grey whatever tint it is given.
      air: [],
      light: null,
      film: null,
      skin: { id: "harley-bat" },
    },
  },
  {
    key: "movie:475557",
    version: 2,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Joker: the stairs dance, the most remembered frame of the film. The closing-down sign he twirled leans on the last letter; a click twirls it, and now and then it slips. Thin sodium-yellow drizzle, and old newspaper blowing along the stairs: Gotham, 1981.",
    images: {
      // The director's fallback (render Dec 9): the first pick (Arthur on the police car in blue
      // backlit smoke, /xWUHCD67fcbEZw5yMrdOnRyd5WR.jpg) only worked with a smoke layer, and the
      // smoke rendered as grey puffs by the Watch row, not lit haze. Arthur mid-dance on the stairs.
      backdrop: { tmdbPath: "/hO7KbdvGOtDdeg0W4Y5nKEHeDDh.jpg", focal: { x: 0.45, y: 0.2 } },
      logo: { tmdbPath: "/uACD19MjHdpLBlzmFSztlwsW5Q6.png" },
    },
    palette: {
      accent: { l: 0.64, c: 0.2, h: 27 },
      secondary: { l: 0.74, c: 0.09, h: 220 },
      // The stairwell's warm dark left edge.
      base: { l: 0.14, c: 0.02, h: 60 },
    },
    layers: {
      air: [{ kind: "rain", intensity: 0.5, density: 0.35, speed: 0.8, color: "warm", wind: 9, mist: false, seed: 475557 }],
      light: null,
      film: null,
      skin: { id: "go-sign" },
    },
  },
  {
    key: "series:76479",
    version: 2,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "The Boys: Homelander standing over a burning Earth, looking down at the title. A stolen vial of Compound V glows beside the logo; a click and his heat vision rakes the ground right up to it. Supe-blood red accent, Vought navy secondary. Nothing in the air: there is none up there.",
    images: {
      // Homelander on the right edge of the Earth; dark space on the left.
      backdrop: { tmdbPath: "/bq28ajZaoMyzEIm6REelqyqtEDZ.jpg", focal: { x: 0.72, y: 0.4 } },
      logo: { tmdbPath: "/xawDgfkBQaocXR9CljBMjkYpXNK.png" },
    },
    palette: {
      accent: { l: 0.7, c: 0.2, h: 25 },
      secondary: { l: 0.72, c: 0.1, h: 255 },
      base: null,
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "compound-v" },
    },
  },
];
