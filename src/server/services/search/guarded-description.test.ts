// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { searchDescription } from "./description";
import { guardedDescription } from "./guarded-description";

vi.mock("./description", () => ({ searchDescription: vi.fn() }));
const run = vi.mocked(searchDescription);
const browser = new Headers({
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36",
  "cf-connecting-ip": "192.0.2.10",
  "sec-ch-ua": '"Chromium";v="143"',
});

describe("description search cost controls", () => {
  let day = 0;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(++day * 86_400_000);
    run.mockReset().mockResolvedValue([]);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("rejects known crawlers, absent user agents and the kill switch before retrieval", async () => {
    for (const h of [new Headers(), new Headers({ "user-agent": "Googlebot/2.1" })]) {
      expect(await guardedDescription("space", h)).toBeNull();
    }
    vi.stubEnv("DISABLE_DESCRIPTION_SEARCH", "true");
    expect(await guardedDescription("space", browser)).toBeNull();
    expect(run).not.toHaveBeenCalled();
  });

  it("coalesces equivalent prompts, bounds work and reuses results", async () => {
    const first = guardedDescription("Space   movie", browser);
    const same = guardedDescription("space movie", browser);
    const other = guardedDescription("thriller", browser);
    expect(await guardedDescription("third query", browser)).toBeNull();
    await Promise.all([first, same, other]);
    await guardedDescription("space movie", browser);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("meters failures and limits repeated queries from one address", async () => {
    run.mockRejectedValueOnce(new Error("offline"));
    await expect(guardedDescription("retry", browser)).rejects.toThrow("offline");
    expect(await guardedDescription("retry", browser)).toEqual([]);
    for (let i = 0; i < 8; i++) await guardedDescription("test " + i, browser);
    expect(await guardedDescription("blocked", browser)).toBeNull();
    expect(run).toHaveBeenCalledTimes(10);
  });

  it("enforces the daily ceiling even with rotating clients", async () => {
    const client = new Headers(browser);
    for (let i = 0; i < 1000; i++) {
      client.set("cf-connecting-ip", "192.0.2." + Math.floor(i / 10));
      await guardedDescription("rotating " + i, client);
    }
    client.set("cf-connecting-ip", "192.0.2.250");
    expect(await guardedDescription("over limit", client)).toBeNull();
    expect(run).toHaveBeenCalledTimes(1000);
  });
});
