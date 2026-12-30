import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CDN_IMAGE_BASE, TMDB_IMAGE_BASE } from "@/lib/constants";
import { HeroLogoShell } from "./hero-logo-shell";
import { HeroMediaProvider, HeroMediaUpdater } from "./hero-media-context";

/**
 * Fallback chain of the hero logo: our CDN logo → TMDB logo → the title as text.
 * Never a broken image with raw alt text (prod bug, /movie/1716222/paket-santet:
 * the CDN logo 403'd before hydration, onError never fired, and the broken <img>
 * stayed up with the title as its alt).
 */

const CDN_LOGO = `${CDN_IMAGE_BASE}/movie/1716222/logo.webp`;
const TMDB_PATH = "/abc.png";
const TMDB_LOGO = `${TMDB_IMAGE_BASE}/w500${TMDB_PATH}`;

const proto = HTMLImageElement.prototype;
const original = {
  complete: Object.getOwnPropertyDescriptor(proto, "complete"),
  naturalWidth: Object.getOwnPropertyDescriptor(proto, "naturalWidth"),
};

/** Make every <img> whose src matches `failed` look like it already errored. */
function stubAlreadyFailed(failed: (src: string) => boolean) {
  Object.defineProperty(proto, "complete", {
    configurable: true,
    get(this: HTMLImageElement) {
      return failed(this.getAttribute("src") ?? "");
    },
  });
  Object.defineProperty(proto, "naturalWidth", { configurable: true, get: () => 0 });
}

afterEach(() => {
  if (original.complete) Object.defineProperty(proto, "complete", original.complete);
  if (original.naturalWidth) Object.defineProperty(proto, "naturalWidth", original.naturalWidth);
});

describe("HeroLogoShell fallback chain", () => {
  it("renders the CDN logo first", () => {
    render(<HeroLogoShell mediaId={1716222} mediaType="movie" fallbackText="Paket Santet" />);
    expect(screen.getByRole("img").getAttribute("src")).toBe(CDN_LOGO);
  });

  it("CDN error after mount → TMDB logo → title text", () => {
    render(
      <HeroLogoShell
        mediaId={1716222}
        mediaType="movie"
        fallbackText="Paket Santet"
        tmdbLogoPath={TMDB_PATH}
      />
    );
    fireEvent.error(screen.getByRole("img"));
    expect(screen.getByRole("img").getAttribute("src")).toBe(TMDB_LOGO);
    fireEvent.error(screen.getByRole("img"));
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByTestId("hero-logo").textContent).toBe("Paket Santet");
  });

  it("CDN failed BEFORE mount (no error event) → title text, no broken image", () => {
    stubAlreadyFailed((src) => src.startsWith(CDN_IMAGE_BASE));
    render(<HeroLogoShell mediaId={1716222} mediaType="movie" fallbackText="Paket Santet" />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByTestId("hero-logo").tagName).toBe("P");
    expect(screen.getByTestId("hero-logo").textContent).toBe("Paket Santet");
  });

  it("CDN failed BEFORE mount → TMDB logo when one exists", () => {
    stubAlreadyFailed((src) => src.startsWith(CDN_IMAGE_BASE));
    render(
      <HeroLogoShell
        mediaId={1716222}
        mediaType="movie"
        fallbackText="Paket Santet"
        tmdbLogoPath={TMDB_PATH}
      />
    );
    expect(screen.getByRole("img").getAttribute("src")).toBe(TMDB_LOGO);
  });

  it("CDN and TMDB both already failed → title text", () => {
    stubAlreadyFailed(() => true);
    render(
      <HeroLogoShell
        mediaId={1716222}
        mediaType="movie"
        fallbackText="Paket Santet"
        tmdbLogoPath={TMDB_PATH}
      />
    );
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByTestId("hero-logo").textContent).toBe("Paket Santet");
  });

  it("detail-page shape: failed before mount, title arrives later via context → text", () => {
    stubAlreadyFailed((src) => src.startsWith(CDN_IMAGE_BASE));
    const { rerender } = render(
      <HeroMediaProvider>
        <HeroLogoShell mediaId={1716222} mediaType="movie" />
      </HeroMediaProvider>
    );
    // Waiting for the streamed hero data: skeleton, not a broken image.
    expect(screen.queryByRole("img")).toBeNull();

    act(() => {
      rerender(
        <HeroMediaProvider>
          <HeroLogoShell mediaId={1716222} mediaType="movie" />
          <HeroMediaUpdater tmdbBackdropPath={null} tmdbLogoPath={undefined} title="Paket Santet" />
        </HeroMediaProvider>
      );
    });
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByTestId("hero-logo").textContent).toBe("Paket Santet");
  });
});

describe("HeroBackdropShell missed pre-hydration error", () => {
  it("CDN backdrop failed BEFORE mount, no context → compact failed state", async () => {
    stubAlreadyFailed((src) => src.startsWith(CDN_IMAGE_BASE));
    const { HeroBackdropShell } = await import("./hero-backdrop-shell");
    render(<HeroBackdropShell mediaId={1716222} mediaType="movie" />);
    expect(screen.getByTestId("hero-backdrop").getAttribute("data-backdrop-state")).toBe("failed");
  });
});

describe("MediaBackdrop missed pre-hydration error (home hero carousel)", () => {
  it("CDN failed before mount → TMDB backdrop", async () => {
    stubAlreadyFailed((src) => src.startsWith(CDN_IMAGE_BASE));
    const { MediaBackdrop } = await import("./media-backdrop");
    const { container } = render(
      <MediaBackdrop item={{ id: 1, title: "X", backdrop_path: "/b.jpg" }} mediaType="movie" />
    );
    const srcs = [...container.querySelectorAll("img")].map((i) => i.getAttribute("src"));
    expect(srcs.length).toBeGreaterThan(0);
    expect(srcs.every((s) => s?.startsWith(TMDB_IMAGE_BASE))).toBe(true);
  });

  it("every source failed → no broken <img> left", async () => {
    stubAlreadyFailed(() => true);
    const { MediaBackdrop } = await import("./media-backdrop");
    const { container } = render(
      <MediaBackdrop item={{ id: 1, title: "X", backdrop_path: "/b.jpg" }} mediaType="movie" />
    );
    expect(container.querySelectorAll("img").length).toBe(0);
  });
});

describe("pinned images (title looks)", () => {
  const PINNED_LOGO = `${TMDB_IMAGE_BASE}/w500/pinned.png`;
  const PINNED_BD = `${TMDB_IMAGE_BASE}/w1280/pinned-bd.jpg`;

  it("logo: exactSrc renders first, then the TMDB logo, then the text (error events)", () => {
    render(
      <HeroLogoShell
        mediaId={157336}
        mediaType="movie"
        fallbackText="Interstellar"
        tmdbLogoPath={TMDB_PATH}
        exactSrc={PINNED_LOGO}
      />
    );
    expect(screen.getByRole("img").getAttribute("src")).toBe(PINNED_LOGO);
    fireEvent.error(screen.getByRole("img"));
    expect(screen.getByRole("img").getAttribute("src")).toBe(TMDB_LOGO);
    fireEvent.error(screen.getByRole("img"));
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByTestId("hero-logo").textContent).toBe("Interstellar");
  });

  it("logo: pinned image failed BEFORE mount (no error event) -> TMDB logo", () => {
    stubAlreadyFailed((src) => src === PINNED_LOGO);
    render(
      <HeroLogoShell
        mediaId={157336}
        mediaType="movie"
        fallbackText="Interstellar"
        tmdbLogoPath={TMDB_PATH}
        exactSrc={PINNED_LOGO}
      />
    );
    expect(screen.getByRole("img").getAttribute("src")).toBe(TMDB_LOGO);
  });

  it("logo: pinned and TMDB both failed before mount -> text", () => {
    stubAlreadyFailed(() => true);
    render(
      <HeroLogoShell
        mediaId={157336}
        mediaType="movie"
        fallbackText="Interstellar"
        tmdbLogoPath={TMDB_PATH}
        exactSrc={PINNED_LOGO}
      />
    );
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByTestId("hero-logo").textContent).toBe("Interstellar");
  });

  it("backdrop: focal sets object-position on both images", async () => {
    const { HeroBackdropShell } = await import("./hero-backdrop-shell");
    const { container } = render(
      <HeroBackdropShell mediaId={157336} mediaType="movie" exactSrc={PINNED_BD} focal={{ x: 0.3, y: 0.2 }} />
    );
    const imgs = [...container.querySelectorAll("img")];
    expect(imgs.length).toBe(2);
    for (const img of imgs) {
      expect(img.getAttribute("src")).toBe(PINNED_BD);
      expect((img as HTMLImageElement).style.objectPosition).toBe("30% 20%");
    }
  });

  it("backdrop: pinned image failed before mount -> TMDB backdrop", async () => {
    stubAlreadyFailed((src) => src === PINNED_BD);
    const { HeroBackdropShell } = await import("./hero-backdrop-shell");
    const { container } = render(
      <HeroBackdropShell mediaId={157336} mediaType="movie" exactSrc={PINNED_BD} tmdbBackdropPath="/fallback.jpg" />
    );
    const srcs = [...container.querySelectorAll("img")].map((i) => i.getAttribute("src"));
    expect(srcs.every((s) => s === `${TMDB_IMAGE_BASE}/w1280/fallback.jpg`)).toBe(true);
  });

  it("logo: scale moves the size limits only, a given width stretches the box (never a transform)", () => {
    render(
      <HeroLogoShell mediaId={157336} mediaType="movie" fallbackText="Interstellar" exactSrc={PINNED_LOGO} scale={1.2} />
    );
    const img = screen.getByRole("img") as HTMLImageElement;
    expect(img.style.getPropertyValue("--logo-scale")).toBe("1.2");
    expect(img.style.width).toBe("");
    expect(img.style.transform).toBe("");
    cleanup();
    render(<HeroLogoShell mediaId={157336} mediaType="movie" exactSrc={PINNED_LOGO} scale={1.2} width={600} />);
    expect((screen.getByRole("img") as HTMLImageElement).style.width).toBe("600px");
  });

  it("logo: scale 1 or absent leaves the img unstyled", () => {
    render(<HeroLogoShell mediaId={157336} mediaType="movie" exactSrc={PINNED_LOGO} scale={1} />);
    expect((screen.getByRole("img") as HTMLImageElement).getAttribute("style")).toBeNull();
  });
});

describe("DiscussionBackdropImg fallback chain", () => {
  const CDN_BD = `${CDN_IMAGE_BASE}/movie/157336/backdrop.webp`;
  const TMDB_BD = `${TMDB_IMAGE_BASE}/w1280/t.jpg`;
  const PIN = `${TMDB_IMAGE_BASE}/w1280/pinned-bd.jpg`;

  it("renders the pinned image with focal object-position", async () => {
    const { DiscussionBackdropImg } = await import("../discussion/discussion-backdrop-img");
    render(<DiscussionBackdropImg pinnedSrc={PIN} cdnSrc={CDN_BD} tmdbSrc={TMDB_BD} focal={{ x: 0.7, y: 0.3 }} />);
    const img = document.querySelector("img") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe(PIN);
    expect(img.style.objectPosition).toBe("70% 30%");
  });

  it("error events: pinned -> CDN -> TMDB -> no image", async () => {
    const { DiscussionBackdropImg } = await import("../discussion/discussion-backdrop-img");
    render(<DiscussionBackdropImg pinnedSrc={PIN} cdnSrc={CDN_BD} tmdbSrc={TMDB_BD} />);
    fireEvent.error(document.querySelector("img") as HTMLImageElement);
    expect(document.querySelector("img")?.getAttribute("src")).toBe(CDN_BD);
    fireEvent.error(document.querySelector("img") as HTMLImageElement);
    expect(document.querySelector("img")?.getAttribute("src")).toBe(TMDB_BD);
    fireEvent.error(document.querySelector("img") as HTMLImageElement);
    expect(document.querySelector("img")).toBeNull();
  });

  it("pinned failed BEFORE mount (no error event) -> CDN backdrop", async () => {
    stubAlreadyFailed((src) => src === PIN);
    const { DiscussionBackdropImg } = await import("../discussion/discussion-backdrop-img");
    render(<DiscussionBackdropImg pinnedSrc={PIN} cdnSrc={CDN_BD} tmdbSrc={TMDB_BD} />);
    expect(document.querySelector("img")?.getAttribute("src")).toBe(CDN_BD);
  });

  it("pinned and CDN both failed before mount -> TMDB backdrop", async () => {
    stubAlreadyFailed((src) => src === PIN || src === CDN_BD);
    const { DiscussionBackdropImg } = await import("../discussion/discussion-backdrop-img");
    render(<DiscussionBackdropImg pinnedSrc={PIN} cdnSrc={CDN_BD} tmdbSrc={TMDB_BD} />);
    expect(document.querySelector("img")?.getAttribute("src")).toBe(TMDB_BD);
  });
});
