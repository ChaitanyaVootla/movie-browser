import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { SITE_URL } from "@/lib/constants";
import { MediaActions } from "./media-actions";

const { trackShareClick } = vi.hoisted(() => ({ trackShareClick: vi.fn() }));
vi.mock("@/hooks/use-analytics", () => ({ useAnalytics: () => ({ trackShareClick }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("./title-actions/title-actions", () => ({
  TitleActions: ({ trailing }: { trailing: ReactNode }) => <>{trailing}</>,
}));

const url = `${SITE_URL}/movie/42/the-answer`;
const writeText = vi.fn();

function clickShare(share?: typeof navigator.share) {
  vi.stubGlobal("navigator", { share, clipboard: { writeText } });
  render(<MediaActions itemId={42} mediaType="movie" title="The Answer" />);
  fireEvent.click(screen.getByRole("button", { name: "Share" }));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("title sharing", () => {
  it("shares the canonical link natively without copying", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    clickShare(share);
    await waitFor(() =>
      expect(trackShareClick).toHaveBeenCalledWith(42, "movie", "native_share", "The Answer")
    );
    expect(share).toHaveBeenCalledWith({ title: "The Answer", url });
    expect(writeText).not.toHaveBeenCalled();
  });

  it("leaves the clipboard alone when the share sheet is dismissed", async () => {
    clickShare(vi.fn().mockRejectedValue(new DOMException("Cancelled", "AbortError")));
    await Promise.resolve();
    expect(writeText).not.toHaveBeenCalled();
    expect(trackShareClick).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("copies the link and confirms when native sharing fails", async () => {
    clickShare(vi.fn().mockRejectedValue(new DOMException("Blocked", "NotAllowedError")));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Link copied"));
    expect(writeText).toHaveBeenCalledWith(url);
    expect(trackShareClick).toHaveBeenCalledWith(42, "movie", "clipboard", "The Answer");
  });

  it("reports a blocked clipboard without tracking a successful share", async () => {
    writeText.mockRejectedValueOnce(new Error("Denied"));
    clickShare();
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
    expect(trackShareClick).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });
});
