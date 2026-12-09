import { describe, expect, it } from "vitest";
import { CONTROL_SET, CONTROL_SET_EXTRAS } from "@/lib/title-looks/control-set";
import { COST, COST_CAP } from "@/lib/title-looks/cost";
import { getTitleLook } from "@/lib/title-looks/registry";
import type { FxCombo } from "./catalog";
import { CURATED, CURATED_ONLY, PROJECTOR_MAX_YEAR, pickCombo, type PickInput } from "./pick";

/** An id no CURATED entry uses, so the rules run. */
const base: PickInput = { mediaType: "movie", id: -1, genres: [], words: [], year: 2015 };
const pick = (p: Partial<PickInput>) => pickCombo({ ...base, ...p });
const kinds = (c: FxCombo) => [c.atmosphere, c.atmosphere2, c.light, c.texture].filter(Boolean) as string[];
const curatedOnly: ReadonlySet<string> = new Set(CURATED_ONLY);

/** Real AI vibes/themes/hooks that used to pick out-of-context effects. */
const MISFIRES: { name: string; input: Partial<PickInput> }[] = [
  {
    name: "The Avengers (cosmic, disaster)",
    input: {
      genres: ["Adventure", "Action", "Science Fiction"],
      words: ["teamwork chaos", "explosive banter", "cosmic ego clash", "Six egos, one alien army", "threatens global safety. disaster"],
    },
  },
  {
    name: "Avengers: Endgame (grief, heist, ruins, war, superhero)",
    input: {
      genres: ["Adventure", "Action", "Science Fiction"],
      words: ["grief", "emotional", "epic", "a time heist through the ruins", "war", "superhero comic"],
    },
  },
  {
    name: "Guardians of the Galaxy (loss, coping, cosmic)",
    input: { genres: ["Adventure", "Action", "Science Fiction"], words: ["coping with loss", "cosmic mixtape"] },
  },
  {
    name: "Inside Out (heist, grief, emotions)",
    input: { genres: ["Animation", "Family"], words: ["emotional heist", "grief", "emotions", "childhood"] },
  },
  {
    name: "The Godfather (dream, campaign, trip)",
    input: { genres: ["Drama", "Crime"], words: ["the american dream", "a campaign of violence", "a trip to sicily"] },
  },
  {
    name: "The Truman Show (staged, tv, seaside, dread)",
    input: { genres: ["Comedy", "Drama"], words: ["a staged life", "tv show", "seaside town", "dread"] },
  },
  {
    name: "Monsters, Inc. (monsters)",
    input: { genres: ["Animation", "Comedy", "Family"], words: ["monsters scare children"] },
  },
  {
    name: "Shawshank (prison, warden, rebellion)",
    input: { genres: ["Drama", "Crime"], words: ["prison", "the warden", "quiet rebellion"] },
  },
  {
    name: "A cop thriller",
    input: { genres: ["Action", "Thriller", "Crime"], words: ["a detective chases a killer", "police", "neo-noir city at night", "storm"] },
  },
  {
    name: "A musical drama",
    input: { genres: ["Drama", "Music", "Romance"], words: ["a singer on stage", "broadway", "musical", "party", "celebration"] },
  },
  {
    name: "A hacker thriller",
    input: { genres: ["Thriller"], words: ["a hacker", "virtual reality", "simulation", "artificial intelligence", "video game", "television"] },
  },
  {
    name: "A melancholy romance",
    input: { genres: ["Romance", "Drama"], words: ["heartbreak", "longing", "loneliness", "waiting", "melancholy"] },
  },
  {
    name: "A fantasy adventure",
    input: { genres: ["Fantasy", "Adventure"], words: ["magic", "wonder", "a fairy tale", "the far north", "storybook", "literary"] },
  },
  {
    name: "A psychedelic trip",
    input: { genres: ["Drama"], words: ["drugs", "hallucinations", "surreal", "psychedelic", "dream"] },
  },
];

describe("pickCombo rules are conservative", () => {
  it.each(MISFIRES)("$name gets no curated-only kind", ({ input }) => {
    for (const k of kinds(pick(input))) expect(curatedOnly.has(k)).toBe(false);
  });

  it("a generic action film never gets rain-glass or aurora, and no light at all", () => {
    for (const m of MISFIRES.slice(0, 3)) {
      const c = pick(m.input);
      expect(c.atmosphere).not.toBe("rain-glass");
      expect(c.light).toBeNull();
    }
  });

  it("the Avengers' words alone (no CURATED) fall back to grain only", () => {
    expect(pick(MISFIRES[0].input)).toEqual({ atmosphere: null, light: null, texture: "grain" });
  });

  it("mood and abstract words never pick an effect", () => {
    const c = pick({
      genres: ["Drama"],
      mood: { pacing: "slow", intensity: "high", tone: "dark", emotional: "heavy" },
      words: ["grief", "loss", "memory", "wonder", "epic", "battle", "war", "revolution", "romance", "summer", "forest"],
    });
    expect(c).toEqual({ atmosphere: null, light: null, texture: "grain" });
  });

  it("a genre alone picks nothing (except Western)", () => {
    for (const g of ["Horror", "Crime", "Fantasy", "Romance", "Music", "Animation", "Family", "Thriller", "War", "History"]) {
      expect(pick({ genres: [g] }).atmosphere).toBeNull();
    }
    expect(pick({ genres: ["Western"] }).atmosphere).toBe("dust");
  });

  it("never picks a second air layer", () => {
    const c = pick({ genres: ["Horror"], words: ["a haunted house at christmas, under the sea, in a blizzard"] });
    expect(c.atmosphere2 ?? null).toBeNull();
  });

  it("matches whole words only", () => {
    expect(pick({ words: ["a desserted seaside search", "a decadent snowflake", "the astronautical society"] }).atmosphere).toBeNull();
  });

  it("the only automatic light is the projector, for films up to 1950", () => {
    expect(pick({ year: PROJECTOR_MAX_YEAR }).light).toBe("projector");
    expect(pick({ year: PROJECTOR_MAX_YEAR + 1 }).light).toBeNull();
    expect(pick({ year: null }).light).toBeNull();
  });

  it("animation gets no film grain", () => {
    expect(pick({ genres: ["Animation"] }).texture).toBeNull();
    expect(pick({ genres: ["Drama"] }).texture).toBe("grain");
  });
});

describe("pickCombo rules on a strong setting", () => {
  it.each<[string, Partial<PickInput>]>([
    ["bubbles", { words: ["a clownfish lost on the coral reef, under the sea"] }],
    ["stars", { words: ["an astronaut stranded on a space station"] }],
    ["snow", { words: ["a family christmas goes wrong"] }],
    ["snow", { words: ["to end the eternal winter"] }],
    ["sand", { words: ["lost in the sahara"] }],
    ["spores", { words: ["a fungal infection turns people into monsters"] }],
    ["ash", { words: ["survivors of a post-apocalyptic world"] }],
    ["fog", { genres: ["Horror"], words: ["a family moves into a haunted house"] }],
    ["smoke", { genres: ["Crime"], words: ["the rise of a mafia family"] }],
    ["embers", { genres: ["Fantasy"], words: ["a boy befriends a dragon"] }],
    ["lanterns", { words: ["a boy visits the land of the dead on Día de Muertos"] }],
    ["dust", { genres: ["Western"] }],
  ])("%s", (want, input) => {
    expect(pick(input).atmosphere).toBe(want);
  });

  it("a ghost in a comedy is not horror fog", () => {
    expect(pick({ genres: ["Comedy"], words: ["a friendly ghost"] }).atmosphere).toBeNull();
  });

  it("the Winter Soldier is not winter", () => {
    expect(pick({ words: ["Captain America faces the Winter Soldier"] }).atmosphere).toBeNull();
  });

  it("one mention of a desert is not enough", () => {
    expect(pick({ words: ["they cross the desert to the city"] }).atmosphere).toBeNull();
    expect(pick({ words: ["the desert. the desert again"] }).atmosphere).toBe("sand");
  });

  it("keeps colored particles off black-and-white art", () => {
    expect(pick({ mono: true, genres: ["Fantasy"], words: ["a dragon"] }).atmosphere).toBeNull();
  });
});

describe("CURATED", () => {
  const keys = [...CONTROL_SET, ...CONTROL_SET_EXTRAS].map((e) => e.key);

  it("covers every control-set title, or it has an authored look", () => {
    for (const key of keys) {
      const [type, id] = key.split(":");
      const authored = getTitleLook(type as "movie" | "series", Number(id));
      expect(Boolean(CURATED[key] || authored), key).toBe(true);
    }
  });

  it("uses the curated combo before the rules", () => {
    expect(pickCombo({ ...base, id: 157336 })).toEqual({ atmosphere: "dust", light: "god-rays", texture: "grain" });
  });

  it("gives The Avengers no rain, rain on glass or aurora", () => {
    const c = pickCombo({ ...base, id: 24428 });
    expect(kinds(c)).not.toContain("rain");
    expect(kinds(c)).not.toContain("rain-glass");
    expect(kinds(c)).not.toContain("aurora");
  });

  it("every entry stays well under the cost cap", () => {
    for (const [key, c] of Object.entries(CURATED)) {
      const cost = kinds(c).reduce((s, k) => s + COST[k as keyof typeof COST], 0);
      expect(cost, key).toBeLessThanOrEqual(COST_CAP);
    }
  });

  it("police only on plain cop stories", () => {
    const police = Object.entries(CURATED).filter(([, c]) => c.light === "police").map(([k]) => k);
    expect(police).toEqual(["movie:414906"]); // The Batman: a detective story
  });
});
