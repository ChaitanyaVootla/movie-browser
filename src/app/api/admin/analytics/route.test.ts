/**
 * `type=cue_spend`: the Users-tab spend strip's one request. Admin-gated like
 * every other type, and a ClickHouse failure must come back as a 200 with
 * `summary: null` (the strip shows dashes) rather than a 500.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const requireAdmin = vi.fn();
const getCueSpendSummary = vi.fn();

vi.mock("@/lib/auth", () => ({ requireAdmin: () => requireAdmin() }));
vi.mock("@/lib/analytics", () => ({ getCueSpendSummary: () => getCueSpendSummary() }));
vi.mock("@/lib/logger", () => ({ adminApiLogger: { warn: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/cache-service", () => ({ getCacheStats: vi.fn(), getCacheSizeStats: vi.fn() }));
vi.mock("@/lib/system-metrics", () => ({ getSystemMetrics: vi.fn(), getSystemHealth: vi.fn() }));

import { NextRequest } from "next/server";
import { GET } from "./route";

function request(type: string): NextRequest {
  return new NextRequest(`http://localhost:3002/api/admin/analytics?type=${type}`);
}

const SUMMARY = {
  periods: [
    { period: "today", total: 0.1, chat: 0.08, voice: 0.02, tts: 0.01, stt: 0.01, chatTurns: 4, ttsReplies: 2, sttSessions: 2 },
  ],
};

describe("GET /api/admin/analytics?type=cue_spend", () => {
  beforeEach(() => {
    requireAdmin.mockReset().mockResolvedValue({ user: { id: "1", role: "admin" } });
    getCueSpendSummary.mockReset();
  });

  it("refuses a non-admin before touching ClickHouse", async () => {
    requireAdmin.mockRejectedValue(new Error("Admin access required"));
    const res = await GET(request("cue_spend"));
    expect(res.status).toBe(401);
    expect(getCueSpendSummary).not.toHaveBeenCalled();
  });

  it("returns the summary, privately cached for a minute", async () => {
    getCueSpendSummary.mockResolvedValue(SUMMARY);
    const res = await GET(request("cue_spend"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, max-age=60");
    expect(await res.json()).toEqual({ summary: SUMMARY });
  });

  it("answers summary: null when ClickHouse is down", async () => {
    getCueSpendSummary.mockRejectedValue(new Error("ClickHouse not configured"));
    const res = await GET(request("cue_spend"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ summary: null });
  });
});
