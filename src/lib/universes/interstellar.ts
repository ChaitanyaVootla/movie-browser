import type { ScienceUniverse } from "./types";

/**
 * The Science of Black Holes, ft. Interstellar (`/universe/interstellar`): a
 * live model of a black hole with seven markings and four controls, then the
 * film that made the picture famous.
 *
 * Every fact here is checked against the sources listed at the bottom (the
 * 2015 Classical and Quantum Gravity paper by James, von Tunzelmann, Franklin
 * and Thorne, Thorne's book, the Event Horizon Telescope papers, NASA). Nothing
 * is quoted: the copy paraphrases. The numbers the page computes (the 61,362x
 * ratio, the slowdown on any orbit, the shadow's shape, the sizes in km) come
 * from `src/lib/interstellar/` and are tested there.
 *
 * The live model is a NON-spinning (Schwarzschild) hole. Gargantua spins. The
 * copy says so where it matters, and never presents the model as the film's
 * render. A spinning hole's shadow, horizon and ergosphere are drawn as lines
 * over the model.
 *
 * `steps` are the guided tour: each one a camera angle (`pose`: height above
 * the disk and zoom) and one sentence. What a step switches on the model is in
 * `science/tour.ts`, keyed by `id`. The seven markings' cards are in
 * `science/markings.ts`.
 */

export const INTERSTELLAR: ScienceUniverse = {
  template: "science",
  slug: "interstellar",
  name: "The Science of Black Holes, ft. Interstellar",
  wordmark: "INTERSTELLAR",
  subject: "the black hole",
  headline: "A live black hole to tour, turn, spin and orbit, then the film",
  description:
    "What a black hole looks like and why, on a live ray-traced model: the event horizon, the shadow, the disk, the Einstein ring, the ergosphere and Miller's planet, where one hour is seven years. Then Christopher Nolan's Interstellar and how its black hole was made.",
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
    lead: "Every pixel is a ray of light traced past the hole in your browser. Take the tour, or drag it round yourself.",
  },
  steps: [
    {
      id: "lensing",
      heading: "Start with gravity alone",
      body: [
        "With the disk switched off, all that is left is bent starlight: a black shadow 2.6 times wider than the horizon, and the sky behind the hole wrapped round its edge.",
      ],
      pose: { elevationDeg: 4, azimuthDeg: 0, rollDeg: 0, zoom: 0.95 },
      control: "hide-disk",
    },
    {
      id: "edge-on",
      heading: "Edge-on, the disk is a line",
      body: [
        "A flat disk seen from its own plane should be one thin streak. The arch over the hole and the loop under it are the disk's far side, bent into view.",
      ],
      pose: { elevationDeg: 0.6, azimuthDeg: 0, rollDeg: 0, zoom: 1.1 },
    },
    {
      id: "above",
      heading: "From above, a ring with a gap",
      body: [
        "Climb over the disk and it opens into a ring. Nothing can orbit closer than 3 horizon radii, so the gas ends there and falls in.",
      ],
      pose: { elevationDeg: 58, azimuthDeg: 0, rollDeg: 0, zoom: 1 },
    },
    {
      id: "below",
      heading: "From below, the arch flips",
      body: [
        "Dip under the disk and the far side now loops under the hole, not over it. You are looking at the disk's underside.",
      ],
      pose: { elevationDeg: -14, azimuthDeg: 0, rollDeg: 0, zoom: 1.1 },
    },
    {
      id: "photon-ring",
      heading: "Close in: light that went round",
      body: [
        "Only light that circled the hole at least once is left: thinner and thinner copies of the whole disk, stacked at the shadow's edge.",
      ],
      pose: { elevationDeg: 12, azimuthDeg: 0, rollDeg: 0, zoom: 1.9 },
      control: "looped",
    },
    {
      id: "accurate",
      heading: "As filmed, and as it is",
      body: [
        "Gas on the left comes at you at about half the speed of light, so its real light is hotter, whiter and brighter there, redder and dimmer on the right, and gravity reddens all of it. The film left that out.",
      ],
      pose: { elevationDeg: 7, azimuthDeg: 0, rollDeg: 0, zoom: 1.15 },
      control: "beaming",
    },
    {
      id: "miller",
      heading: "Now spin it: Miller's planet",
      body: [
        "Spin the hole as fast as Gargantua and the closest stable orbit drops to the horizon, on the shadow's flat edge. One hour on that orbit is seven years on Earth.",
      ],
      pose: { elevationDeg: 5, azimuthDeg: 0, rollDeg: 0, zoom: 1.6 },
    },
  ],
  dilation: {
    planet: "Miller's planet",
    yearsPerHour: 7,
    stillPath: "/rAiYTfKGqDCRIIqo664sY9XZIvQ.jpg",
    body: [
      "Gravity slows time, and so does speed. Kip Thorne worked out that the film's ratio needs a hole of about 100 million Suns spinning within about one part in a hundred trillion of the fastest a black hole can (1.33 parts, by this page's own sum).",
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
        "Interstellar began as a treatment by the Caltech physicist Kip Thorne and the producer Lynda Obst. Thorne stayed on as executive producer with two rules: nothing breaks established physical law, and the wilder ideas grow out of real science.",
      ],
    },
    {
      heading: "From equations to the image",
      body: [
        "Thorne sent the equations for light near a spinning hole to Double Negative, where Oliver James, Eugénie von Tunzelmann and Paul Franklin built a renderer around them. It traced bundles of light rather than single rays, so IMAX frames of 23 million pixels stayed smooth. The film won the Academy Award for Best Visual Effects.",
      ],
    },
    {
      heading: "Two choices for the audience",
      body: [
        "A hole spinning as fast as the story needs has a flat-sided shadow and an off-centre disk, and real light would make one side blinding and the other nearly dark. Nolan and Franklin judged that too confusing: the film's images use a spin of 0.6 and leave the Doppler shifts out.",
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
      detail:
        "O. James, E. von Tunzelmann, P. Franklin, K. S. Thorne. Classical and Quantum Gravity 32, 065001 (2015). The film's spin of 0.6, the omitted Doppler shifts, gas at about 0.55 c, the 4,500 K disk, the D-shaped shadow, 23 million pixels a frame",
      url: "https://arxiv.org/abs/1502.03808",
    },
    {
      label: "The Science of Interstellar",
      detail:
        "Kip Thorne. W. W. Norton, 2014. Gargantua's mass of 100 million Suns, its horizon the size of Earth's orbit, the spin one part in 100 trillion below the maximum, Miller's planet on the closest orbit, tides that fall with the square of the mass",
      url: "https://www.space.com/28077-science-of-interstellar-book-excerpt.html",
    },
    {
      label: "Rotating black holes: locally nonrotating frames, energy extraction, and scalar synchrotron radiation",
      detail:
        "J. M. Bardeen, W. H. Press, S. A. Teukolsky. Astrophysical Journal 178, 347 (1972). The formulas behind the orbit slider: horizon, ergosphere, innermost stable orbit and the rate of a clock on a circular orbit",
      url: "https://ui.adsabs.harvard.edu/abs/1972ApJ...178..347B",
    },
    {
      label: "First M87 Event Horizon Telescope results. I. The shadow of the supermassive black hole",
      detail: "Event Horizon Telescope Collaboration. Astrophysical Journal Letters 875, L1 (2019). M87*: 6.5 billion Suns",
      url: "https://iopscience.iop.org/article/10.3847/2041-8213/ab0ec7",
    },
    {
      label: "First Sagittarius A* Event Horizon Telescope results. I. The shadow of the supermassive black hole in the center of the Milky Way",
      detail: "Event Horizon Telescope Collaboration. Astrophysical Journal Letters 930, L12 (2022). Sagittarius A*: about 4 million Suns",
      url: "https://iopscience.iop.org/article/10.3847/2041-8213/ac6674",
    },
    {
      label: "Black hole anatomy",
      detail: "NASA Science. The event horizon, the shadow, the photon ring, the disk and why one side looks brighter",
      url: "https://science.nasa.gov/universe/black-holes/anatomy/",
    },
    {
      label: "Visualizing Interstellar's wormhole",
      detail: "O. James, E. von Tunzelmann, P. Franklin, K. S. Thorne. American Journal of Physics 83, 486 (2015)",
      url: "https://arxiv.org/abs/1502.03809",
    },
    {
      label: "Planetary fact sheet",
      detail: "NASA Space Science Data Coordinated Archive. The planets' distances from the Sun",
      url: "https://nssdc.gsfc.nasa.gov/planetary/factsheet/",
    },
    {
      label: "Credits, photos and the film's figures",
      detail: "The Movie Database (TMDB)",
      url: "https://www.themoviedb.org/movie/157336-interstellar",
    },
  ],
};
