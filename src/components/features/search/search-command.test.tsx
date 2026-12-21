import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SearchCommand } from "./search-command";

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.mock("@/hooks/use-history-dismiss", () => ({
  useHistoryDismiss: () => {},
  navigateFromOverlay: navigate,
}));
vi.mock("@/hooks/use-analytics", () => {
  const analytics = { trackAction: vi.fn(), trackSearch: vi.fn() };
  return { useAnalytics: () => analytics };
});
vi.mock("@/server/actions/search", () => ({ quickSearch: async () => ({ results: [] }) }));
vi.mock("@/server/actions/autocomplete", () => ({
  getAutocompleteSuggestions: async () => ({ suggestions: [] }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("keeps Enter on an empty search separate from asking Cue", async () => {
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  const original = Object.getOwnPropertyDescriptor(Element.prototype, "scrollIntoView");
  Object.defineProperty(Element.prototype, "scrollIntoView", { configurable: true, value: vi.fn() });
  const cue = vi.fn();
  window.addEventListener("ai-chat-trigger", cue);
  try {
    render(<SearchCommand open onOpenChange={vi.fn()} />);
    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "qzxzzz" } });
    const ask = await screen.findByRole("button", { name: /Ask Cue about/ });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(navigate).toHaveBeenCalledWith(expect.anything(), "/search?q=qzxzzz");
    expect(cue).not.toHaveBeenCalled();
    fireEvent.keyDown(ask, { key: "Enter" });
    fireEvent.click(ask);
    expect(cue).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledOnce();
  } finally {
    window.removeEventListener("ai-chat-trigger", cue);
    if (original) Object.defineProperty(Element.prototype, "scrollIntoView", original);
    else Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  }
});
