import type { JourneyDetail } from "./types";

/**
 * Per-scene extras for the Ring's journey, keyed by scene id: a hand-picked
 * TMDB still (textless backdrop), three facts, and who played the bearer.
 * Stills were chosen by eye, at full size, from each title's backdrops; the default would
 * otherwise be whatever art TMDB ranks first, which is often a promo collage.
 */
export const MIDDLE_EARTH_DETAILS: Record<string, JourneyDetail> = {
  sauron: {
    stillPath: "/i1phX1JpaqSnHBBGta6LBFYVCZq.jpg",
    facts: [
      { label: "How he got it", value: "Forged it himself" },
      { label: "How he lost it", value: "Cut from his hand in battle" },
      { label: "Where", value: "Mordor" },
    ],
    playedBy: [
      { personId: 2309879, name: "Charlie Vickers", note: "The Rings of Power" },
      { personId: 1366, name: "Sala Baker", note: "in armour, the films" },
    ],
  },
  isildur: {
    // The Ring itself. (An earlier pick here turned out to show Gollum.)
    stillPath: "/achmETPRJZc9QVXsMPgHwYEyNar.jpg",
    facts: [
      { label: "How he got it", value: "Claimed it as payment for his father and brother" },
      { label: "How he lost it", value: "It slipped off as he swam from an ambush" },
      { label: "Where", value: "Gondor, then the Gladden Fields" },
    ],
    playedBy: [
      { personId: 122441, name: "Harry Sinclair", note: "the films" },
      { personId: 16373, name: "Maxim Baldry", note: "The Rings of Power" },
    ],
  },
  "the-river": {
    stillPath: "/z51Wzj94hvAIsWfknifKTqKJRwp.jpg",
    facts: [
      { label: "Where", value: "The bed of the Anduin" },
      { label: "Meanwhile", value: "The northern kingdom of Arnor broke apart and fell" },
      { label: "Who knew", value: "Nobody. Sauron was thought destroyed" },
    ],
    playedBy: [],
  },
  gollum: {
    // Gollum on the rocks before Mount Doom.
    stillPath: "/6G73mNyooWAEQTpckPSnFxFoNmc.jpg",
    facts: [
      { label: "How he got it", value: "Murdered his cousin for it" },
      { label: "How he lost it", value: "It fell from him in a goblin tunnel" },
      { label: "Where", value: "Under the Misty Mountains" },
    ],
    playedBy: [
      { personId: 1333, name: "Andy Serkis", note: "Gollum" },
      { personId: 1383, name: "Thomas Robins", note: "Déagol" },
    ],
  },
  bilbo: {
    stillPath: "/dliT4dh9r23PGx3qMOnJXXybbN4.jpg",
    facts: [
      { label: "How he got it", value: "Found it on a tunnel floor" },
      { label: "How he lost it", value: "Left it for Frodo, at Gandalf's urging" },
      { label: "Where", value: "Bag End, the Shire" },
    ],
    playedBy: [
      { personId: 7060, name: "Martin Freeman", note: "The Hobbit" },
      { personId: 65, name: "Ian Holm", note: "The Lord of the Rings" },
    ],
  },
  frodo: {
    stillPath: "/9DeGfFIqjph5CBFVQrD6wv9S7rR.jpg",
    facts: [
      { label: "How he got it", value: "Inherited it at thirty-three" },
      { label: "How he lost it", value: "Bitten from his hand" },
      { label: "Where", value: "The Shire to Mount Doom" },
    ],
    playedBy: [{ personId: 109, name: "Elijah Wood", note: "Frodo" }],
  },
  sam: {
    stillPath: "/ssKTgmA1S7GLiPe83tVoitk7Nqd.jpg",
    facts: [
      { label: "How he got it", value: "Took it to keep it from the orcs" },
      { label: "How he lost it", value: "Gave it back" },
      { label: "Where", value: "The pass of Cirith Ungol" },
    ],
    playedBy: [{ personId: 1328, name: "Sean Astin", note: "Sam" }],
  },
  "the-fire": {
    stillPath: "/ctiw6FZK4N36LmkjSklWEbuvlq9.jpg",
    facts: [
      { label: "Where", value: "The Cracks of Doom" },
      { label: "How", value: "By accident, not by anyone's will" },
      { label: "After", value: "Sauron's power ended the same hour" },
    ],
    playedBy: [],
  },
};
