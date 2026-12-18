/**
 * The voice stage: mounted exactly once per surface (hero on an empty chat,
 * dock once messages exist), announces state changes through ONE status region
 * (never the transcript), and End leaves voice chat.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { CueVoiceProvider } from "./cue-voice";
import { VoiceStage } from "./voice-controls";
import { ComposerActions } from "./composer-actions";
import { ExpandedChat } from "../expanded-chat";
import type { MicFrame } from "./mic-stream";
import type { TranscriberHandlers } from "./live-transcriber";

vi.mock("@/hooks/use-analytics", () => ({ useAnalytics: () => ({ trackAIChatSubmit: vi.fn() }) }));

vi.mock("./robot-audio", () => {
  class FakeSpeaker {
    readonly subscribe = () => () => {};
    readonly isSpeaking = () => false;
    readonly getLevel = () => 0;
    readonly getProgress = () => 0;
    unlock() {}
    stop() {}
    speak() {
      return Promise.resolve();
    }
    chime() {
      return 0;
    }
    duck() {}
  }
  return { RobotSpeaker: FakeSpeaker };
});

const audio = vi.hoisted(() => ({
  onFrame: null as null | ((frame: MicFrame) => void),
  transcribers: [] as Array<{ handlers: TranscriberHandlers }>,
}));

vi.mock("./mic-stream", () => ({
  MicStream: class {
    deviceLabel = "";
    static supported() {
      return true;
    }
    async open(onFrame: (frame: MicFrame) => void) {
      audio.onFrame = onFrame;
    }
    close() {
      audio.onFrame = null;
    }
  },
}));

vi.mock("./live-transcriber", () => ({
  LiveTranscriber: class {
    constructor(handlers: TranscriberHandlers) {
      audio.transcribers.push({ handlers });
    }
    async open() {}
    push() {}
    end() {}
    cancel() {}
  },
}));

function Provider({ children }: { children: ReactNode }) {
  return (
    <CueVoiceProvider active latestReply={null} onDictationStart={vi.fn()} onDictation={vi.fn()} onSendVoice={vi.fn()}>
      {children}
    </CueVoiceProvider>
  );
}

beforeEach(() => {
  cleanup();
  audio.onFrame = null;
  audio.transcribers = [];
});

describe("VoiceStage", () => {
  it("renders nothing until voice chat starts, then exactly one stage", async () => {
    render(
      <Provider>
        <VoiceStage tone="dark" size="dock" />
        <ComposerActions tone="dark" hasText={false} onSend={() => {}} />
      </Provider>
    );
    expect(screen.queryByTestId("ai-voice-stage")).toBeNull();
    fireEvent.click(screen.getByTestId("ai-voice-live"));
    await screen.findByTestId("ai-voice-stage");
    expect(screen.getAllByTestId("ai-voice-stage")).toHaveLength(1);
  });

  it("announces state changes in one status region; the stage itself is not a live region", async () => {
    render(
      <Provider>
        <VoiceStage tone="theme" size="dock" />
        <ComposerActions tone="theme" hasText={false} onSend={() => {}} />
      </Provider>
    );
    fireEvent.click(screen.getByTestId("ai-voice-live"));
    const stage = await screen.findByTestId("ai-voice-stage");
    expect(stage.getAttribute("aria-live")).toBeNull();
    expect(screen.getByTestId("ai-voice-status").textContent).toBe("Listening");

    // Talking, then a pause: the transcript is sent and Cue is "Thinking".
    await waitFor(() => expect(audio.onFrame).not.toBeNull());
    for (let t = 0; t <= 600; t += 50) act(() => audio.onFrame?.({ pcm: new Int16Array(800), level: 0.2, at: t }));
    act(() => audio.transcribers[0].handlers.onText("a cosy mystery", false));
    expect(screen.getByTestId("ai-voice-status").textContent).toBe("Listening");
    expect(stage.textContent).toContain("a cosy mystery");
    act(() => audio.transcribers[0].handlers.onDone("a cosy mystery"));
    expect(screen.getByTestId("ai-voice-status").textContent).toBe("Thinking");
  });

  it("End leaves voice chat and says so", async () => {
    render(
      <Provider>
        <VoiceStage tone="dark" size="hero" />
        <ComposerActions tone="dark" hasText={false} onSend={() => {}} />
      </Provider>
    );
    fireEvent.click(screen.getByTestId("ai-voice-live"));
    fireEvent.click(await screen.findByTestId("ai-voice-end"));
    await waitFor(() => expect(screen.queryByTestId("ai-voice-stage")).toBeNull());
    expect(screen.getByRole("status").textContent).toBe("Voice chat ended");
    expect(audio.onFrame).toBeNull(); // the mic is closed
  });
});

describe("ExpandedChat stage slot", () => {
  const baseProps = {
    isLoading: false,
    input: "",
    onInputChange: () => {},
    onSend: () => {},
    onCollapse: () => {},
    onDismiss: () => {},
    onReset: () => {},
    pendingNavigation: null,
    onNavigate: () => {},
  };

  it("uses the hero on an empty chat and the dock once messages exist, never both", async () => {
    const { rerender } = render(
      <Provider>
        <ExpandedChat {...baseProps} messages={[]} />
      </Provider>
    );
    fireEvent.click(screen.getByTestId("ai-voice-live"));
    const hero = await screen.findByTestId("ai-voice-stage");
    expect(hero.getAttribute("data-size")).toBe("hero");
    expect(screen.getAllByTestId("ai-voice-stage")).toHaveLength(1);

    rerender(
      <Provider>
        <ExpandedChat {...baseProps} messages={[{ id: "u1", role: "user", content: "a cosy mystery" }]} />
      </Provider>
    );
    await waitFor(() => {
      const stages = screen.getAllByTestId("ai-voice-stage");
      expect(stages).toHaveLength(1);
      expect(stages[0].getAttribute("data-size")).toBe("dock");
    });
  });
});
