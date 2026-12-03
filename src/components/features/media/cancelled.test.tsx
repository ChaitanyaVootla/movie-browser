import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { CancelledChip, CancelledLabel, __resetCancelledForTests } from "./cancelled";

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  __resetCancelledForTests();
  fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ "30": 2 }) });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CancelledChip", () => {
  it("is not in the server HTML and asks nothing there", () => {
    const html = renderToString(<CancelledChip seriesId={30} />);
    expect(html).toBe("");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks once for every card on screen, in canonical order", async () => {
    render(
      <div>
        <CancelledChip seriesId={30} />
        <CancelledChip seriesId={4} />
        <CancelledChip seriesId={30} />
        <CancelledChip seriesId={null} />
      </div>
    );
    await waitFor(() => expect(screen.getAllByTestId("cancelled-chip")).toHaveLength(2));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/series-status?ids=4,30");
    expect(screen.getAllByText("Cancelled after 2 seasons")[0]).toBeInTheDocument();
  });

  it("shows nothing for a series that was not cancelled, or when the lookup fails", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    const { container } = render(<CancelledChip seriesId={30} />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 0));
    expect(container.querySelector("[data-testid=cancelled-chip]")).toBeNull();
  });
});

describe("CancelledLabel", () => {
  it("names the seasons", () => {
    render(<CancelledLabel seasons={1} />);
    expect(screen.getByTestId("cancelled-label")).toHaveTextContent("Cancelled after 1 season");
  });
});
