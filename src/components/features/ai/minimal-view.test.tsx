import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MinimalView } from "./minimal-view";

vi.mock("@/hooks/use-analytics", () => ({ useAnalytics: () => ({ trackAIChatSubmit: vi.fn() }) }));

function renderWith(content: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MinimalView
        messages={[
          { id: "u1", role: "user", content: "Just give me the link." },
          { id: "a1", role: "assistant", content },
        ]}
        isLoading={false}
        input=""
        onInputChange={() => {}}
        onSend={() => {}}
        onExpand={() => {}}
        onDismiss={() => {}}
        onReset={() => {}}
        prompts={[]}
        featuredPrompt={null}
        onPromptClick={() => {}}
        pendingNavigation={null}
        onNavigate={() => {}}
      />
    </QueryClientProvider>
  );
}

describe("MinimalView — the compact panel", () => {
  it("shows a link Cue cites as a clickable chip (Dec 2026: it showed only 'Here you go:')", () => {
    renderWith("Here you go: [SOURCE:https://cinephilecorner.com/reviews/mayday-movie-review|Cinephile Corner]");
    expect(screen.getByTestId("ai-response-text").textContent).toBe("Here you go:");
    const link = screen.getByRole("link", { name: /Cinephile Corner/ });
    expect(link.getAttribute("href")).toBe("https://cinephilecorner.com/reviews/mayday-movie-review");
    expect(link.getAttribute("target")).toBe("_blank");
  });
});
