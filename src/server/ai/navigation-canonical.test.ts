import { describe, expect, it, vi } from "vitest";
import { NOT_FOUND } from "@/server/proxy/media-resolver";
import { canonicalNavigation, canonicalNavigationPath, type NavigationDeps } from "./navigation-canonical";

function deps(over: Partial<NavigationDeps> = {}): NavigationDeps {
  return {
    mediaSlug: async (type, id) => (type === "movie" && id === 1241982 ? "moana-2" : type === "series" ? "the-bear" : null),
    personName: async (id) => (id === 18918 ? "Dwayne Johnson" : null),
    ...over,
  };
}

describe("canonicalNavigationPath — Cue's navigation without a redirect (a redirect = full reload = chat lost)", () => {
  it("adds the slug to titles, discussions and episode discussions", async () => {
    expect(await canonicalNavigationPath("/movie/1241982", deps())).toBe("/movie/1241982/moana-2");
    expect(await canonicalNavigationPath("/movie/1241982/discussions", deps())).toBe("/movie/1241982/moana-2/discussions");
    expect(await canonicalNavigationPath("/series/136315/discussions", deps())).toBe("/series/136315/the-bear/discussions");
  });

  it("adds the slug to people", async () => {
    expect(await canonicalNavigationPath("/person/18918", deps())).toBe("/person/18918/dwayne-johnson");
  });

  it("leaves other pages alone", async () => {
    const mediaSlug = vi.fn();
    for (const path of ["/", "/browse", "/search?q=heat", "/watchlist", "/u/ada", "/spotlight"]) {
      expect(await canonicalNavigationPath(path, deps({ mediaSlug }))).toBe(path);
    }
    expect(mediaSlug).not.toHaveBeenCalled();
  });

  it("fails open: unknown, missing, erroring or slow lookups keep the path", async () => {
    expect(await canonicalNavigationPath("/movie/42", deps())).toBe("/movie/42");
    expect(await canonicalNavigationPath("/movie/7", deps({ mediaSlug: async () => NOT_FOUND }))).toBe("/movie/7");
    expect(await canonicalNavigationPath("/person/9", deps({ personName: async () => { throw new Error("db down"); } }))).toBe(
      "/person/9"
    );
    const slow = deps({ mediaSlug: () => new Promise((r) => setTimeout(() => r("late"), 200)) });
    expect(await canonicalNavigationPath("/movie/1", slow, 20)).toBe("/movie/1");
  });

  it("keeps the rest of the navigation and passes null through", async () => {
    expect(await canonicalNavigation({ path: "/movie/1241982", type: "movie", id: 1241982 }, deps())).toEqual({
      path: "/movie/1241982/moana-2",
      type: "movie",
      id: 1241982,
    });
    expect(await canonicalNavigation(null, deps())).toBeNull();
  });
});
