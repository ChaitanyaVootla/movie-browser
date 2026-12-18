import { describe, it, expect } from "vitest";
import { AttemptThrottle, enrichmentSkipReason } from "./eligibility";

describe("enrichmentSkipReason", () => {
  const overview = "A heist goes wrong.";

  it("popular titles qualify on popularity alone", () => {
    expect(enrichmentSkipReason({ overview, popularity: 25, vote_count: 3 }, 100)).toBeNull();
  });

  it("an older classic with low popularity qualifies on votes", () => {
    expect(enrichmentSkipReason({ overview, popularity: 3.2, vote_count: 4200 }, 100)).toBeNull();
    expect(enrichmentSkipReason({ overview, popularity: 3.2, vote_count: 100 }, 100)).toBeNull();
  });

  it("long-tail titles with few votes stay skipped", () => {
    expect(enrichmentSkipReason({ overview, popularity: 2.35, vote_count: 2 }, 100)).toBe("low-signal");
    expect(enrichmentSkipReason({ overview, popularity: null, vote_count: null }, 100)).toBe("low-signal");
  });

  it("a vote floor of 0 disables the votes arm", () => {
    expect(enrichmentSkipReason({ overview, popularity: 3, vote_count: 9000 }, 0)).toBe("low-signal");
  });

  it("no overview is never eligible, however popular", () => {
    expect(enrichmentSkipReason({ overview: "  ", popularity: 99, vote_count: 9000 }, 100)).toBe("no-overview");
  });
});

describe("AttemptThrottle", () => {
  it("allows one attempt per key per window", () => {
    const t = new AttemptThrottle(1000, 10);
    expect(t.tryAcquire("movie:1", 0)).toBe(true);
    expect(t.tryAcquire("movie:1", 999)).toBe(false);
    expect(t.tryAcquire("movie:2", 999)).toBe(true);
    expect(t.tryAcquire("movie:1", 1000)).toBe(true);
  });

  it("stays bounded, dropping the oldest key", () => {
    const t = new AttemptThrottle(1000, 2);
    t.tryAcquire("a", 0);
    t.tryAcquire("b", 1);
    t.tryAcquire("c", 2);
    expect(t.size).toBe(2);
    expect(t.tryAcquire("a", 3)).toBe(true); // "a" was evicted, so it may retry
    expect(t.tryAcquire("c", 3)).toBe(false);
  });
});
