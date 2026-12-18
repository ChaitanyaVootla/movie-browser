import { describe, expect, it } from "vitest";
import { SIGNED_IN_ONLY_TOOLS, toolsForAudience } from "./audience";

const tools = ["search", "smart_discover", ...SIGNED_IN_ONLY_TOOLS].map((name) => ({ name }));

describe("toolsForAudience", () => {
  it("binds every tool for a signed-in user", () => {
    expect(toolsForAudience(tools, true)).toHaveLength(tools.length);
  });

  it("never offers a personal tool to a guest", () => {
    const names = toolsForAudience(tools, false).map((t) => t.name);
    expect(names).toEqual(["search", "smart_discover"]);
    for (const n of ["get_user_profile", "recommend_for_me", "steer_recs", "explain_title_fit"]) {
      expect(SIGNED_IN_ONLY_TOOLS.has(n)).toBe(true);
    }
  });

});
