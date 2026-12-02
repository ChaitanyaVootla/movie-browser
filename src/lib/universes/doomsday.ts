import type { PrepUniverse } from "./types";

export const DOOMSDAY: PrepUniverse = {
  template: "prep",
  slug: "avengers-doomsday",
  name: "Avengers: Doomsday",
  wordmark: "Doomsday",
  headline: "Catch up, one hero at a time",
  description:
    "Who is in Avengers: Doomsday, who else has played each character, and every film and series that leads to it. Pick the heroes you care about and get a catch-up list with the total runtime.",
  intro:
    "Doomsday brings together the Avengers, the Fantastic Four, the Thunderbolts and the original X-Men. Some of these characters have been played by more than one actor, and some of these actors have played more than one of them. Pick the characters you care about and watch only what brought them here.",
  target: { tmdbId: 1003596, date: "2026-12-18", label: "Avengers: Doomsday" },
  catalogue: {
    // 180547 = "marvel cinematic universe (mcu)"
    keywordIds: [180547],
    // X-Men, Deadpool and Wolverine film series: where the returning X-Men cast comes from
    collectionIds: [748, 448150, 453993],
  },
  // Claim order matters: a title belongs to the first continuity that lists it, so
  // a Deadpool film tagged with the Marvel Studios keyword counts as Marvel Studios.
  continuities: [
    {
      key: "mcu",
      label: "Marvel Studios continuity",
      short: "Marvel Studios",
      // 180547 = "marvel cinematic universe (mcu)"
      keywordIds: [180547],
    },
    {
      key: "fox-x-men",
      label: "Fox X-Men films and series",
      short: "Fox X-Men",
      // 748 X-Men, 448150 Deadpool, 453993 The Wolverine
      collectionIds: [748, 448150, 453993],
      // 340102 The New Mutants (2020): the last Fox X-Men film, in no collection
      movieIds: [340102],
      // 67195 Legion, 69629 The Gifted: the two Fox X-Men series
      showIds: [67195, 69629],
    },
    {
      key: "ff-2005",
      label: "Fantastic Four, 2005 to 2007",
      short: "Fantastic Four 2005",
      // 9744 = Fantastic Four (2005) and Rise of the Silver Surfer (2007)
      collectionIds: [9744],
    },
    {
      key: "ff-2015",
      label: "Fantastic Four, 2015",
      short: "Fantastic Four 2015",
      // 166424 = Fantastic Four (2015)
      movieIds: [166424],
    },
  ],
  castDepth: 32,
  entries: [],
};
