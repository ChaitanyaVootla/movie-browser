/**
 * The release pills on ISR-cached pages. What is pinned here is the caching
 * rule, which typecheck and lint cannot see:
 *
 * - the SERVER HTML is worded for the day the server rendered it (`ssrDay`),
 *   whatever the clock says, so the hydration render prints the same text;
 * - once mounted, the viewer's own day decides, so a page that sat in the
 *   cache past the release date corrects itself.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InTheatersPill, ReleaseDateChip, UnreleasedPill, useReleaseInfo } from "./release-pills";
import { useUserStore } from "@/stores/user";

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

beforeEach(() => {
  vi.useFakeTimers();
  useUserStore.setState({ countryOverride: null });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("UnreleasedPill", () => {
  it("says when a film comes out, where the ratings would be", () => {
    vi.setSystemTime(at(2026, 12, 3));
    render(<UnreleasedPill mediaType="movie" date="2026-12-16" />);
    const pill = screen.getByTestId("unreleased-pill");
    expect(pill.textContent).toBe("Coming Dec 16");
    expect(pill.getAttribute("title")).toBe("Releases December 16, 2026");
  });

  it("uses a series' own word, and the year when it is not this year", () => {
    vi.setSystemTime(at(2026, 12, 3));
    render(<UnreleasedPill mediaType="series" date="2027-01-09" />);
    expect(screen.getByTestId("unreleased-pill").textContent).toBe("Premieres Jan 9, 2027");
  });

  it("says 'Not released yet' when TMDB has no date but the film is still in production", () => {
    vi.setSystemTime(at(2026, 12, 3));
    render(<UnreleasedPill mediaType="movie" date="" status="Post Production" />);
    expect(screen.getByTestId("unreleased-pill").textContent).toBe("Not released yet");
  });

  it("renders nothing for a film that is out, or one we know nothing about", () => {
    vi.setSystemTime(at(2026, 12, 3));
    const { container } = render(
      <>
        <UnreleasedPill mediaType="movie" date="1999-03-31" status="Released" />
        <UnreleasedPill mediaType="movie" date="2026-12-03" />
        <UnreleasedPill mediaType="movie" date="" />
      </>
    );
    expect(container.innerHTML).toBe("");
  });

  it("server HTML follows the server's render day, not the clock", () => {
    // The clock is past the release date, as when cached HTML is replayed; the
    // server snapshot must still print what the server rendered on Dec 3.
    vi.setSystemTime(at(2026, 12, 20));
    const html = renderToString(
      <UnreleasedPill mediaType="movie" date="2026-12-16" ssrDay="2026-12-03" />
    );
    expect(html).toContain("Coming Dec 16");
  });

  it("server HTML with no render day claims nothing", () => {
    vi.setSystemTime(at(2026, 12, 3));
    expect(renderToString(<UnreleasedPill mediaType="movie" date="2026-12-16" />)).toBe("");
  });

  it("a stale cached page corrects itself once mounted", () => {
    // Rendered on the server on Dec 3 ("Coming Dec 16"), opened on Dec 20.
    vi.setSystemTime(at(2026, 12, 20));
    const { container } = render(
      <UnreleasedPill mediaType="movie" date="2026-12-16" ssrDay="2026-12-03" />
    );
    expect(container.innerHTML).toBe("");
  });
});

describe("InTheatersPill", () => {
  it("shows for a recent film with no way to watch it at home", () => {
    vi.setSystemTime(at(2026, 12, 3));
    render(
      <InTheatersPill
        date="2026-11-20"
        status="Released"
        releaseTypes={[3]}
        hasWatchOptions={false}
      />
    );
    expect(screen.getByTestId("in-theaters-pill").textContent).toBe("In theaters");
  });

  it("does not show for an old film, an unreleased one, a streaming-only release, or one with watch options", () => {
    vi.setSystemTime(at(2026, 12, 3));
    const { container } = render(
      <>
        <InTheatersPill date="1999-03-31" status="Released" hasWatchOptions={false} />
        <InTheatersPill date="2026-12-16" status="Post Production" hasWatchOptions={false} />
        <InTheatersPill
          date="2026-11-20"
          status="Released"
          releaseTypes={[4]}
          hasWatchOptions={false}
        />
        <InTheatersPill
          date="2026-11-20"
          releaseTypes={[3, 4]}
          homeReleaseDate="2026-12-01"
          hasWatchOptions={false}
        />
        <InTheatersPill date="2026-11-20" status="Released" hasWatchOptions />
        <InTheatersPill date="" hasWatchOptions={false} />
      </>
    );
    expect(container.innerHTML).toBe("");
  });

  it("stops showing once the window has passed, even if the cached HTML had it", () => {
    vi.setSystemTime(at(2027, 2, 1));
    const pill = <InTheatersPill date="2026-11-20" ssrDay="2026-12-03" hasWatchOptions={false} />;
    const { container } = render(pill);
    expect(container.innerHTML).toBe("");
    // …while the HTML the server sent on Dec 3 did say it.
    expect(renderToString(pill)).toContain("In theaters");
  });

  it("a JustWatch cinema listing counts only in the viewer's own country", () => {
    vi.setSystemTime(at(2026, 12, 3));
    // 50 days old and streaming somewhere: only the listing can justify the pill.
    const pill = (
      <InTheatersPill date="2026-10-14" hasWatchOptions cinemaCountries={["CA", "US"]} />
    );

    // Server HTML is rendered for India: not listed there.
    expect(renderToString(pill)).toBe("");

    // A viewer in Canada (geo-detected override) sees it after mount.
    useUserStore.setState({ countryOverride: "CA" });
    const { container, unmount } = render(pill);
    expect(screen.getByTestId("in-theaters-pill").textContent).toBe("In theaters");
    // …and the server snapshot ignores the stored country, so hydration matches.
    expect(renderToString(pill)).toBe("");
    unmount();

    // A viewer in Germany does not.
    useUserStore.setState({ countryOverride: "DE" });
    render(pill);
    expect(container.innerHTML).toBe("");
    expect(screen.queryByTestId("in-theaters-pill")).toBeNull();
  });
});

describe("useReleaseInfo", () => {
  function Probe(props: Parameters<typeof useReleaseInfo>[0]) {
    const info = useReleaseInfo(props);
    return <span data-testid="probe">{`${info.phase}|${info.inTheaters}`}</span>;
  }

  it("never claims 'in theaters' when the caller has no watch data", () => {
    vi.setSystemTime(at(2026, 12, 3));
    render(<Probe mediaType="movie" date="2026-11-20" />);
    expect(screen.getByTestId("probe").textContent).toBe("released|false");
  });
});

describe("ReleaseDateChip", () => {
  it("shows the short date and reads the full phrase to assistive tech", () => {
    render(<ReleaseDateChip label="Dec 16" phrase="Releases December 16, 2026" />);
    const chip = screen.getByTestId("release-date-chip");
    expect(chip.textContent).toBe("Releases December 16, 2026Dec 16");
    expect(chip.querySelector(".sr-only")?.textContent).toBe("Releases December 16, 2026");
    expect(chip.querySelector("[aria-hidden='true']:not(svg)")?.textContent).toBe("Dec 16");
  });
});
