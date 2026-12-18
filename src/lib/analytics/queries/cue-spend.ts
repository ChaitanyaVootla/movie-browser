/**
 * Cue spend: the site's traffic-driven AI spend in one small summary for the
 * admin Users tab — Cue's chat (LLM) plus Cue's voice (Polly text-to-speech and
 * Transcribe speech-to-text), for Today / 7 days / 30 days.
 *
 * Two queries, run SEQUENTIALLY (ClickHouse is capped at 0.9 of 2 vCPUs), each
 * ONE pass over 30 days with conditional sums per period:
 *   - `ai_usage`: `total_cost` as written at call time (model-pricing.ts).
 *     Agent invocations only: search parsing and progressive enrichment are
 *     not chat (they stay in the Costs tab).
 *   - `api_calls`: service `tts` (tokens = characters, engine in `endpoint`,
 *     only status 200 is billed) and `stt` (tokens = billed seconds, every row:
 *     audio streamed before an error is billed too). Priced here, in TS, from
 *     the constants in model-pricing.ts so the math is unit-tested.
 *
 * "Today" = since midnight UTC, the same as `getTimeRangeCondition({days: 0})`.
 * `api_calls` has a 30-day TTL, so 30 days is the longest honest window.
 */

import { query } from "../client";
import { estimatePollyCost, estimateTranscribeCost } from "@/lib/model-pricing";

export const CUE_SPEND_PERIODS = ["today", "7d", "30d"] as const;
export type CueSpendPeriodKey = (typeof CUE_SPEND_PERIODS)[number];

/** `ai_usage.query_type` values that are NOT a Cue chat turn. */
export const NON_CHAT_QUERY_TYPES = [
  "search_llm_parsing",
  "progressive_enrichment",
  "embedding_query",
  "embedding_document",
] as const;

/** Row-level condition for each period, over a scan already limited to 30 days. */
const PERIOD_SQL: Record<CueSpendPeriodKey, string> = {
  today: "timestamp >= toStartOfDay(now())",
  "7d": "timestamp >= now() - INTERVAL 7 DAY",
  "30d": "1",
};

const SCAN_WINDOW_SQL = "timestamp >= now() - INTERVAL 30 DAY";

/** Column-alias suffix per period (an alias must not start with a digit). */
const PERIOD_SUFFIX: Record<CueSpendPeriodKey, string> = { today: "today", "7d": "d7", "30d": "d30" };

function alias(prefix: string, period: CueSpendPeriodKey): string {
  return `${prefix}_${PERIOD_SUFFIX[period]}`;
}

export function buildChatSpendSql(): string {
  const cols = CUE_SPEND_PERIODS.flatMap((p) => [
    `sumIf(total_cost, ${PERIOD_SQL[p]}) AS ${alias("cost", p)}`,
    `countIf(${PERIOD_SQL[p]}) AS ${alias("calls", p)}`,
  ]);
  const excluded = NON_CHAT_QUERY_TYPES.map((t) => `'${t}'`).join(", ");
  return `
    SELECT
      ${cols.join(",\n      ")}
    FROM ai_usage
    WHERE ${SCAN_WINDOW_SQL}
      AND query_type NOT IN (${excluded})
  `;
}

const TTS_OK_SQL = "service = 'tts' AND status_code = 200";
const NEURAL_SQL = "startsWith(endpoint, 'polly:neural')";

export function buildVoiceSpendSql(): string {
  const cols = CUE_SPEND_PERIODS.flatMap((p) => [
    `sumIf(tokens, ${TTS_OK_SQL} AND NOT ${NEURAL_SQL} AND ${PERIOD_SQL[p]}) AS ${alias("tts_std_chars", p)}`,
    `sumIf(tokens, ${TTS_OK_SQL} AND ${NEURAL_SQL} AND ${PERIOD_SQL[p]}) AS ${alias("tts_neural_chars", p)}`,
    `countIf(${TTS_OK_SQL} AND ${PERIOD_SQL[p]}) AS ${alias("tts_calls", p)}`,
    `sumIf(tokens, service = 'stt' AND ${PERIOD_SQL[p]}) AS ${alias("stt_seconds", p)}`,
    `countIf(service = 'stt' AND ${PERIOD_SQL[p]}) AS ${alias("stt_sessions", p)}`,
  ]);
  return `
    SELECT
      ${cols.join(",\n      ")}
    FROM api_calls
    WHERE ${SCAN_WINDOW_SQL}
      AND service IN ('tts', 'stt')
  `;
}

// =============================================================================
// Result shaping (pure, tested)
// =============================================================================

export interface CueSpendPeriod {
  period: CueSpendPeriodKey;
  /** USD, chat + voice. */
  total: number;
  /** USD, Cue chat LLM cost. */
  chat: number;
  /** USD, tts + stt. */
  voice: number;
  tts: number;
  stt: number;
  chatTurns: number;
  ttsReplies: number;
  sttSessions: number;
}

export interface CueSpendSummary {
  periods: CueSpendPeriod[];
}

/** ClickHouse JSON returns UInt64 as strings and Float64 as numbers; absent = 0. */
type CHRow = Record<string, string | number | null | undefined>;

function num(row: CHRow | undefined, key: string): number {
  const value = Number(row?.[key] ?? 0);
  return Number.isFinite(value) ? value : 0;
}

export function shapeCueSpend(chatRow: CHRow | undefined, voiceRow: CHRow | undefined): CueSpendSummary {
  return {
    periods: CUE_SPEND_PERIODS.map((period) => {
      const chat = num(chatRow, alias("cost", period));
      const tts = estimatePollyCost(
        num(voiceRow, alias("tts_std_chars", period)),
        num(voiceRow, alias("tts_neural_chars", period))
      );
      const stt = estimateTranscribeCost(num(voiceRow, alias("stt_seconds", period)));
      const voice = tts + stt;
      return {
        period,
        total: chat + voice,
        chat,
        voice,
        tts,
        stt,
        chatTurns: num(chatRow, alias("calls", period)),
        ttsReplies: num(voiceRow, alias("tts_calls", period)),
        sttSessions: num(voiceRow, alias("stt_sessions", period)),
      };
    }),
  };
}

// =============================================================================
// Per-day voice cost (the Costs tab's "Voice" service)
// =============================================================================

/** Voice usage per day over `timeCondition` (one pass over `api_calls`). */
export function buildDailyVoiceUsageSql(timeCondition: string): string {
  return `
    SELECT
      toDate(timestamp) AS date,
      sumIf(tokens, ${TTS_OK_SQL} AND NOT ${NEURAL_SQL}) AS tts_std_chars,
      sumIf(tokens, ${TTS_OK_SQL} AND ${NEURAL_SQL}) AS tts_neural_chars,
      countIf(${TTS_OK_SQL}) AS tts_calls,
      sumIf(tokens, service = 'stt') AS stt_seconds,
      countIf(service = 'stt') AS stt_sessions
    FROM api_calls
    WHERE service IN ('tts', 'stt') AND ${timeCondition}
    GROUP BY date
    ORDER BY date
  `;
}

export interface DailyVoiceCost {
  date: string;
  /** USD, Polly + Transcribe. */
  cost: number;
  /** Billed Polly replies + Transcribe sessions. */
  calls: number;
}

export function shapeDailyVoiceCost(rows: CHRow[]): DailyVoiceCost[] {
  return rows.map((row) => ({
    date: String(row.date ?? ""),
    cost:
      estimatePollyCost(num(row, "tts_std_chars"), num(row, "tts_neural_chars")) +
      estimateTranscribeCost(num(row, "stt_seconds")),
    calls: num(row, "tts_calls") + num(row, "stt_sessions"),
  }));
}

export async function getDailyVoiceCost(timeCondition: string): Promise<DailyVoiceCost[]> {
  return shapeDailyVoiceCost(await query<CHRow>(buildDailyVoiceUsageSql(timeCondition)));
}

export async function getCueSpendSummary(): Promise<CueSpendSummary> {
  const [chatRow] = await query<CHRow>(buildChatSpendSql());
  const [voiceRow] = await query<CHRow>(buildVoiceSpendSql());
  return shapeCueSpend(chatRow, voiceRow);
}
