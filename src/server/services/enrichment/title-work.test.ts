import { describe, it, expect } from "vitest";
import { beginTitleWork, isTitleWorkInFlight } from "./title-work";

describe("title-work registry", () => {
  it("is idle until work begins and after it ends", () => {
    expect(isTitleWorkInFlight("movie", 901)).toBe(false);
    const end = beginTitleWork("movie", 901);
    expect(isTitleWorkInFlight("movie", 901)).toBe(true);
    end();
    expect(isTitleWorkInFlight("movie", 901)).toBe(false);
  });

  it("a refresh handing off to enrichment never reads idle in between", () => {
    const endRefresh = beginTitleWork("series", 902);
    const endEnrichment = beginTitleWork("series", 902); // started inside the refresh
    endRefresh();
    expect(isTitleWorkInFlight("series", 902)).toBe(true);
    endEnrichment();
    expect(isTitleWorkInFlight("series", 902)).toBe(false);
  });

  it("end is idempotent and media types do not collide", () => {
    const a = beginTitleWork("movie", 903);
    const b = beginTitleWork("movie", 903);
    a();
    a();
    expect(isTitleWorkInFlight("movie", 903)).toBe(true);
    expect(isTitleWorkInFlight("series", 903)).toBe(false);
    b();
    expect(isTitleWorkInFlight("movie", 903)).toBe(false);
  });
});
