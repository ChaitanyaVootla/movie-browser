import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { CueVoiceProvider, useCueVoice, type LatestReply } from "./cue-voice";
import { VoiceNotice, VoiceRepliesToggle, VoiceStage } from "./voice-controls";
import { ComposerActions } from "./composer-actions";
import type { MicFrame } from "./mic-stream";
import type { TranscriberHandlers } from "./live-transcriber";

const speak = vi.fn<(text: string, presetId?: string) => Promise<void>>();
const chime = vi.fn<(kind: "start" | "end") => number>(() => 0);
const duck = vi.fn<(on: boolean) => void>();
vi.mock("./robot-audio", () => {
  class FakeSpeaker {
    readonly subscribe = () => () => {};
    readonly isSpeaking = () => false;
    readonly getLevel = () => 0.5;
    readonly getProgress = () => 0.25;
    unlock() {}
    stop() {}
    speak(text: string, presetId?: string) {
      return speak(text, presetId);
    }
    chime(kind: "start" | "end") {
      return chime(kind);
    }
    duck(on: boolean) {
      duck(on);
    }
  }
  return { RobotSpeaker: FakeSpeaker };
});

const audio = vi.hoisted(() => ({
  supported: true,
  onFrame: null as null | ((frame: MicFrame) => void),
  transcribers: [] as Array<{ handlers: TranscriberHandlers; ended: boolean; pushed: number }>,
}));

vi.mock("./mic-stream", () => ({
  MicStream: class {
    deviceLabel = "Logi Brio";
    static supported() {
      return audio.supported;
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
    private rec: { handlers: TranscriberHandlers; ended: boolean; pushed: number };
    constructor(handlers: TranscriberHandlers) {
      this.rec = { handlers, ended: false, pushed: 0 };
      audio.transcribers.push(this.rec);
    }
    async open() {}
    push() {
      this.rec.pushed++;
    }
    end() {
      this.rec.ended = true;
    }
    cancel() {}
  },
}));

function frames(level: number, fromMs: number, toMs: number) {
  for (let t = fromMs; t <= toMs; t += 50) {
    act(() => audio.onFrame?.({ pcm: new Int16Array(800), level, at: t }));
  }
}

function setup(latestReply: LatestReply | null = null) {
  const onDictationStart = vi.fn();
  const onDictation = vi.fn();
  const onSendVoice = vi.fn();
  const tree = (reply: LatestReply | null) => (
    <CueVoiceProvider
      active
      latestReply={reply}
      onDictationStart={onDictationStart}
      onDictation={onDictation}
      onSendVoice={onSendVoice}
    >
      <VoiceStage tone="theme" />
      <ComposerActions tone="theme" hasText={false} onSend={() => {}} />
      <VoiceRepliesToggle tone="theme" />
      <VoiceNotice tone="theme" />
    </CueVoiceProvider>
  );
  const utils = render(tree(latestReply));
  return { onDictation, onSendVoice, rerender: (reply: LatestReply | null) => utils.rerender(tree(reply)) };
}

beforeEach(() => {
  chime.mockClear();
  duck.mockClear();
  speak.mockReset();
  speak.mockResolvedValue(undefined);
  window.localStorage.clear();
  audio.supported = true;
  audio.onFrame = null;
  audio.transcribers = [];
});

describe("Cue voice", () => {
  it("shows neither mic nor voice chat where the browser cannot record", () => {
    audio.supported = false;
    setup();
    expect(screen.queryByTestId("ai-voice-mic")).toBeNull();
    expect(screen.queryByTestId("ai-voice-live")).toBeNull();
    expect(screen.getByTestId("ai-voice-replies")).toBeTruthy();
  });

  it("dictation fills the text box live and never sends", async () => {
    const { onDictation, onSendVoice } = setup();
    fireEvent.click(screen.getByTestId("ai-voice-mic"));
    await waitFor(() => expect(audio.transcribers).toHaveLength(1));
    act(() => audio.transcribers[0].handlers.onText("something like", false));
    expect(onDictation).toHaveBeenLastCalledWith("something like");
    act(() => audio.transcribers[0].handlers.onDone("something like Heat"));
    expect(onDictation).toHaveBeenLastCalledWith("something like Heat");
    expect(onSendVoice).not.toHaveBeenCalled();
  });

  it("voice chat: speech opens a turn, a pause sends it, and the stage shows it", async () => {
    const { onSendVoice } = setup();
    fireEvent.click(screen.getByTestId("ai-voice-live"));
    await waitFor(() => expect(audio.onFrame).not.toBeNull());
    expect((await screen.findByTestId("ai-voice-stage")).textContent).toContain("Listening");

    frames(0.001, 0, 500); // silence: nothing opens
    expect(audio.transcribers).toHaveLength(0);
    frames(0.2, 550, 1500); // talking
    expect(audio.transcribers).toHaveLength(1);
    expect(audio.transcribers[0].pushed).toBeGreaterThan(5); // preroll + live frames
    act(() => audio.transcribers[0].handlers.onText("a dark thriller", false));
    expect(screen.getByTestId("ai-voice-stage").textContent).toContain("a dark thriller");

    frames(0.001, 1550, 2700); // the pause
    expect(audio.transcribers[0].ended).toBe(true);
    act(() => audio.transcribers[0].handlers.onDone("a dark thriller like Prisoners"));
    expect(onSendVoice).toHaveBeenCalledWith("a dark thriller like Prisoners");
    expect(screen.getByTestId("ai-voice-stage").textContent).toContain("Thinking");
  });

  it("chimes when voice chat starts, and ends it with a reason when left on with nobody talking", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout", "performance"] });
    try {
      setup();
      fireEvent.click(screen.getByTestId("ai-voice-live"));
      await act(async () => {});
      expect(chime).toHaveBeenCalledWith("start");
      expect(screen.getByTestId("ai-voice-stage")).toBeTruthy();

      act(() => vi.advanceTimersByTime(30_000)); // half a minute of quiet: still on
      expect(screen.getByTestId("ai-voice-stage")).toBeTruthy();

      act(() => vi.advanceTimersByTime(32_000));
      expect(screen.queryByTestId("ai-voice-stage")).toBeNull();
      expect(audio.onFrame).toBeNull(); // the mic is closed
      expect(chime).toHaveBeenCalledWith("end");
      expect(document.body.textContent).toContain("quiet minute");
    } finally {
      vi.useRealTimers();
    }
  });

  it("ends voice chat 10 s after the tab is hidden", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout", "performance"] });
    const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    try {
      setup();
      fireEvent.click(screen.getByTestId("ai-voice-live"));
      await act(async () => {});
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
        vi.advanceTimersByTime(10_500);
      });
      expect(screen.queryByTestId("ai-voice-stage")).toBeNull();
      expect(document.body.textContent).toContain("left the tab");
    } finally {
      visibility.mockRestore();
      vi.useRealTimers();
    }
  });

  it("speaks a new finished reply once, and never restored history", () => {
    window.localStorage.setItem("cue-voice-replies", "on");
    const { rerender } = setup({ id: "old", content: "Old reply.", done: true, live: false });
    expect(speak).not.toHaveBeenCalled();
    rerender({ id: "r1", content: "Try [MOVIE:949:Heat|1995] tonight.", done: false, live: true });
    expect(speak).not.toHaveBeenCalled(); // still streaming
    rerender({ id: "r1", content: "Try [MOVIE:949:Heat|1995] tonight.", done: true, live: true });
    rerender({ id: "r1", content: "Try [MOVIE:949:Heat|1995] tonight.", done: true, live: true });
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0][0]).toBe("Try Heat tonight.");
  });

  it("exposes Cue's output level and playback progress as stable getters", () => {
    const seen: Array<{ level: number; progress: number; getter: () => number }> = [];
    function Probe() {
      const voice = useCueVoice();
      if (voice) seen.push({ level: voice.getOutputLevel(), progress: voice.getSpeechProgress(), getter: voice.getOutputLevel });
      return null;
    }
    const { rerender } = render(
      <CueVoiceProvider active latestReply={null} onDictationStart={vi.fn()} onDictation={vi.fn()} onSendVoice={vi.fn()}>
        <Probe />
      </CueVoiceProvider>
    );
    rerender(
      <CueVoiceProvider active latestReply={null} onDictationStart={vi.fn()} onDictation={vi.fn()} onSendVoice={vi.fn()}>
        <Probe />
      </CueVoiceProvider>
    );
    expect(seen[0]).toMatchObject({ level: 0.5, progress: 0.25 });
    expect(seen[seen.length - 1].getter).toBe(seen[0].getter);
  });

  it("turning voice replies on does not read the reply already on screen", () => {
    setup({ id: "r1", content: "Already here.", done: true, live: true });
    fireEvent.click(screen.getByTestId("ai-voice-replies"));
    expect(speak).not.toHaveBeenCalled();
  });
});
