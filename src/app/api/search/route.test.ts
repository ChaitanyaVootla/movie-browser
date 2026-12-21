// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hybridQuickSearch, hybridSearch } from "@/lib/search";
import { GET } from "./route";

vi.mock("@/lib/search", () => ({
  hybridQuickSearch: vi.fn().mockResolvedValue([]),
  hybridSearch: vi.fn().mockResolvedValue({ intent: {}, results: [], stats: {} }),
}));
vi.mock("@/lib/logger", () => ({ apiLogger: { debug: vi.fn(), info: vi.fn(), error: vi.fn() } }));

function search(query: string, ip = "192.0.2.1") {
  return GET(
    new NextRequest(`https://themoviebrowser.com/api/search?${query}`, {
      headers: { "cf-connecting-ip": ip },
    })
  );
}

describe("public search endpoint", () => {
  let clock = 0;
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    clock += 30_000;
    vi.setSystemTime(clock);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("uses defaults and ignores client attempts to enable paid search", async () => {
    expect((await search("q=inception&semantic=1")).status).toBe(200);
    expect(hybridSearch).toHaveBeenCalledWith(
      "inception",
      expect.objectContaining({
        limit: 20,
        semantic: false,
        mediaTypes: ["movie", "series", "person"],
      })
    );
    expect((await search("q=%20%20")).status).toBe(400);
    expect((await search("q=a&limit=1.5")).status).toBe(400);
    expect(hybridSearch).toHaveBeenCalledTimes(1);
  });

  it("passes type restrictions to quick lookup", async () => {
    await search("q=dune&quick=true&type=series&limit=1");
    expect(hybridQuickSearch).toHaveBeenCalledWith("dune", 1, ["series"]);
  });

  it("limits quick and full requests together before searching and resets", async () => {
    for (let i = 0; i < 12; i++) await search("q=inception&quick=true");
    expect(hybridQuickSearch).toHaveBeenCalledTimes(12);
    const blocked = await search("q=inception");
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("10");
    expect(hybridSearch).not.toHaveBeenCalled();
    expect((await search("q=inception", "192.0.2.2")).status).toBe(200);
    vi.setSystemTime(clock + 10_000);
    expect((await search("q=inception")).status).toBe(200);
  });

  it("bounds requests across rotating IPs", async () => {
    for (let i = 1; i <= 80; i++) await search("q=inception", `192.0.2.${i}`);
    expect(hybridSearch).toHaveBeenCalledTimes(80);
    expect((await search("q=inception", "192.0.2.81")).status).toBe(429);
  });
});
