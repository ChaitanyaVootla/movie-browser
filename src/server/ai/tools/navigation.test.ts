import { describe, expect, it } from "vitest";
import { FEATURES } from "@/lib/features/registry";
import { buildNavigationPath, navigateTool, spotlightPath } from "./navigation";

describe("navigate_to paths", () => {
  it("opens Spotlight: the index, a universe by slug or loose name, a year", () => {
    expect(buildNavigationPath({ type: "spotlight" })).toEqual({ path: "/spotlight" });
    const universe = FEATURES.find((f) => f.source.type === "universe");
    const year = FEATURES.find((f) => f.source.type === "year");
    if (universe?.source.type === "universe") {
      expect(spotlightPath(universe.source.slug)).toBe(universe.href);
      expect(spotlightPath(` ${universe.source.slug.replace(/-/g, " ").toUpperCase()} `)).toBe(universe.href);
    }
    if (year?.source.type === "year") expect(spotlightPath(String(year.source.year))).toBe(year.href);
    expect(spotlightPath("not-a-page")).toBe("/spotlight");
  });

  it("opens the Library's Watching section", () => {
    expect(buildNavigationPath({ type: "watching" })).toEqual({ path: "/library/watching" });
  });

  it("still requires an id for title pages", () => {
    expect(buildNavigationPath({ type: "movie" })).toHaveProperty("error");
    expect(buildNavigationPath({ type: "series_discussions", id: 1396 })).toEqual({ path: "/series/1396/discussions" });
  });

  it("lists every Spotlight key in its description", () => {
    for (const f of FEATURES) {
      const key = f.source.type === "universe" ? f.source.slug : String(f.source.year);
      expect(navigateTool.description).toContain(key);
    }
  });
});

describe("latestNavigation", () => {
  it("returns only the current turn's navigation, not one from an earlier turn", async () => {
    const { AIMessage, HumanMessage, ToolMessage } = await import("@langchain/core/messages");
    const { latestNavigation } = await import("./navigation");
    const navCall = (id: number) =>
      new AIMessage({ content: "", tool_calls: [{ id: `c${id}`, name: "navigate_to", args: { type: "movie", id } }] });
    const earlier = [new HumanMessage("take me to Dune"), navCall(438631), new ToolMessage({ content: "{}", tool_call_id: "c438631" }), new AIMessage("Off you go.")];

    expect(latestNavigation([...earlier, new HumanMessage("is it long?"), new AIMessage("2h35.")])).toBeNull();
    expect(latestNavigation([...earlier, new HumanMessage("now Arrival"), navCall(329865), new AIMessage("Go.")])).toEqual({
      path: "/movie/329865",
      id: 329865,
      type: "movie",
    });
  });
});
