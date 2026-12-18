/**
 * Unified Cost Breakdown Analytics Queries
 *
 * Aggregates costs across all services: LLM chat, LLM search parsing,
 * embeddings, Lambda, Tavily and Cue voice (Polly + Transcribe). Returns a
 * unified view for the admin dashboard.
 */

import { query } from "../client";
import { calculateEmbeddingCost, estimateTavilyCost } from "@/lib/model-pricing";
import { estimateLambdaCost } from "./lambda";
import { getDailyVoiceCost } from "./cue-spend";
import { getTimeRangeCondition, type TimeRange } from "./types";

// =============================================================================
// Types
// =============================================================================

export interface ServiceCost {
  /** Total cost in USD */
  cost: number;
  /** Number of invocations/calls */
  calls: number;
}

export interface DailyCostBreakdown {
  date: string;
  llmChat: number;
  llmSearchParsing: number;
  embedding: number;
  lambda: number;
  tavily: number;
  /** Cue voice: Polly text-to-speech + Transcribe speech-to-text. */
  voice: number;
  total: number;
}

export interface UnifiedCostBreakdown {
  llmChat: ServiceCost;
  llmSearchParsing: ServiceCost;
  embedding: ServiceCost;
  lambda: ServiceCost;
  tavily: ServiceCost & { credits: number };
  /** Cue voice: Polly text-to-speech + Transcribe speech-to-text. */
  voice: ServiceCost;
  total: number;
  daily: DailyCostBreakdown[];
}

// =============================================================================
// Unified Cost Breakdown
// =============================================================================

/**
 * Get unified cost breakdown across all services.
 * Aggregates: LLM chat, LLM search parsing, embedding, and Lambda costs.
 */
export async function getUnifiedCostBreakdown(range: TimeRange): Promise<UnifiedCostBreakdown> {
  const timeCondition = getTimeRangeCondition(range);

  // Run all queries in parallel
  const [llmChat, llmSearchParsing, embedding, lambda, tavilyResult, daily, voiceDaily] = await Promise.all([
    // LLM chat costs (ai_usage excluding search_llm_parsing)
    query<{ cost: string; calls: string }>(`
      SELECT
        sum(total_cost) AS cost,
        count() AS calls
      FROM ai_usage
      WHERE query_type != 'search_llm_parsing' AND ${timeCondition}
    `),

    // LLM search parsing costs
    query<{ cost: string; calls: string }>(`
      SELECT
        sum(total_cost) AS cost,
        count() AS calls
      FROM ai_usage
      WHERE query_type = 'search_llm_parsing' AND ${timeCondition}
    `),

    // Embedding costs (from api_calls)
    query<{ tokens: string; calls: string }>(`
      SELECT
        sum(tokens) AS tokens,
        count() AS calls
      FROM api_calls
      WHERE service = 'embedding' AND ${timeCondition}
    `),

    // Lambda costs (from api_calls)
    query<{ calls: string; total_duration: string }>(`
      SELECT
        count() AS calls,
        sum(duration_ms) AS total_duration
      FROM api_calls
      WHERE service = 'lambda' AND ${timeCondition}
    `),

    // Tavily costs (from api_calls, quota_cost = credits)
    query<{ credits: string; calls: string }>(`
      SELECT
        sum(quota_cost) AS credits,
        count() AS calls
      FROM api_calls
      WHERE service = 'tavily' AND ${timeCondition}
    `),

    // Daily breakdown — union of the five sources above
    getDailyCostBreakdown(range),

    // Cue voice per day (one api_calls pass); its totals are the sum of the days
    getDailyVoiceCost(timeCondition),
  ]);

  // Fold voice into the daily rows (adding days that had only voice spend)
  for (const day of voiceDaily) {
    const entry = daily.find((d) => d.date === day.date);
    if (entry) {
      entry.voice = day.cost;
      entry.total += day.cost;
    } else {
      daily.push({
        date: day.date,
        llmChat: 0,
        llmSearchParsing: 0,
        embedding: 0,
        lambda: 0,
        tavily: 0,
        voice: day.cost,
        total: day.cost,
      });
    }
  }
  daily.sort((a, b) => a.date.localeCompare(b.date));
  const voiceCost = voiceDaily.reduce((sum, d) => sum + d.cost, 0);
  const voiceCalls = voiceDaily.reduce((sum, d) => sum + d.calls, 0);

  const llmChatResult = llmChat[0];
  const llmSearchResult = llmSearchParsing[0];
  const embeddingResult = embedding[0];
  const lambdaResult = lambda[0];
  const tavilyRow = tavilyResult[0];

  const embeddingTokens = parseInt(embeddingResult?.tokens || "0", 10);
  const embeddingCost = calculateEmbeddingCost(embeddingTokens, "search_query");

  const lambdaCalls = parseInt(lambdaResult?.calls || "0", 10);
  const lambdaDurationMs = parseFloat(lambdaResult?.total_duration || "0");
  const lambdaCost = estimateLambdaCost(lambdaCalls, lambdaDurationMs);

  const llmChatCost = parseFloat(llmChatResult?.cost || "0");
  const llmSearchCost = parseFloat(llmSearchResult?.cost || "0");

  const tavilyCredits = parseFloat(tavilyRow?.credits || "0");
  const tavilyCost = estimateTavilyCost(tavilyCredits);

  return {
    llmChat: {
      cost: llmChatCost,
      calls: parseInt(llmChatResult?.calls || "0", 10),
    },
    llmSearchParsing: {
      cost: llmSearchCost,
      calls: parseInt(llmSearchResult?.calls || "0", 10),
    },
    embedding: {
      cost: embeddingCost,
      calls: parseInt(embeddingResult?.calls || "0", 10),
    },
    lambda: {
      cost: lambdaCost,
      calls: lambdaCalls,
    },
    tavily: {
      cost: tavilyCost,
      calls: parseInt(tavilyRow?.calls || "0", 10),
      credits: tavilyCredits,
    },
    voice: {
      cost: voiceCost,
      calls: voiceCalls,
    },
    total: llmChatCost + llmSearchCost + embeddingCost + lambdaCost + tavilyCost + voiceCost,
    daily,
  };
}

// =============================================================================
// Daily Cost Breakdown (internal helper)
// =============================================================================

async function getDailyCostBreakdown(range: TimeRange): Promise<DailyCostBreakdown[]> {
  const timeCondition = getTimeRangeCondition(range);

  // Fetch daily data from each source in parallel
  const [aiDaily, embeddingDaily, lambdaDaily, tavilyDaily] = await Promise.all([
    // AI daily (split by query_type)
    query<{
      date: string;
      chat_cost: string;
      parsing_cost: string;
    }>(`
      SELECT
        toDate(timestamp) AS date,
        sumIf(total_cost, query_type != 'search_llm_parsing') AS chat_cost,
        sumIf(total_cost, query_type = 'search_llm_parsing') AS parsing_cost
      FROM ai_usage
      WHERE ${timeCondition}
      GROUP BY date
      ORDER BY date
    `),

    // Embedding daily
    query<{
      date: string;
      tokens: string;
    }>(`
      SELECT
        toDate(timestamp) AS date,
        sum(tokens) AS tokens
      FROM api_calls
      WHERE service = 'embedding' AND ${timeCondition}
      GROUP BY date
      ORDER BY date
    `),

    // Lambda daily
    query<{
      date: string;
      calls: string;
      total_duration: string;
    }>(`
      SELECT
        toDate(timestamp) AS date,
        count() AS calls,
        sum(duration_ms) AS total_duration
      FROM api_calls
      WHERE service = 'lambda' AND ${timeCondition}
      GROUP BY date
      ORDER BY date
    `),

    // Tavily daily (credits from quota_cost)
    query<{
      date: string;
      credits: string;
    }>(`
      SELECT
        toDate(timestamp) AS date,
        sum(quota_cost) AS credits
      FROM api_calls
      WHERE service = 'tavily' AND ${timeCondition}
      GROUP BY date
      ORDER BY date
    `),
  ]);

  // Merge all daily data into a single map
  const dateMap = new Map<string, DailyCostBreakdown>();

  const getOrCreate = (date: string): DailyCostBreakdown => {
    let entry = dateMap.get(date);
    if (!entry) {
      entry = { date, llmChat: 0, llmSearchParsing: 0, embedding: 0, lambda: 0, tavily: 0, voice: 0, total: 0 };
      dateMap.set(date, entry);
    }
    return entry;
  };

  for (const row of aiDaily) {
    const entry = getOrCreate(row.date);
    entry.llmChat = parseFloat(row.chat_cost);
    entry.llmSearchParsing = parseFloat(row.parsing_cost);
  }

  for (const row of embeddingDaily) {
    const entry = getOrCreate(row.date);
    entry.embedding = calculateEmbeddingCost(parseInt(row.tokens, 10), "search_query");
  }

  for (const row of lambdaDaily) {
    const entry = getOrCreate(row.date);
    entry.lambda = estimateLambdaCost(
      parseInt(row.calls, 10),
      parseFloat(row.total_duration)
    );
  }

  for (const row of tavilyDaily) {
    const entry = getOrCreate(row.date);
    entry.tavily = estimateTavilyCost(parseFloat(row.credits));
  }

  // Calculate totals and sort by date
  const result = Array.from(dateMap.values());
  for (const entry of result) {
    entry.total = entry.llmChat + entry.llmSearchParsing + entry.embedding + entry.lambda + entry.tavily;
  }

  return result.sort((a, b) => a.date.localeCompare(b.date));
}
