/**
 * Cost safety of the missing-AI catch-up: it runs on page renders (crawlers
 * included), so it must call the LLM only for eligible titles with no AI, at
 * most once per title per day.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const findUnique = vi.fn();
vi.mock("@/server/db/postgres", () => ({
  prisma: { aiData: { findUnique: (...a: unknown[]) => findUnique(...a) }, $queryRawUnsafe: vi.fn().mockResolvedValue([{ has_emb: true }]) },
}));
const callBedrockFlex = vi.fn();
vi.mock("@/server/services/enrichment/bedrock-flex", () => ({
  callBedrockFlex: (...a: unknown[]) => callBedrockFlex(...a),
}));
vi.mock("@/server/services/ai-data-service", () => ({
  getAIData: vi.fn().mockResolvedValue(null),
  upsertAIData: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/server/services/cdn", () => ({ notifyTitleContentChanged: vi.fn() }));
vi.mock("@/server/services/indexnow", () => ({ pingIndexNow: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/lib/embeddings/cohere-generator", () => ({ generateAndStoreEmbedding: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/lib/analytics/track", () => ({ trackAIUsage: vi.fn() }));

import { enrichIfMissingAI } from "./progressive";
import type { TMDBData } from "./ai-input-builder";

function title(id: number, over: Partial<{ popularity: number; vote_count: number; overview: string }> = {}): TMDBData {
  return {
    id,
    title: `Film ${id}`,
    overview: "Two strangers share a train.",
    popularity: 3,
    vote_count: 2500,
    vote_average: 7.9,
    release_date: "1995-01-27",
    genres: [],
    ...over,
  } as unknown as TMDBData;
}

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  findUnique.mockReset();
  callBedrockFlex.mockReset();
  callBedrockFlex.mockResolvedValue({ output: "not json", inputTokens: 900, outputTokens: 10 });
});

describe("enrichIfMissingAI", () => {
  it("ineligible long-tail title: no DB lookup, no LLM call", async () => {
    enrichIfMissingAI("movie", 1, title(1, { popularity: 2, vote_count: 3 }));
    await flush();
    expect(findUnique).not.toHaveBeenCalled();
    expect(callBedrockFlex).not.toHaveBeenCalled();
  });

  it("eligible on votes and missing AI: one LLM call", async () => {
    findUnique.mockResolvedValue(null);
    enrichIfMissingAI("movie", 2, title(2));
    await flush();
    await flush();
    expect(callBedrockFlex).toHaveBeenCalledTimes(1);
  });

  it("eligible but already has AI: no LLM call", async () => {
    findUnique.mockResolvedValue({ id: 9 });
    enrichIfMissingAI("series", 3, title(3));
    await flush();
    expect(findUnique).toHaveBeenCalledTimes(1);
    expect(callBedrockFlex).not.toHaveBeenCalled();
  });

  it("a failed write-up is not retried on every visit (once per day)", async () => {
    findUnique.mockResolvedValue(null);
    enrichIfMissingAI("movie", 4, title(4));
    await flush();
    await flush();
    enrichIfMissingAI("movie", 4, title(4)); // the LLM output did not parse, nothing stored
    await flush();
    await flush();
    expect(callBedrockFlex).toHaveBeenCalledTimes(1);
  });
});
