import { describe, it, expect } from "vitest";
import { DISPLAY_NAME_MAX, checkDisplayName, normalizeDisplayName } from "./display-name";

describe("display name", () => {
  it("trims and collapses whitespace", () => {
    expect(normalizeDisplayName("  Teo   M.  ")).toBe("Teo M.");
  });

  it("strips zero-width and bidi-override characters", () => {
    expect(normalizeDisplayName("a​b‮c\u0007d")).toBe("abcd");
  });

  it("rejects an empty or invisible-only name", () => {
    expect(checkDisplayName("   ").ok).toBe(false);
    expect(checkDisplayName("​​").ok).toBe(false);
  });

  it("accepts a nickname, emoji and non-Latin scripts", () => {
    expect(checkDisplayName("deadbird 🐦")).toEqual({ ok: true, name: "deadbird 🐦" });
    expect(checkDisplayName("テオ")).toEqual({ ok: true, name: "テオ" });
  });

  it("counts characters, not UTF-16 units, against the limit", () => {
    expect(checkDisplayName("🐦".repeat(DISPLAY_NAME_MAX)).ok).toBe(true);
    expect(checkDisplayName("a".repeat(DISPLAY_NAME_MAX + 1)).ok).toBe(false);
  });
});
