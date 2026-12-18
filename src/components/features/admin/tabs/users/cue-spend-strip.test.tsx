import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CUE_SPEND_STRIP_ID, CueSpendCardView, CueSpendStripView, chatSharePct, formatSpend } from "./cue-spend-strip";
import type { CueSpendPeriodData } from "../../analytics-types";

afterEach(cleanup);

function period(p: CueSpendPeriodData["period"], chat: number, voice: number): CueSpendPeriodData {
  return {
    period: p,
    total: chat + voice,
    chat,
    voice,
    tts: voice / 2,
    stt: voice / 2,
    chatTurns: 1,
    ttsReplies: 1,
    sttSessions: 1,
  };
}

describe("formatSpend", () => {
  it("keeps tiny spend readable", () => {
    expect(formatSpend(0)).toBe("$0.00");
    expect(formatSpend(0.0004)).toBe("<$0.001");
    expect(formatSpend(0.0042)).toBe("$0.004");
    expect(formatSpend(0.5)).toBe("$0.50");
    expect(formatSpend(12.345)).toBe("$12.35");
    expect(formatSpend(1234.5)).toBe("$1,235");
    expect(formatSpend(Number.NaN)).toBe("$0.00");
  });
});

describe("chatSharePct", () => {
  it("splits the bar and handles no spend", () => {
    expect(chatSharePct(3, 1)).toBe(75);
    expect(chatSharePct(0, 2)).toBe(0);
    expect(chatSharePct(0, 0)).toBe(0);
  });
});

describe("CueSpendStripView", () => {
  it("shows the three periods with a chat/voice line each", () => {
    render(
      <CueSpendStripView
        isLoading={false}
        periods={[period("today", 0.02, 0.01), period("7d", 1, 0.5), period("30d", 4, 2)]}
      />
    );
    for (const label of ["Today", "7 days", "30 days"]) expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getByText("$1.50")).toBeTruthy();
    expect(screen.getByText("chat $4.00 · voice $2.00")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Chat $1.00, voice $0.50" })).toBeTruthy();
  });

  it("shows a dash per period when the data is unavailable", () => {
    render(<CueSpendStripView isLoading={false} periods={null} />);
    expect(screen.getAllByText("—")).toHaveLength(3);
    expect(screen.getByLabelText("Today: unavailable")).toBeTruthy();
  });
});

describe("CueSpendCardView — the AI cost card", () => {
  it("shows the rolling 30-day total and toggles the strip", () => {
    let toggled = 0;
    const { rerender } = render(
      <CueSpendCardView month={period("30d", 6.9, 0.74)} isLoading={false} open={false} onToggle={() => toggled++} />
    );
    const card = screen.getByTestId("ai-cost-card");
    expect(card.textContent).toContain("AI cost · 30 days");
    expect(card.textContent).toContain("$7.64");
    expect(card.getAttribute("aria-expanded")).toBe("false");
    expect(card.getAttribute("aria-controls")).toBe(CUE_SPEND_STRIP_ID);
    card.click();
    expect(toggled).toBe(1);
    rerender(<CueSpendCardView month={period("30d", 6.9, 0.74)} isLoading={false} open onToggle={() => {}} />);
    expect(screen.getByTestId("ai-cost-card").getAttribute("aria-expanded")).toBe("true");
  });

  it("shows a dash when spend is unavailable", () => {
    render(<CueSpendCardView month={null} isLoading={false} open={false} onToggle={() => {}} />);
    expect(screen.getByTestId("ai-cost-card").textContent).toContain("—");
  });
});
