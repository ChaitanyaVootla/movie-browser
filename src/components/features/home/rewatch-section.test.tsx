import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import type { RewatchPick } from "@/lib/rewatch/select";

const session = { status: "unauthenticated" as "authenticated" | "unauthenticated" | "loading" };
vi.mock("@/hooks/use-safe-session", () => ({ useSafeSession: () => ({ status: session.status, data: null }) }));
vi.mock("@/hooks/use-analytics", () => ({ useAnalytics: () => ({ trackAction: vi.fn() }) }));
vi.mock("@/components/features/layout/nav-pending", () => ({ CardPendingOverlay: () => null }));
const getRewatchPicks = vi.fn();
vi.mock("@/server/actions/rewatch", () => ({
  getRewatchPicks: (...a: unknown[]) => getRewatchPicks(...a),
}));

const { RewatchSection, REWATCH_GEO_WAIT_MS } = await import("./rewatch-section");
const { useUserStore } = await import("@/stores/user");

const pick = (id: number, over: Partial<RewatchPick> = {}): RewatchPick => ({
  id,
  title: `Film ${id}`,
  backdropPath: "/b.jpg",
  posterPath: "/p.jpg",
  reason: "You gave it 5 stars in 2023",
  reasonKind: "score",
  provider: null,
  ...over,
});

function setStore(watched: number[], hydrated = true) {
  useUserStore.setState({ watchedMovies: new Set(watched), isHydrated: hydrated, countryOverride: "IN" });
}

beforeEach(() => {
  session.status = "unauthenticated";
  getRewatchPicks.mockReset();
  setStore([]);
});

describe("RewatchSection", () => {
  it("renders nothing for a guest and never calls the action", () => {
    setStore([1, 2, 3, 4]);
    const { container } = render(<RewatchSection />);
    expect(container.innerHTML).toBe("");
    expect(getRewatchPicks).not.toHaveBeenCalled();
  });

  it("renders nothing and skips the request with too little history", () => {
    session.status = "authenticated";
    setStore([1, 2]);
    const { container } = render(<RewatchSection />);
    expect(container.innerHTML).toBe("");
    expect(getRewatchPicks).not.toHaveBeenCalled();
  });

  it("waits for the user store to hydrate", () => {
    session.status = "authenticated";
    setStore([1, 2, 3, 4], false);
    render(<RewatchSection />);
    expect(getRewatchPicks).not.toHaveBeenCalled();
  });

  it("renders nothing in the server HTML, even for a signed-in viewer", () => {
    session.status = "authenticated";
    setStore([1, 2, 3, 4]);
    expect(renderToString(<RewatchSection />)).toBe("");
  });

  it("renders nothing when the action returns no picks", async () => {
    session.status = "authenticated";
    setStore([1, 2, 3, 4]);
    getRewatchPicks.mockResolvedValue([]);
    const { container } = render(<RewatchSection />);
    await waitFor(() => expect(getRewatchPicks).toHaveBeenCalledTimes(1));
    expect(container.innerHTML).toBe("");
  });

  it("renders nothing when the action fails", async () => {
    session.status = "authenticated";
    setStore([1, 2, 3, 4]);
    getRewatchPicks.mockRejectedValue(new Error("boom"));
    const { container } = render(<RewatchSection />);
    await waitFor(() => expect(getRewatchPicks).toHaveBeenCalledTimes(1));
    expect(container.innerHTML).toBe("");
  });

  it("renders the row with one reason per card", async () => {
    session.status = "authenticated";
    setStore([1, 2, 3, 4]);
    getRewatchPicks.mockResolvedValue([
      pick(1, { title: "Dune: Part Two", reason: "Before Dune: Part Three, out Dec 15", reasonKind: "sequel" }),
      pick(2, { provider: "Netflix" }),
      pick(3, { provider: "Prime Video", providerLogo: "/pv.jpg" }),
    ]);
    render(<RewatchSection />);
    expect(await screen.findByText("Watch again")).toBeTruthy();
    expect(screen.getByText("Before Dune: Part Three, out Dec 15")).toBeTruthy();
    // No logo known: the name as a chip. A logo: the service's icon, named for assistive tech.
    expect(screen.getByText("On Netflix")).toBeTruthy();
    const logo = screen.getByAltText("On Prime Video") as HTMLImageElement;
    expect(logo.src).toContain("/w92/pv.jpg");
    expect(screen.queryByText("On Prime Video")).toBeNull();
    expect(screen.getAllByRole("link")).toHaveLength(3);
    const call = getRewatchPicks.mock.calls[0]?.[0] as { today: string; country: string | null };
    expect(call.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(call.country).toBe("IN");
  });

  it("waits briefly for the viewer's country, then asks with the default one", async () => {
    session.status = "authenticated";
    setStore([1, 2, 3, 4]);
    useUserStore.setState({ countryOverride: null });
    getRewatchPicks.mockResolvedValue([pick(1), pick(2), pick(3)]);
    vi.useFakeTimers();
    try {
      render(<RewatchSection />);
      expect(getRewatchPicks).not.toHaveBeenCalled();
      // act: React's re-render after the timer is scheduled outside the fake clock
      await act(async () => {
        await vi.advanceTimersByTimeAsync(REWATCH_GEO_WAIT_MS);
      });
      const call = getRewatchPicks.mock.calls[0]?.[0] as { country: string | null };
      expect(call.country).toBe("IN");
    } finally {
      vi.useRealTimers();
    }
  });

  it("asks as soon as the country arrives, without waiting out the timer", async () => {
    session.status = "authenticated";
    setStore([1, 2, 3, 4]);
    useUserStore.setState({ countryOverride: null });
    getRewatchPicks.mockResolvedValue([pick(1), pick(2), pick(3)]);
    render(<RewatchSection />);
    expect(getRewatchPicks).not.toHaveBeenCalled();
    act(() => useUserStore.setState({ countryOverride: "US" }));
    await waitFor(() => expect(getRewatchPicks).toHaveBeenCalled());
    expect((getRewatchPicks.mock.calls[0]?.[0] as { country: string }).country).toBe("US");
  });
});
