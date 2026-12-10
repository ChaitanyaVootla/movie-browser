import type { HolePose, ScienceUniverse } from "./types";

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
 * `steps` are the seven MARKINGS on the model, in the order the reader steps
 * through them: `id` is the key the explorer's geometry uses
 * (`science/markings.ts`), `body[0]` the one sentence, `body[1]` the figure
 * line under it. The camera does not move between them (one pose).
 */

/** The diagram's one view: 5 degrees above the disk, level. */
const VIEW: HolePose = { elevationDeg: 5, azimuthDeg: 0, rollDeg: 0, zoom: 1 };

export const INTERSTELLAR: ScienceUniverse = {
  template: "science",
  slug: "interstellar",
  name: "The Science of Black Holes, ft. Interstellar",
  wordmark: "INTERSTELLAR",
  subject: "the black hole",
  headline: "A live black hole you can mark up, spin and orbit, then the film",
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
    lead: "Every pixel is a ray of light traced past the hole in your browser. Pick a marking to see what it is.",
  },
  steps: [
    {
      id: "shadow",
      heading: "The shadow",
      body: [
        "The black disc is not the hole. Light that passes within 2.6 horizon radii is captured, so that much sky goes dark; at 1.5 radii light can circle the hole, the photon sphere.",
        "Shadow 2.6 times the horizon. M87* and Sagittarius A* were imaged as exactly this: a dark centre in a bright ring.",
      ],
      pose: VIEW,
      equation: {
        text: "b_c = (3√3 / 2) r_s ≈ 2.6 r_s",
        caption: "The critical impact parameter: a ray aimed closer than this is captured. r_s is the horizon's radius.",
      },
    },
    {
      id: "horizon",
      heading: "The event horizon",
      body: [
        "The surface of no return: from inside it nothing gets out, not even light. You never see it directly: bent light swells it into the shadow, 2.6 times wider.",
        "Gargantua's horizon is about 150 million km in radius: Earth's distance from the Sun.",
      ],
      pose: VIEW,
    },
    {
      id: "disk",
      heading: "The disk and its inner edge",
      body: [
        "Gas circles the hole in a thin, flat disk and glows from friction. Inside the innermost stable orbit, 3 horizon radii out with no spin, nothing can circle: it falls in, which leaves the gap.",
        "The film's disk was painted by artists as gas at 4,500 K, cool enough to look at.",
      ],
      pose: VIEW,
    },
    {
      id: "arc",
      heading: "The far side, over the top",
      body: [
        "This arch is the back of the disk, the part behind the hole. Its light is bent up and over the hole on the way to you; a fainter copy comes round underneath.",
        "The disk is flat. Everything curved in this picture is bent light.",
      ],
      pose: VIEW,
    },
    {
      id: "ring",
      heading: "The Einstein ring",
      body: [
        "A star exactly behind the hole would be smeared into a ring on this circle. Stars near the circle show twice: once outside it, once squeezed against the shadow.",
        "Here the circle is about three shadow radii out. Its size depends on how far away you stand: this camera is 30 horizon radii from the hole.",
      ],
      pose: VIEW,
    },
    {
      id: "ergosphere",
      heading: "The ergosphere",
      body: [
        "Only a spinning hole has one: a zone outside the horizon where space is dragged round so fast that nothing can stay still, even at full thrust.",
        "It bulges at the equator to twice the size of a maximally spinning hole's horizon, and touches the horizon at the poles.",
      ],
      pose: VIEW,
    },
    {
      id: "miller",
      heading: "Miller's planet",
      body: [
        "The water planet rides the innermost stable orbit, and around a hole spinning as fast as Gargantua that orbit skims the horizon. One hour there is seven years on Earth.",
        "With no spin the same orbit slows a clock only 1.41 times. Use the orbit slider and the spin switch to see why.",
      ],
      pose: VIEW,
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
