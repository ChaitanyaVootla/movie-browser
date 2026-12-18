/**
 * Pins the Cue spend SQL and the cost math behind the Users-tab strip.
 *
 * Same rationale as `llm-layer.test.ts`: these are strings interpolated into
 * ClickHouse SQL, so a predicate that silently widens (pulling enrichment or
 * search parsing into "chat") or narrows (dropping failed-but-billed voice
 * sessions) still typechecks and still returns rows, just wrong ones.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

const query = vi.fn();
vi.mock("../client", () => ({ query: (sql: string) => query(sql) }));

import {
  CUE_SPEND_PERIODS,
  NON_CHAT_QUERY_TYPES,
  buildChatSpendSql,
  buildDailyVoiceUsageSql,
  buildVoiceSpendSql,
  getCueSpendSummary,
  shapeCueSpend,
  shapeDailyVoiceCost,
} from "./cue-spend";

beforeEach(() => query.mockReset());

describe("buildChatSpendSql", () => {
  const sql = buildChatSpendSql();

  it("reads ai_usage once over 30 days", () => {
    expect(sql).toContain("FROM ai_usage");
    expect(sql).toContain("timestamp >= now() - INTERVAL 30 DAY");
    expect(sql).not.toContain("GROUP BY");
  });

  it("excludes every non-chat query type", () => {
    for (const t of ["search_llm_parsing", "progressive_enrichment"]) {
      expect(NON_CHAT_QUERY_TYPES).toContain(t);
    }
    for (const t of NON_CHAT_QUERY_TYPES) expect(sql).toContain(`'${t}'`);
    expect(sql).toContain("query_type NOT IN (");
  });

  it("has a cost and a count column per period; today starts at UTC midnight", () => {
    for (const a of ["cost_today", "cost_d7", "cost_d30", "calls_today", "calls_d7", "calls_d30"]) {
      expect(sql).toContain(`AS ${a}`);
    }
    expect(sql).toContain("sumIf(total_cost, timestamp >= toStartOfDay(now())) AS cost_today");
    expect(sql).toContain("sumIf(total_cost, timestamp >= now() - INTERVAL 7 DAY) AS cost_d7");
  });
});

describe("buildVoiceSpendSql", () => {
  const sql = buildVoiceSpendSql();

  it("reads api_calls once for tts + stt", () => {
    expect(sql).toContain("FROM api_calls");
    expect(sql).toContain("service IN ('tts', 'stt')");
    expect(sql).toContain("timestamp >= now() - INTERVAL 30 DAY");
  });

  it("bills only successful Polly calls, split by engine, from tokens (not quota_cost)", () => {
    expect(sql).toContain("service = 'tts' AND status_code = 200 AND NOT startsWith(endpoint, 'polly:neural')");
    expect(sql).toContain("service = 'tts' AND status_code = 200 AND startsWith(endpoint, 'polly:neural')");
    expect(sql).not.toContain("quota_cost");
  });

  it("bills every Transcribe row, error endings included", () => {
    expect(sql).toContain("sumIf(tokens, service = 'stt' AND 1) AS stt_seconds_d30");
    expect(sql).not.toMatch(/service = 'stt' AND status_code/);
  });
});

describe("shapeCueSpend", () => {
  it("prices voice and adds it to chat per period", () => {
    const summary = shapeCueSpend(
      { cost_today: 0.5, cost_d7: 2, cost_d30: 10, calls_today: "3", calls_d7: "20", calls_d30: "90" },
      {
        tts_std_chars_today: "1000",
        tts_neural_chars_today: "0",
        tts_calls_today: "4",
        stt_seconds_today: "60",
        stt_sessions_today: "4",
        tts_std_chars_d7: "250000",
        tts_neural_chars_d7: "1000",
        stt_seconds_d7: "600",
        tts_std_chars_d30: "1000000",
        stt_seconds_d30: "6000",
      }
    );
    expect(summary.periods.map((p) => p.period)).toEqual([...CUE_SPEND_PERIODS]);

    const [today, d7, d30] = summary.periods;
    expect(today.chat).toBe(0.5);
    expect(today.tts).toBeCloseTo(0.004, 10);
    expect(today.stt).toBeCloseTo(60 * 0.0001667, 10);
    expect(today.voice).toBeCloseTo(today.tts + today.stt, 12);
    expect(today.total).toBeCloseTo(0.5 + today.voice, 12);
    expect(today).toMatchObject({ chatTurns: 3, ttsReplies: 4, sttSessions: 4 });

    expect(d7.tts).toBeCloseTo(1 + 0.016, 10);
    expect(d30.tts).toBeCloseTo(4, 10);
    expect(d30.stt).toBeCloseTo(1.0002, 10);
    expect(d30.total).toBeCloseTo(10 + 4 + 1.0002, 10);
  });

  it("reads missing rows and nulls as zero", () => {
    const summary = shapeCueSpend(undefined, { cost_today: null } as never);
    for (const p of summary.periods) {
      expect(p).toMatchObject({ total: 0, chat: 0, voice: 0, chatTurns: 0, sttSessions: 0 });
    }
  });
});

describe("getCueSpendSummary", () => {
  it("runs exactly two queries, chat first then voice", async () => {
    query.mockResolvedValueOnce([{ cost_d30: 1 }]).mockResolvedValueOnce([{ stt_seconds_d30: "15" }]);
    const summary = await getCueSpendSummary();
    expect(query).toHaveBeenCalledTimes(2);
    expect(query.mock.calls[0]?.[0]).toContain("FROM ai_usage");
    expect(query.mock.calls[1]?.[0]).toContain("FROM api_calls");
    expect(summary.periods[2]?.total).toBeCloseTo(1 + 15 * 0.0001667, 10);
  });

  it("propagates a ClickHouse failure (the route turns it into summary: null)", async () => {
    query.mockRejectedValueOnce(new Error("ClickHouse not configured"));
    await expect(getCueSpendSummary()).rejects.toThrow("ClickHouse not configured");
  });
});

describe("daily voice cost (Costs tab)", () => {
  it("groups by day over the given window", () => {
    const sql = buildDailyVoiceUsageSql("timestamp >= now() - INTERVAL 7 DAY");
    expect(sql).toContain("GROUP BY date");
    expect(sql).toContain("service IN ('tts', 'stt') AND timestamp >= now() - INTERVAL 7 DAY");
  });

  it("prices each day and counts replies + sessions", () => {
    const [day] = shapeDailyVoiceCost([
      {
        date: "2026-12-18",
        tts_std_chars: "10000",
        tts_neural_chars: "0",
        tts_calls: "12",
        stt_seconds: "150",
        stt_sessions: "10",
      },
    ]);
    expect(day).toEqual({ date: "2026-12-18", cost: expect.any(Number), calls: 22 });
    expect(day?.cost).toBeCloseTo(0.04 + 150 * 0.0001667, 10);
  });
});
