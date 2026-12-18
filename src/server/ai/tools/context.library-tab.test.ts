import { describe, it, expect, vi } from "vitest";

vi.mock("@/server/db/user-data", () => ({ getUserItemStatus: vi.fn() }));

import { getPageContextTool } from "./context";

async function run(pageContext: { path: string; query?: Record<string, string> }) {
  const out = await getPageContextTool.invoke({}, { configurable: { pageContext } });
  return JSON.parse(String(out)) as { page: string; query?: Record<string, string>; hint: string };
}

describe("get_page_context — library section awareness", () => {
  it("names the library section (from the path) + filters from the whitelisted query", async () => {
    const res = await run({ path: "/library/ratings", query: { rating: "loved" } });
    expect(res.page).toBe("library");
    expect(res.query).toEqual({ rating: "loved" });
    expect(res.hint).toContain("Ratings section (rating=loved)");
  });

  it("calls the bare /library the overview", async () => {
    const res = await run({ path: "/library" });
    expect(res.query).toBeUndefined();
    expect(res.hint).toContain("Their library, viewing the overview");
  });
});
