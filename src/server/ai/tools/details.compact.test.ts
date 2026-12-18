import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/db/user-data", () => ({ getUserItemStatus: vi.fn() }));
vi.mock("@/server/services/ai-data-service", () => ({ getRawAIInput: vi.fn() }));
vi.mock("@/server/db/cached-queries", () => ({}));

import { compactAIContext } from "./details";

const RAW = `# The Terminator (1984)
> "Your future is in its hands."

## Overview
In the post-apocalyptic future, a cyborg is sent back to 1984.

## Details
- **Genres:** Action, Thriller
- **Runtime:** 108 minutes

## Keywords
man vs machine, time travel, tech noir

## Reception
A lean, propulsive cult classic.`;

describe("compactAIContext", () => {
  it("drops what get_details already returns and keeps the rest", () => {
    expect(compactAIContext(RAW)).toBe(
      '> "Your future is in its hands."\n\n## Keywords\nman vs machine, time travel, tech noir\n\n## Reception\nA lean, propulsive cult classic.'
    );
  });
});
