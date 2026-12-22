import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { quickSearch } from "@/server/actions/search";
import { getAutocompleteSuggestions } from "@/server/actions/autocomplete";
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
vi.mock("@/server/actions/search", () => ({ quickSearch: vi.fn(async () => ({ results: [] })) }));
vi.mock("@/server/actions/autocomplete", () => ({
  getAutocompleteSuggestions: vi.fn(async () => ({ suggestions: [] })),
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  const original = Object.getOwnPropertyDescriptor(Element.prototype, "scrollIntoView");
  Object.defineProperty(Element.prototype, "scrollIntoView", { configurable: true, value: vi.fn() });
  return () => {
    if (original) Object.defineProperty(Element.prototype, "scrollIntoView", original);
    else Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  };
});

it("drops pending searches on close and does not replay them on reopening", async () => {
  vi.useFakeTimers();
  const dialog = (open: boolean) => <SearchCommand open={open} onOpenChange={vi.fn()} />;
  const { rerender } = render(dialog(true));
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "Dune" } });
  rerender(dialog(false));
  await act(() => vi.advanceTimersByTimeAsync(350));
  rerender(dialog(true));
  await act(() => vi.advanceTimersByTimeAsync(300));
  expect(quickSearch).not.toHaveBeenCalled();
  expect(getAutocompleteSuggestions).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "Up" } });
  await act(() => vi.advanceTimersByTimeAsync(300));
  expect(quickSearch).toHaveBeenCalledWith("Up");
  expect(getAutocompleteSuggestions).toHaveBeenCalledWith("Up");
});

it("keeps Enter on an empty search separate from asking Cue", async () => {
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
  }
});
