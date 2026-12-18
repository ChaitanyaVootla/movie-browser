import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DailySpendBudget,
  buildTodayChatSpendSql,
  chatBudget,
  ensureChatBudgetSeeded,
  resetChatBudgetForTests,
  secondsUntilUtcMidnight,
} from "./chat-budget";

vi.mock("@/lib/analytics/client", () => ({ query: vi.fn() }));

describe("DailySpendBudget", () => {
  it("is exhausted once the day's spend reaches the limit", () => {
    const budget = new DailySpendBudget(5, () => new Date("2026-12-18T10:00:00Z"));
    budget.record(4.99);
    expect(budget.isExhausted()).toBe(false);
    budget.record(0.02);
    expect(budget.isExhausted()).toBe(true);
  });

  it("starts over at UTC midnight", () => {
    let now = new Date("2026-12-18T23:59:00Z");
    const budget = new DailySpendBudget(5, () => now);
    budget.record(6);
    expect(budget.isExhausted()).toBe(true);
    now = new Date("2026-12-19T00:00:01Z");
    expect(budget.isExhausted()).toBe(false);
    expect(budget.spentToday()).toBe(0);
  });

  it("ignores zero, negative and non-finite costs", () => {
    const budget = new DailySpendBudget(1, () => new Date("2026-12-18T10:00:00Z"));
    budget.record(0);
    budget.record(-3);
    budget.record(Number.NaN);
    budget.record(Number.POSITIVE_INFINITY);
    expect(budget.spentToday()).toBe(0);
  });

  it("a seed keeps the larger total, so turns are not counted twice", () => {
    const budget = new DailySpendBudget(5, () => new Date("2026-12-18T10:00:00Z"));
    budget.record(0.5);
    budget.seedToday(2);
    expect(budget.spentToday()).toBe(2);
    budget.seedToday(1);
    expect(budget.spentToday()).toBe(2);
  });

  it("a zero limit refuses everything", () => {
    expect(new DailySpendBudget(0).isExhausted()).toBe(true);
  });
});

describe("secondsUntilUtcMidnight", () => {
  it("counts to the next UTC midnight", () => {
    expect(secondsUntilUtcMidnight(new Date("2026-12-18T23:00:00Z"))).toBe(3600);
    expect(secondsUntilUtcMidnight(new Date("2026-12-18T00:00:00Z"))).toBe(86_400);
  });
});

describe("buildTodayChatSpendSql", () => {
  it("sums today's chat rows only", () => {
    const sql = buildTodayChatSpendSql();
    expect(sql).toContain("sum(total_cost)");
    expect(sql).toContain("toStartOfDay(now('UTC'))");
    expect(sql).toContain("'progressive_enrichment'");
    expect(sql).toContain("'search_llm_parsing'");
  });
});

describe("ensureChatBudgetSeeded", () => {
  afterEach(() => resetChatBudgetForTests());

  it("seeds today's spend once per process", async () => {
    const fetchSpend = vi.fn().mockResolvedValue(4.2);
    await ensureChatBudgetSeeded(fetchSpend);
    await ensureChatBudgetSeeded(fetchSpend);
    expect(fetchSpend).toHaveBeenCalledTimes(1);
    expect(chatBudget().spentToday()).toBeCloseTo(4.2);
  });

  it("concurrent first requests share one seed query", async () => {
    const fetchSpend = vi.fn().mockResolvedValue(1);
    await Promise.all([ensureChatBudgetSeeded(fetchSpend), ensureChatBudgetSeeded(fetchSpend)]);
    expect(fetchSpend).toHaveBeenCalledTimes(1);
  });

  it("fails open when ClickHouse cannot answer, and does not retry on every request", async () => {
    const fetchSpend = vi.fn().mockRejectedValue(new Error("down"));
    await expect(ensureChatBudgetSeeded(fetchSpend)).resolves.toBeUndefined();
    await ensureChatBudgetSeeded(fetchSpend);
    expect(fetchSpend).toHaveBeenCalledTimes(1);
    expect(chatBudget().isExhausted()).toBe(false);
  });
});
