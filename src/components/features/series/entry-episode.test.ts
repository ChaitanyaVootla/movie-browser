import { describe, expect, it } from "vitest";
import type { Episode } from "@/types";
import { NEW_EPISODE_DAYS, pickEntryEpisode } from "./entry-episode";

const ep = (air_date: string, episode_number = 1) =>
  ({ air_date, episode_number, season_number: 1, name: `E${episode_number}` }) as Episode;

const TODAY = "2026-12-03";

describe("pickEntryEpisode", () => {
  it("names the next episode while it is still to come, and on its air day", () => {
    const next = ep("2026-12-10", 5);
    expect(pickEntryEpisode(next, ep("2026-12-01", 4), TODAY)).toBe(next);
    const today = ep(TODAY, 5);
    expect(pickEntryEpisode(today, ep("2026-11-26", 4), TODAY)).toBe(today);
  });

  it("names a just-aired last episode, then nothing once it is old news", () => {
    const fresh = ep("2026-11-25", 4);
    expect(pickEntryEpisode(null, fresh, TODAY)).toBe(fresh);
    const old = ep("2019-05-19", 6); // Game of Thrones: the season row already shows it
    expect(pickEntryEpisode(null, old, TODAY)).toBeNull();
    expect(NEW_EPISODE_DAYS).toBe(14);
  });

  it("shows nothing before the day is known or without dates", () => {
    expect(pickEntryEpisode(ep("2026-12-10"), null, null)).toBeNull();
    expect(pickEntryEpisode(ep(""), ep(""), TODAY)).toBeNull();
  });
});
