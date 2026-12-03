import { describe, expect, it } from "vitest";
import {
  CINEMA_LISTING_MAX_DAYS,
  IN_THEATERS_WINDOW_DAYS,
  daysSince,
  formatLongDate,
  formatMonthYear,
  formatShortDate,
  getReleaseInfo,
  isAfterToday,
  monthsBefore,
  todayString,
} from "./release-state";

const TODAY = "2026-12-03";

describe("calendar-day helpers", () => {
  it("todayString is the local calendar day, whatever the hour", () => {
    expect(todayString(new Date(2026, 11, 3, 0, 5))).toBe("2026-12-03");
    expect(todayString(new Date(2026, 11, 3, 23, 55))).toBe("2026-12-03");
    expect(todayString(new Date(2027, 0, 9, 12))).toBe("2027-01-09");
  });

  it("daysSince counts whole days: past positive, today 0, future negative", () => {
    expect(daysSince("2026-12-03", TODAY)).toBe(0);
    expect(daysSince("2026-12-02", TODAY)).toBe(1);
    expect(daysSince("2026-12-16", TODAY)).toBe(-13);
    expect(daysSince("2025-12-03", TODAY)).toBe(365);
    // A timestamp is read by its day.
    expect(daysSince("2026-12-01T00:00:00.000Z", TODAY)).toBe(2);
  });

  it("rejects what is not a real day", () => {
    expect(daysSince("", TODAY)).toBeNull();
    expect(daysSince(null, TODAY)).toBeNull();
    expect(daysSince("TBA", TODAY)).toBeNull();
    expect(daysSince("2026-02-30", TODAY)).toBeNull();
    expect(daysSince("2026-13-01", TODAY)).toBeNull();
    expect(isAfterToday("", TODAY)).toBe(false);
  });

  it("a film dated tomorrow is still to come, one dated today is out", () => {
    expect(isAfterToday("2026-12-04", TODAY)).toBe(true);
    expect(isAfterToday("2026-12-03", TODAY)).toBe(false);
  });

  it("formats without Intl, so server and browser print the same text", () => {
    expect(formatShortDate("2026-12-16", TODAY)).toBe("Dec 16");
    expect(formatShortDate("2027-01-09", TODAY)).toBe("Jan 9, 2027");
    expect(formatShortDate("2026-12-16")).toBe("Dec 16, 2026");
    expect(formatShortDate("nope", TODAY)).toBe("");
    expect(formatLongDate("2026-12-16")).toBe("December 16, 2026");
    expect(formatLongDate(undefined)).toBe("");
    // The 1st of a month must not slip into the month before (it did, west of
    // UTC, when the day was parsed as a UTC instant and printed in local time).
    expect(formatMonthYear("2027-01-01")).toBe("Jan 2027");
    expect(formatMonthYear("")).toBe("");
  });

  it("monthsBefore steps back whole months, across a year boundary", () => {
    expect(monthsBefore("2026-12-03", 6)).toBe("2026-06-03");
    expect(monthsBefore("2026-03-31", 1)).toBe("2026-02-28");
    expect(monthsBefore("2026-02-10", 6)).toBe("2025-08-10");
    expect(monthsBefore("2026-01-15", 1)).toBe("2025-12-15");
    expect(monthsBefore("garbage", 6)).toBe("");
  });
});

describe("getReleaseInfo: movies", () => {
  it("a future date is upcoming, with the date in the chip and a present-tense label", () => {
    const info = getReleaseInfo({ mediaType: "movie", date: "2026-12-16" }, TODAY);
    expect(info.phase).toBe("upcoming");
    expect(info.isUnreleased).toBe(true);
    expect(info.chip).toBe("Coming Dec 16");
    expect(info.shortChip).toBe("Dec 16");
    expect(info.dateLabel).toBe("Releases");
    expect(info.phrase).toBe("Releases December 16, 2026");
    expect(info.inTheaters).toBe(false);
    expect(info.daysSinceRelease).toBe(-13);
  });

  it("names the year when the date is in another year", () => {
    const info = getReleaseInfo({ mediaType: "movie", date: "2027-05-01" }, TODAY);
    expect(info.chip).toBe("Coming May 1, 2027");
    expect(info.shortChip).toBe("May 1, 2027");
  });

  it("the release day itself counts as released", () => {
    const info = getReleaseInfo({ mediaType: "movie", date: TODAY }, TODAY);
    expect(info.phase).toBe("released");
    expect(info.isUnreleased).toBe(false);
    expect(info.chip).toBeNull();
    expect(info.shortChip).toBeNull();
    expect(info.dateLabel).toBe("Released");
  });

  it("a past date is released, in the past tense", () => {
    const info = getReleaseInfo({ mediaType: "movie", date: "1999-03-31" }, TODAY);
    expect(info.phase).toBe("released");
    expect(info.dateLabel).toBe("Released");
    expect(info.phrase).toBe("Released March 31, 1999");
    expect(info.chip).toBeNull();
  });

  it("no date and a pre-release status is 'Not released yet'", () => {
    for (const status of ["Rumored", "Planned", "In Production", "Post Production"]) {
      const info = getReleaseInfo({ mediaType: "movie", date: "", status }, TODAY);
      expect(info.phase).toBe("undated");
      expect(info.isUnreleased).toBe(true);
      expect(info.chip).toBe("Not released yet");
      expect(info.shortChip).toBeNull();
      expect(info.dateLabel).toBeNull();
    }
  });

  it("no date and no telling status claims nothing (an old film with a missing date is not 'unreleased')", () => {
    for (const status of [undefined, null, "Released"]) {
      const info = getReleaseInfo({ mediaType: "movie", date: null, status }, TODAY);
      expect(info.phase).toBe("unknown");
      expect(info.isUnreleased).toBe(false);
      expect(info.chip).toBeNull();
    }
  });

  it("a canceled film is neither coming nor released", () => {
    const dated = getReleaseInfo(
      { mediaType: "movie", date: "2027-03-01", status: "Canceled" },
      TODAY
    );
    expect(dated.phase).toBe("canceled");
    expect(dated.isUnreleased).toBe(false);
    expect(dated.chip).toBe("Canceled");
    expect(dated.dateLabel).toBe("Release date");
    const undated = getReleaseInfo({ mediaType: "movie", status: "Canceled" }, TODAY);
    expect(undated.phase).toBe("canceled");
    expect(undated.chip).toBe("Canceled");
  });

  it("without a today nothing date-relative is claimed", () => {
    const info = getReleaseInfo({ mediaType: "movie", date: "2026-12-16" }, null);
    expect(info.phase).toBe("unknown");
    expect(info.chip).toBeNull();
    expect(info.shortChip).toBeNull();
    expect(info.dateLabel).toBe("Release date");
    expect(info.phrase).toBe("Release date December 16, 2026");
    expect(info.inTheaters).toBe(false);
    // The status alone still tells an undated film is not out.
    expect(getReleaseInfo({ mediaType: "movie", status: "Post Production" }, null).chip).toBe(
      "Not released yet"
    );
  });
});

describe("getReleaseInfo: in theaters", () => {
  const recent = { mediaType: "movie", date: "2026-11-20", hasWatchOptions: false } as const;

  it("a recent film with no way to watch it at home is in theaters", () => {
    expect(getReleaseInfo(recent, TODAY).inTheaters).toBe(true);
    expect(getReleaseInfo({ ...recent, status: "Released" }, TODAY).inTheaters).toBe(true);
    expect(getReleaseInfo({ ...recent, date: TODAY }, TODAY).inTheaters).toBe(true);
    expect(getReleaseInfo({ ...recent, releaseTypes: [3, 4] }, TODAY).inTheaters).toBe(true);
    expect(getReleaseInfo({ ...recent, releaseTypes: [2] }, TODAY).inTheaters).toBe(true);
    expect(getReleaseInfo({ ...recent, releaseTypes: [] }, TODAY).inTheaters).toBe(true);
  });

  it("the window is inclusive and closes the day after", () => {
    const at = (daysAgo: number) => {
      const d = new Date(Date.UTC(2026, 11, 3 - daysAgo)).toISOString().slice(0, 10);
      return getReleaseInfo({ ...recent, date: d }, TODAY).inTheaters;
    };
    expect(at(IN_THEATERS_WINDOW_DAYS)).toBe(true);
    expect(at(IN_THEATERS_WINDOW_DAYS + 1)).toBe(false);
  });

  it("never when a watch option exists, or when the caller does not know", () => {
    expect(getReleaseInfo({ ...recent, hasWatchOptions: true }, TODAY).inTheaters).toBe(false);
    expect(getReleaseInfo({ ...recent, hasWatchOptions: undefined }, TODAY).inTheaters).toBe(false);
    expect(getReleaseInfo({ ...recent, hasWatchOptions: null }, TODAY).inTheaters).toBe(false);
  });

  it("never for an old film with no provider data", () => {
    expect(getReleaseInfo({ ...recent, date: "1999-03-31" }, TODAY).inTheaters).toBe(false);
  });

  it("never before the release date", () => {
    expect(getReleaseInfo({ ...recent, date: "2026-12-16" }, TODAY).inTheaters).toBe(false);
  });

  it("never when TMDB still lists it as in production", () => {
    expect(getReleaseInfo({ ...recent, status: "Post Production" }, TODAY).inTheaters).toBe(false);
  });

  it("never when the known release types have no cinema release (streaming original, TV film, festival)", () => {
    expect(getReleaseInfo({ ...recent, releaseTypes: [4] }, TODAY).inTheaters).toBe(false);
    expect(getReleaseInfo({ ...recent, releaseTypes: [1] }, TODAY).inTheaters).toBe(false);
    expect(getReleaseInfo({ ...recent, releaseTypes: [4, 5, 6] }, TODAY).inTheaters).toBe(false);
  });

  it("never once a digital, physical or TV release has happened (missing provider data, not cinemas)", () => {
    const withTypes = { ...recent, releaseTypes: [3, 4] };
    expect(getReleaseInfo({ ...withTypes, homeReleaseDate: "2026-12-01" }, TODAY).inTheaters).toBe(
      false
    );
    expect(getReleaseInfo({ ...withTypes, homeReleaseDate: TODAY }, TODAY).inTheaters).toBe(false);
    // A digital release that is only scheduled does not count yet.
    expect(getReleaseInfo({ ...withTypes, homeReleaseDate: "2026-12-20" }, TODAY).inTheaters).toBe(
      true
    );
    expect(getReleaseInfo({ ...withTypes, homeReleaseDate: "" }, TODAY).inTheaters).toBe(true);
  });

  it("a JustWatch cinema listing is enough on its own, but only for a film young enough", () => {
    const listed = { mediaType: "movie", cinemaListed: true } as const;
    const daysAgo = (n: number) => new Date(Date.UTC(2026, 11, 3 - n)).toISOString().slice(0, 10);
    // With watch options, past the 45-day inference window, digital release out.
    expect(
      getReleaseInfo(
        { ...listed, date: daysAgo(50), hasWatchOptions: true, homeReleaseDate: daysAgo(10) },
        TODAY
      ).inTheaters
    ).toBe(true);
    expect(
      getReleaseInfo({ ...listed, date: daysAgo(CINEMA_LISTING_MAX_DAYS) }, TODAY).inTheaters
    ).toBe(true);
    // An old listing is not believed: JustWatch still lists films months old.
    expect(
      getReleaseInfo({ ...listed, date: daysAgo(CINEMA_LISTING_MAX_DAYS + 1) }, TODAY).inTheaters
    ).toBe(false);
    // Never before the release date, never while still in production.
    expect(getReleaseInfo({ ...listed, date: "2026-12-16" }, TODAY).inTheaters).toBe(false);
    expect(
      getReleaseInfo({ ...listed, date: daysAgo(5), status: "Post Production" }, TODAY).inTheaters
    ).toBe(false);
    expect(
      getReleaseInfo({ mediaType: "series", cinemaListed: true, date: daysAgo(5) }, TODAY)
        .inTheaters
    ).toBe(false);
  });

  it("never for a series", () => {
    expect(
      getReleaseInfo({ mediaType: "series", date: "2026-11-20", hasWatchOptions: false }, TODAY)
        .inTheaters
    ).toBe(false);
  });

  it("never without a today", () => {
    expect(getReleaseInfo(recent, null).inTheaters).toBe(false);
  });
});

describe("getReleaseInfo: series", () => {
  it("a future first air date premieres", () => {
    const info = getReleaseInfo({ mediaType: "series", date: "2026-12-18" }, TODAY);
    expect(info.phase).toBe("upcoming");
    expect(info.chip).toBe("Premieres Dec 18");
    expect(info.shortChip).toBe("Dec 18");
    expect(info.dateLabel).toBe("Premieres");
    expect(info.phrase).toBe("Premieres December 18, 2026");
  });

  it("a past first air date first aired", () => {
    const info = getReleaseInfo(
      { mediaType: "series", date: "2008-01-20", status: "Ended" },
      TODAY
    );
    expect(info.phase).toBe("released");
    expect(info.dateLabel).toBe("First aired");
    expect(info.chip).toBeNull();
  });

  it("no date and a pre-release status is 'Not aired yet'", () => {
    for (const status of ["Planned", "In Production", "Pilot"]) {
      const info = getReleaseInfo({ mediaType: "series", status }, TODAY);
      expect(info.phase).toBe("undated");
      expect(info.chip).toBe("Not aired yet");
    }
  });

  it("a returning or ended series with no date claims nothing", () => {
    expect(getReleaseInfo({ mediaType: "series", status: "Returning Series" }, TODAY).phase).toBe(
      "unknown"
    );
  });

  it("a series canceled after it aired is a released series", () => {
    const info = getReleaseInfo(
      { mediaType: "series", date: "2019-06-01", status: "Canceled" },
      TODAY
    );
    expect(info.phase).toBe("released");
    expect(info.chip).toBeNull();
    expect(info.dateLabel).toBe("First aired");
  });

  it("is tense-neutral without a today", () => {
    expect(getReleaseInfo({ mediaType: "series", date: "2026-12-18" }, null).dateLabel).toBe(
      "First air date"
    );
  });
});
