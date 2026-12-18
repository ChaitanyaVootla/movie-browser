/**
 * Site-wide daily spend cap for Cue chat (the LLM side of every chat and voice
 * turn). Per-visitor limits (`chat-rate-limit.ts`) bound one IP or one account,
 * but many IPs or accounts add up with nothing else in the way; this is the
 * backstop. Voice has its own caps (`TTS_DAILY_CHAR_BUDGET`, `STT_DAILY_SECONDS_BUDGET`).
 *
 * - The day is a UTC day, the same as the admin spend card's "Today".
 * - Spend is the real cost of each finished turn (`invokeAgent` records it,
 *   failed turns included), so turns already running when the cap is reached
 *   still finish: the overshoot is at most the turns in flight (cents).
 * - In memory, one process. A restart would reset it, so the first check after
 *   boot seeds today's spend from ClickHouse (`ai_usage`, chat rows only). If
 *   ClickHouse cannot answer within SEED_TIMEOUT_MS it starts from 0 (fail open:
 *   chat keeps working) and retries the seed after SEED_RETRY_MS.
 */

import { query } from "@/lib/analytics/client";
import { NON_CHAT_QUERY_TYPES } from "@/lib/analytics/queries/cue-spend";
import { apiLogger } from "@/lib/logger";

const parsedBudget = Number(process.env.CHAT_DAILY_USD_BUDGET ?? 5);
export const CHAT_DAILY_USD_BUDGET = Number.isFinite(parsedBudget) && parsedBudget >= 0 ? parsedBudget : 5;

const SEED_TIMEOUT_MS = 2_000;
const SEED_RETRY_MS = 5 * 60_000;

function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Seconds until the next UTC midnight (when the budget starts over). */
export function secondsUntilUtcMidnight(now: Date = new Date()): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(1, Math.ceil((next - now.getTime()) / 1000));
}

export class DailySpendBudget {
  private day = "";
  private spent = 0;

  constructor(
    readonly limitUsd: number,
    private readonly now: () => Date = () => new Date()
  ) {}

  private roll(): void {
    const today = utcDay(this.now());
    if (today !== this.day) {
      this.day = today;
      this.spent = 0;
    }
  }

  /** True once today's spend has reached the limit. */
  isExhausted(): boolean {
    this.roll();
    return this.spent >= this.limitUsd;
  }

  /** Adds the cost of one finished turn (USD). */
  record(usd: number): void {
    if (!Number.isFinite(usd) || usd <= 0) return;
    this.roll();
    this.spent += usd;
  }

  /**
   * Takes today's total as already recorded elsewhere (ClickHouse). Keeps the
   * larger of the two, so turns this process recorded before the seed landed
   * (and that ClickHouse may already hold) are not counted twice.
   */
  seedToday(usd: number): void {
    if (!Number.isFinite(usd) || usd <= 0) return;
    this.roll();
    this.spent = Math.max(this.spent, usd);
  }

  spentToday(): number {
    this.roll();
    return this.spent;
  }
}

// One budget per process, shared by every route chunk that imports this module.
const BUDGET_KEY = Symbol.for("movie-browser.chat-daily-budget");
const SEED_KEY = Symbol.for("movie-browser.chat-daily-budget-seed");

interface SeedState {
  promise: Promise<void> | null;
  done: boolean;
  failedAt: number;
}

function store(): Record<symbol, unknown> {
  return globalThis as unknown as Record<symbol, unknown>;
}

export function chatBudget(): DailySpendBudget {
  const existing = store()[BUDGET_KEY];
  if (existing instanceof DailySpendBudget) return existing;
  const created = new DailySpendBudget(CHAT_DAILY_USD_BUDGET);
  store()[BUDGET_KEY] = created;
  return created;
}

function seedState(): SeedState {
  const existing = store()[SEED_KEY] as SeedState | undefined;
  if (existing) return existing;
  const created: SeedState = { promise: null, done: false, failedAt: 0 };
  store()[SEED_KEY] = created;
  return created;
}

export function buildTodayChatSpendSql(): string {
  const excluded = NON_CHAT_QUERY_TYPES.map((t) => `'${t}'`).join(", ");
  return `
    SELECT sum(total_cost) AS usd
    FROM ai_usage
    WHERE timestamp >= toStartOfDay(now('UTC'))
      AND query_type NOT IN (${excluded})
  `;
}

async function fetchTodayChatSpend(): Promise<number> {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("timed out")), SEED_TIMEOUT_MS)
  );
  const rows = await Promise.race([query<{ usd: number | string | null }>(buildTodayChatSpendSql()), timeout]);
  const usd = Number(rows[0]?.usd ?? 0);
  return Number.isFinite(usd) ? usd : 0;
}

/**
 * Seeds today's spend from ClickHouse once per process. Never throws, and
 * waits at most SEED_TIMEOUT_MS.
 */
export async function ensureChatBudgetSeeded(
  fetchSpend: () => Promise<number> = fetchTodayChatSpend
): Promise<void> {
  const state = seedState();
  if (state.done) return;
  if (state.failedAt && Date.now() - state.failedAt < SEED_RETRY_MS) return;
  state.promise ??= fetchSpend()
    .then((usd) => {
      chatBudget().seedToday(usd);
      state.done = true;
      apiLogger.info({ event: "chat_budget_seeded", spentUsd: Number(usd.toFixed(4)) });
    })
    .catch((error: unknown) => {
      state.failedAt = Date.now();
      apiLogger.warn({
        event: "chat_budget_seed_failed",
        error: error instanceof Error ? error.message : String(error),
      });
    })
    .finally(() => {
      state.promise = null;
    });
  await state.promise;
}

/** Test hook: forget the seed state and today's spend. */
export function resetChatBudgetForTests(): void {
  delete store()[BUDGET_KEY];
  delete store()[SEED_KEY];
}
