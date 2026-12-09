import type { ScienceUniverse } from "./types";

/**
 * Interstellar (2014): the film's black hole, explained with the live model
 * that is also the hero of its title page.
 *
 * Every fact here is checked against the sources listed at the bottom (the
 * 2015 Classical and Quantum Gravity paper by James, von Tunzelmann, Franklin
 * and Thorne, and Thorne's book). Nothing is quoted: the copy paraphrases. The
 * numbers the page computes (the 61,362x ratio, the 1.41x limit of a
 * non-spinning hole) come from `src/lib/interstellar/time-dilation.ts`.
 *
 * The model is a NON-spinning (Schwarzschild) hole. Gargantua spins. The copy
 * says so where it matters, and never presents the model as the film's render.
 */
export const INTERSTELLAR: ScienceUniverse = {
  template: "science",
  slug: "interstellar",
  name: "Interstellar",
  wordmark: "INTERSTELLAR",
  subject: "the black hole",
  headline: "The black hole, explained with a live model",
  description:
    "Gargantua, the black hole in Christopher Nolan's Interstellar, explained with a live ray-traced model you can turn and fall into: lensing, the photon ring, Doppler beaming, and why one hour on Miller's planet is seven years on Earth.",
  film: { tmdbId: 157336 },
  entries: [
    {
      key: "interstellar",
      mediaType: "movie",
      tmdbId: 157336,
      title: "Interstellar",
      releaseYear: 2014,
      storyDate: "",
      storyOrder: 1,
      essential: true,
      continuity: "interstellar",
      note: "A crew leaves a dying Earth through a wormhole to look for a new home.",
    },
  ],
  hero: {
    lead: "The black hole from Christopher Nolan's 2014 film, rebuilt as a live model. Every pixel is a ray of light traced past the hole in your browser.",
  },
  steps: [
    {
      id: "shadow",
      heading: "The black disc is a shadow, not the hole",
      body: [
        "Nothing you see is the event horizon itself. Light that passes the hole closer than a critical distance falls in, so a patch of sky about 2.6 times the horizon's radius is simply missing. That missing patch is the shadow.",
        "The model on this page is a black hole that does not spin. Gargantua in the film spins very fast, which flattens one side of its shadow. Everything else on this page works the same way for both.",
        "Hide the disk to see the shadow against the stars alone. They are bent too: a star near the edge shows up twice, once on each side.",
      ],
      pose: { elevationDeg: 3, azimuthDeg: 0, rollDeg: -2, zoom: 1.7 },
      control: "hide-disk",
      equation: {
        text: "b_c = (3√3 / 2) r_s ≈ 2.6 r_s",
        caption:
          "The critical impact parameter: a ray aimed closer than this to the hole is captured. r_s is the horizon's radius.",
      },
    },
    {
      id: "lensing",
      heading: "You can see the far side of the disk",
      body: [
        "The disk of hot gas is flat, like a ring around a planet. Light leaving its far side, behind the hole, is bent over the top and under the bottom on its way to you. That is the arch over the shadow, and the thinner one under it.",
        "Change your height above the disk. Seen exactly edge-on, the disk itself is a thin line, but both arches are still there. Go below the disk and you see its underside instead.",
      ],
      pose: { elevationDeg: 8, azimuthDeg: -6, rollDeg: -3, zoom: 1.15 },
      control: "height",
    },
    {
      id: "photon-ring",
      heading: "The thin ring is light that went round",
      body: [
        "Some rays loop round the hole once, or several times, before they escape. Each loop makes another, thinner copy of the disk, and the copies pile up right at the edge of the shadow as one bright, thin ring.",
        "Switch to the light that went round, and only those copies stay: the thin ring, and the faint images of the stars behind the hole. The Event Horizon Telescope's 2019 image of the black hole in the galaxy M87 shows a bright ring around a dark centre for the same reason: light bent round the hole.",
      ],
      pose: { elevationDeg: 13, azimuthDeg: 10, rollDeg: -4, zoom: 1.9 },
      control: "looped",
    },
    {
      id: "beaming",
      heading: "One side is brighter",
      body: [
        "The gas orbits fast: near the inner edge of a disk around a non-spinning hole it moves at about half the speed of light. The side coming towards you is beamed brighter and shifted bluer, the side moving away is dimmer and redder.",
        "Brightness goes with the frequency shift g raised to a power: about the fourth power for real light. This page softens it so both sides stay visible. Try it off, and at full strength.",
      ],
      pose: { elevationDeg: 6, azimuthDeg: 0, rollDeg: -4, zoom: 1.25 },
      control: "beaming",
      equation: {
        text: "I_observed ∝ g⁴ I_emitted",
        caption:
          "g is the ratio of the frequency you receive to the frequency the gas sent. It is above 1 on the approaching side and below 1 on the receding side.",
      },
    },
    {
      id: "colour",
      heading: "Why the film's disk has one colour",
      body: [
        "A realistic disk would be lopsided: one side bright and blue-white, the other dim and red, and the whole disk shifted redder by the hole's gravity. The film's makers chose to leave these shifts out of the disk you see on screen, so it is the same colour and brightness all the way round. Their 2015 paper shows what the shifts would have done.",
        "Try it: Physical is the full colour shift; without gravity's part only the Doppler difference between the sides is left. Turn the colour shift and the beaming off for the film's version.",
      ],
      pose: { elevationDeg: 18, azimuthDeg: 24, rollDeg: -6, zoom: 1.05 },
      control: "colour",
    },
  ],
  dilation: {
    planet: "Miller's planet",
    yearsPerHour: 7,
    stillPath: "/rAiYTfKGqDCRIIqo664sY9XZIvQ.jpg",
    body: [
      "Gravity slows time: a clock deep in a gravitational well ticks slower than one far away, and a clock moving fast ticks slower again. On Miller's planet both work together, and the film puts the ratio at one hour for seven years.",
      "A non-spinning hole like the model above cannot do that. A planet on the closest stable orbit around it, three times the horizon's radius out, ages at about 71% of the rate far away: a factor of 1.41. Kip Thorne's answer in The Science of Interstellar is spin. He makes Gargantua about 100 million times the Sun's mass and spinning within about one part in a hundred trillion of the fastest a black hole can, which lets a stable orbit sit close enough to the horizon for the film's ratio.",
    ],
  },
  makers: [
    { name: "Christopher Nolan", job: "Director", role: "Directed the film and co-wrote it" },
    { name: "Kip Thorne", job: "Executive Producer", role: "Physicist, science adviser and executive producer" },
    { name: "Jonathan Nolan", job: "Writer", role: "Co-wrote the screenplay" },
    { name: "Lynda Obst", job: "Producer", role: "Producer; developed the first treatment with Thorne" },
    { name: "Emma Thomas", job: "Producer", role: "Producer" },
    { name: "Paul Franklin", job: "Visual Effects Supervisor", role: "Visual effects supervisor at Double Negative" },
    { name: "Eugénie von Tunzelmann", job: "CG Supervisor", role: "CG supervisor at Double Negative; co-author of the 2015 papers" },
    { name: "Hans Zimmer", job: "Original Music Composer", role: "Composed the score" },
    { name: "Hoyte van Hoytema", job: "Director of Photography", role: "Cinematography" },
    { name: "Lee Smith", job: "Editor", role: "Editing" },
    { name: "Nathan Crowley", job: "Production Design", role: "Production design" },
  ],
  making: [
    {
      heading: "A physicist at the start",
      body: [
        "Interstellar began as a treatment by Kip Thorne, a theoretical physicist at Caltech, and the producer Lynda Obst. Christopher Nolan directed it from a screenplay he wrote with his brother Jonathan. Thorne stayed on as executive producer and science adviser, with two ground rules: nothing in the film would break established physical law, and its wilder ideas would grow out of real science.",
      ],
    },
    {
      heading: "From equations to the image",
      body: [
        "Thorne worked out how light travels past a spinning black hole and sent the equations to the visual effects company Double Negative. There Oliver James, Eugénie von Tunzelmann and Paul Franklin built a renderer around them, DNGR (the Double Negative Gravitational Renderer). It traced bundles of light rather than single rays, so the image stayed smooth where the lensing stretches it.",
        "The four published the work in 2015, in Classical and Quantum Gravity (the black hole) and the American Journal of Physics (the wormhole). Interstellar won the Academy Award for Best Visual Effects; Thorne shared the 2017 Nobel Prize in Physics for the detection of gravitational waves by LIGO.",
      ],
    },
    {
      heading: "The score",
      body: [
        "Hans Zimmer's score is built on a pipe organ, recorded at the Temple Church in London. Before telling him what the film was about, Nolan gave Zimmer a single page about a father and his child; the piece Zimmer wrote in reply became the seed of the score, which was nominated for an Academy Award.",
      ],
    },
  ],
  stills: [
    { path: "/5C3RriLKkIAQtQMx85JLtu4rVI2.jpg", alt: "Cooper and Murph by the cornfield" },
    { path: "/pbrkL804c8yAv3zBZR4QPEafpAR.jpg", alt: "The Endurance passing Gargantua" },
    { path: "/9mmkq59uRuJWDFz9UHeX5ATNJYf.jpg", alt: "The crew crossing the ice on Mann's planet" },
  ],
  sources: [
    {
      label: "Gravitational lensing by spinning black holes in astrophysics, and in the movie Interstellar",
      detail: "O. James, E. von Tunzelmann, P. Franklin, K. S. Thorne. Classical and Quantum Gravity 32, 065001 (2015)",
    },
    {
      label: "Visualizing Interstellar's Wormhole",
      detail: "O. James, E. von Tunzelmann, P. Franklin, K. S. Thorne. American Journal of Physics 83, 486 (2015)",
    },
    {
      label: "The Science of Interstellar",
      detail: "Kip Thorne. W. W. Norton, 2014",
    },
    {
      label: "Credits, photos and the film's figures",
      detail: "The Movie Database (TMDB)",
    },
  ],
};
