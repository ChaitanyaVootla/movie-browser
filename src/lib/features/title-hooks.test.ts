/**
 * The AI one-liners on the Spotlight pages: how a stored hook is cleaned, how
 * a page's list of titles is reduced to one lookup, and how a hook is found.
 */
import { describe, expect, it } from "vitest";
import { HOOK_MAX_CHARS, NO_HOOKS, cleanHook, hookFor, hookKey, uniqueRefs } from "./title-hooks";

describe("cleanHook", () => {
  it("collapses whitespace and trims", () => {
    expect(cleanHook("  A heist   goes\nwrong.  ")).toBe("A heist goes wrong.");
  });

  it("returns null for nothing, an empty string and whitespace", () => {
    expect(cleanHook(null)).toBeNull();
    expect(cleanHook(undefined)).toBeNull();
    expect(cleanHook("")).toBeNull();
    expect(cleanHook(" \n\t ")).toBeNull();
  });

  it("drops a hook longer than a one-liner, keeps one at the limit", () => {
    expect(cleanHook("a".repeat(HOOK_MAX_CHARS))).toHaveLength(HOOK_MAX_CHARS);
    expect(cleanHook("a".repeat(HOOK_MAX_CHARS + 1))).toBeNull();
  });
});

describe("uniqueRefs", () => {
  it("keeps the first of each title, in order", () => {
    expect(
      uniqueRefs([
        { id: 1, mediaType: "movie" },
        { id: 2, mediaType: "series" },
        { id: 1, mediaType: "movie" },
        { id: 1, mediaType: "series" },
      ])
    ).toEqual([
      { id: 1, mediaType: "movie" },
      { id: 2, mediaType: "series" },
      { id: 1, mediaType: "series" },
    ]);
  });

  it("skips gaps and copies only the id and the media type", () => {
    const withExtra = { id: 7, mediaType: "movie" as const, title: "Seven" };
    expect(uniqueRefs([null, withExtra, undefined])).toEqual([{ id: 7, mediaType: "movie" }]);
  });

  it("returns an empty list for an empty input", () => {
    expect(uniqueRefs([])).toEqual([]);
  });
});

describe("hookFor", () => {
  const hooks = { [hookKey({ id: 5, mediaType: "movie" })]: "A movie hook." };

  it("finds the hook of a title by media type and id", () => {
    expect(hookFor(hooks, { id: 5, mediaType: "movie" })).toBe("A movie hook.");
  });

  it("does not confuse a series with a film of the same id", () => {
    expect(hookFor(hooks, { id: 5, mediaType: "series" })).toBeNull();
  });

  it("returns null for no title and for no hooks", () => {
    expect(hookFor(hooks, null)).toBeNull();
    expect(hookFor(hooks, undefined)).toBeNull();
    expect(hookFor(NO_HOOKS, { id: 5, mediaType: "movie" })).toBeNull();
  });
});
