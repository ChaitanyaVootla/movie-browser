/**
 * The idle Cue bubble.
 *
 * - The main area is a native <button>. Pressing Enter on it must open the chat
 *   ONCE. It used to also handle Enter/Space in onKeyDown, on top of the click
 *   the browser synthesises for a button, so a single keypress opened the chat
 *   twice and tracked ai_chat_open twice.
 * - The waveform segment opens the chat AND starts voice chat in the same click
 *   (the mic prompt and the audio unlock need the user gesture).
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const trackAIChatOpen = vi.fn();
vi.mock("@/hooks/use-analytics", () => ({ useAnalytics: () => ({ trackAIChatOpen }) }));

const voice = vi.hoisted(() => ({ micSupported: false, startLive: vi.fn() }));
vi.mock("./voice/cue-voice", () => ({ useCueVoice: () => voice }));

import { IdleCircle } from "./idle-circle";

afterEach(() => {
  cleanup();
  trackAIChatOpen.mockClear();
  voice.startLive.mockClear();
  voice.micSupported = false;
});

describe("IdleCircle keyboard activation", () => {
  it("Enter opens the chat exactly once", () => {
    const onExpand = vi.fn();
    render(<IdleCircle onExpand={onExpand} showPrompt={false} prompt={null} hasActiveConversation={false} />);
    const trigger = screen.getByTestId("ai-assistant-trigger");

    // What a browser does for Enter on a focused <button>: keydown, then the
    // synthesised click (happy-dom does not synthesise it, so fire it here).
    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.click(trigger, { detail: 0 });

    expect(onExpand).toHaveBeenCalledTimes(1);
    expect(trackAIChatOpen).toHaveBeenCalledTimes(1);
  });
});

describe("IdleCircle states", () => {
  it("is always labelled, and has no talk button without a mic", () => {
    render(<IdleCircle onExpand={vi.fn()} onExpandVoice={vi.fn()} showPrompt={false} prompt={null} />);
    expect(screen.getByTestId("ai-assistant-trigger").textContent).toContain("Ask Cue");
    expect(screen.queryByLabelText("Talk to Cue")).toBeNull();
  });

  it("the waveform opens the chat and starts voice chat in one click", () => {
    voice.micSupported = true;
    const onExpand = vi.fn();
    const onExpandVoice = vi.fn();
    render(<IdleCircle onExpand={onExpand} onExpandVoice={onExpandVoice} showPrompt={false} prompt={null} />);
    fireEvent.click(screen.getByLabelText("Talk to Cue"));
    expect(onExpandVoice).toHaveBeenCalledTimes(1);
    expect(voice.startLive).toHaveBeenCalledTimes(1);
    expect(onExpand).not.toHaveBeenCalled();
    expect(trackAIChatOpen).toHaveBeenCalledTimes(1);
  });

  it("awake: clicking sends the suggestion along, as before", () => {
    const onExpand = vi.fn();
    const prompt = { text: "Trending", message: "What's trending right now?" };
    render(<IdleCircle onExpand={onExpand} showPrompt prompt={prompt} />);
    expect(screen.getByTestId("ai-assistant-trigger").textContent).toContain("What's trending right now?");
    fireEvent.click(screen.getByTestId("ai-assistant-trigger"));
    expect(onExpand).toHaveBeenCalledWith(prompt);
  });

  it("with a conversation shows the last question instead of a dot, and never the suggestion", () => {
    const onExpand = vi.fn();
    render(
      <IdleCircle
        onExpand={onExpand}
        showPrompt
        prompt={{ text: "Trending", message: "What's trending right now?" }}
        hasActiveConversation
        lastQuestion="one movie like Moana"
      />
    );
    const trigger = screen.getByTestId("ai-assistant-trigger");
    expect(trigger.textContent).toContain("“one movie like Moana”");
    expect(trigger.textContent).not.toContain("What's trending");
    fireEvent.click(trigger);
    expect(onExpand).toHaveBeenCalledWith(undefined);
  });
});
