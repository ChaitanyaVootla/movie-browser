/**
 * Regression tests: the details-page videos section must mount AT MOST ONE
 * YouTube player, and none until the viewer presses play.
 *
 * BUG 1 (reported Aug 18 2026): clicking play in the videos section produced
 * DOUBLE AUDIO, and pausing the visible player left a copy still playing.
 * Cause: the desktop layout (`hidden md:flex`) and the mobile layout
 * (`md:hidden`) each rendered their own <iframe> with the SAME src, and both
 * were permanently in the DOM — Tailwind `hidden` is `display:none`, which does
 * NOT unload an iframe or stop its audio. Fix: gate each iframe on
 * `useMobile()` (same 768px `md` breakpoint) so only the visible layout mounts
 * a player. Since Nov 2026 the gallery is ONE responsive layout (no twin
 * blocks at all), so there is a single player slot by construction.
 *
 * BUG 2 (perf audit Oct 2026): every detail-page view eagerly loaded the
 * YouTube player (base.js + ytembeds, ~2.5MB decoded JS) far below the fold —
 * and TWICE on mobile, because `useMobile()` is false on the server / first
 * render, so the desktop iframe was SSR'd and began loading before the effect
 * swapped in the mobile one (prod Inception mobile: 2x base.js, 10.3MB decoded
 * JS, TBT 1.7s). Fix: a thumbnail click-to-play facade; the iframe mounts only
 * on play, by which point the layout is known.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const trackTrailerPlay = vi.fn();
vi.mock("@/hooks/use-analytics", () => ({
  useAnalytics: () => ({ trackAction: vi.fn(), trackTrailerPlay }),
}));
vi.mock("@/hooks/use-wake-lock", () => ({
  useWakeLock: () => ({ isActive: false, request: vi.fn(), release: vi.fn() }),
}));

// The gallery fetches /api/youtube for batch video metadata on mount; an
// unstubbed fetch leaves happy-dom async tasks running past teardown.
beforeEach(() => {
  trackTrailerPlay.mockClear();
  // happy-dom would otherwise REALLY fetch the embed URL of a mounted iframe
  // (network call to YouTube from a unit test). Answer it locally instead.
  const happyDOM = (
    window as unknown as {
      happyDOM?: {
        settings: {
          fetch: { interceptor: { beforeAsyncRequest: () => Promise<Response> } | null };
          disableIframePageLoading: boolean;
        };
      };
    }
  ).happyDOM;
  if (happyDOM) {
    // A frame still "navigating" when a test ends throws past teardown.
    happyDOM.settings.disableIframePageLoading = true;
    happyDOM.settings.fetch.interceptor = {
      beforeAsyncRequest: async () => new window.Response("", { status: 204 }),
    };
  }
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ videos: {} }) }))
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const isMobileMock = vi.fn(() => false);
vi.mock("@/hooks/use-mobile", () => ({ useMobile: () => isMobileMock() }));

const VIDEOS = [
  { key: "abc123", name: "Official Trailer", site: "YouTube", type: "Trailer", official: true },
  { key: "def456", name: "Teaser", site: "YouTube", type: "Teaser", official: true },
];

function embedFrames(): HTMLIFrameElement[] {
  return Array.from(document.querySelectorAll("iframe")).filter((f) =>
    (f.getAttribute("src") ?? "").includes("youtube-nocookie.com/embed/")
  );
}

async function renderGallery() {
  const { VideoGallery } = await import("./video-gallery");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  render(<VideoGallery videos={VIDEOS as any} mediaId={27205} mediaType="movie" />);
}

/** Press the facade's play button in whichever layout is visible. */
function pressPlay() {
  // One responsive layout = one facade (asserted below).
  fireEvent.click(screen.getByRole("button", { name: "Play Official Trailer" }));
}

describe("VideoGallery — no player until play", () => {
  it("server-renders NO iframe (the desktop one used to SSR and start loading)", async () => {
    isMobileMock.mockReturnValue(false);
    const { VideoGallery } = await import("./video-gallery");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const html = renderToString(<VideoGallery videos={VIDEOS as any} />);
    expect(html).not.toContain("<iframe");
    // The stage is up to 800px wide: the 1280px still first (see STAGE_STILLS).
    expect(html).toContain("i.ytimg.com/vi/abc123/maxresdefault.jpg");
  });

  it.each([
    ["desktop", false],
    ["mobile", true],
  ])("mounts no iframe on first render (%s)", async (_label, mobile) => {
    isMobileMock.mockReturnValue(mobile);
    await renderGallery();
    expect(embedFrames()).toHaveLength(0);
  });
});

describe("VideoGallery — exactly one YouTube player once playing", () => {
  it.each([
    ["desktop", false],
    ["mobile", true],
  ])("mounts ONE autoplaying, lazy, nocookie embed after play (%s)", async (_label, mobile) => {
    isMobileMock.mockReturnValue(mobile);
    await renderGallery();
    pressPlay();

    const frames = embedFrames();
    expect(frames).toHaveLength(1);
    const src = frames[0].getAttribute("src") ?? "";
    expect(src).toContain("youtube-nocookie.com/embed/abc123");
    expect(src).toContain("autoplay=1");
    expect(frames[0].getAttribute("loading")).toBe("lazy");
    expect(trackTrailerPlay).toHaveBeenCalledWith(27205, "movie", "Official Trailer");
  });

  it("never mounts two players for the SAME video key (the double-audio bug)", async () => {
    isMobileMock.mockReturnValue(false);
    await renderGallery();
    pressPlay();
    const keys = embedFrames().map(
      (f) => (f.getAttribute("src") ?? "").match(/embed\/([A-Za-z0-9_-]+)/)?.[1]
    );
    expect(keys.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

/**
 * One thumbnail list, not two: the strip used to be rendered in BOTH a
 * `hidden md:flex` desktop block and an `md:hidden` mobile block — every tile
 * (and its image request) twice in the DOM.
 */
describe("VideoGallery — single responsive layout", () => {
  it.each([
    ["desktop", false],
    ["mobile", true],
  ])("renders each thumbnail and the player facade exactly once (%s)", async (_label, mobile) => {
    isMobileMock.mockReturnValue(mobile);
    await renderGallery();
    for (const key of ["abc123", "def456"]) {
      expect(document.querySelectorAll(`img[src*="img.youtube.com/vi/${key}/hqdefault.jpg"]`)).toHaveLength(1);
    }
    expect(screen.getAllByRole("button", { name: "Play Official Trailer" })).toHaveLength(1);
    expect(document.querySelectorAll('[data-testid="video-thumbnails"]')).toHaveLength(1);
  });

  it("is laid out by the shared theater (the home page's Trailers use the same one)", async () => {
    const { THEATER_QUEUE_LIST } = await import("./theater/theater-classes");
    await renderGallery();
    expect(document.querySelectorAll("[data-theater-stage]")).toHaveLength(1);
    expect(document.querySelectorAll("[data-theater-caption]")).toHaveLength(1);
    expect(document.querySelector('[data-testid="video-thumbnails"]')?.getAttribute("class")).toBe(
      THEATER_QUEUE_LIST
    );
    // The caption (likes bar, views) lies UNDER the stage at every width, so playing
    // changes nothing about it. It used to be laid over the stage from 1280px and
    // hidden while a video played (reported Dec 16 2026).
    const caption = () => document.querySelector("[data-theater-caption]")?.getAttribute("class") ?? "";
    const idle = caption();
    expect(idle).not.toMatch(/hidden|grid-area:stage/);
    pressPlay();
    expect(caption()).toBe(idle);
  });

  it("server-renders one thumbnail list", async () => {
    const { VideoGallery } = await import("./video-gallery");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const html = renderToString(<VideoGallery videos={VIDEOS as any} />);
    expect(html.match(/img\.youtube\.com\/vi\/def456\/hqdefault\.jpg/g)).toHaveLength(1);
  });
});

/** Simulate the browser finishing an image load with a given decoded width. */
function loadImage(img: HTMLImageElement, naturalWidth: number) {
  Object.defineProperty(img, "naturalWidth", { configurable: true, value: naturalWidth });
  // next/image dedupes onLoad per src; clear its marker so this load is handled.
  delete (img as unknown as Record<string, unknown>)["data-loaded-src"];
  fireEvent.load(img);
}

const thumb = (key: string) =>
  document.querySelector<HTMLImageElement>(`img[src*="img.youtube.com/vi/${key}/hqdefault.jpg"]`);

/**
 * A deleted/private YouTube video's thumbnail is a 120×90 grey placeholder
 * served WITHOUT an error, so the old onError-only handling left a blank tile.
 */
describe("VideoGallery — unavailable YouTube videos", () => {
  it("isYouTubePlaceholderThumb: 120px-wide placeholder vs real thumbnails", async () => {
    const { isYouTubePlaceholderThumb } = await import("./video-gallery");
    const img = (w: number) => ({ naturalWidth: w }) as HTMLImageElement;
    expect(isYouTubePlaceholderThumb(img(120))).toBe(true);
    expect(isYouTubePlaceholderThumb(img(320))).toBe(false); // mqdefault
    expect(isYouTubePlaceholderThumb(img(480))).toBe(false); // hqdefault
    expect(isYouTubePlaceholderThumb(img(0))).toBe(false); // not decoded yet
  });

  it("drops a tile whose thumbnail is YouTube's placeholder", async () => {
    await renderGallery();
    loadImage(thumb("def456")!, 120);
    await waitFor(() => expect(thumb("def456")).toBeNull());
    expect(thumb("abc123")).not.toBeNull();
  });

  it("keeps a tile whose thumbnail is real", async () => {
    await renderGallery();
    loadImage(thumb("def456")!, 320);
    // Let next/image's decode() promise settle before asserting.
    await new Promise((r) => setTimeout(r, 0));
    expect(thumb("def456")).not.toBeNull();
  });

  it("drops a tile whose thumbnail fails to load", async () => {
    await renderGallery();
    fireEvent.error(thumb("def456")!);
    await waitFor(() => expect(thumb("def456")).toBeNull());
  });

  it("moves the main player to the next available video when the first is gone", async () => {
    await renderGallery();
    loadImage(thumb("abc123")!, 120);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Play Teaser" })).toBeInTheDocument()
    );
    expect(screen.queryByRole("button", { name: "Play Official Trailer" })).toBeNull();
  });

  it("falls back from the maxres stage still to hqdefault, not to 'video gone'", async () => {
    await renderGallery();
    const stage = () =>
      document.querySelector<HTMLImageElement>('img[src*="i.ytimg.com/vi/abc123/"]');
    expect(stage()?.getAttribute("src")).toContain("maxresdefault.jpg");
    // A missing maxres still is YouTube's 120px placeholder: drop one level.
    loadImage(stage()!, 120);
    await waitFor(() => expect(stage()?.getAttribute("src")).toContain("hqdefault.jpg"));
    expect(screen.getByRole("button", { name: "Play Official Trailer" })).toBeInTheDocument();
    // A placeholder at the last level means the video itself is gone.
    loadImage(stage()!, 120);
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Play Official Trailer" })).toBeNull()
    );
  });

  it("renders nothing when every video is gone", async () => {
    await renderGallery();
    loadImage(thumb("abc123")!, 120);
    await waitFor(() => expect(thumb("abc123")).toBeNull());
    loadImage(thumb("def456")!, 120);
    await waitFor(() => expect(document.querySelector('[data-testid="video-thumbnails"]')).toBeNull());
  });
});

describe("VideoGallery — audience pulse", () => {
  /** /api/youtube: batch metadata is empty; the single-video call answers `stats(key)`. */
  function stubYouTube(stats: (key: string) => Record<string, unknown> | null) {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        const key = new URL(url, "http://localhost").searchParams.get("videoId");
        const body = key ? { stats: stats(key), comments: { comments: [], totalCount: 0 } } : { videos: {} };
        return Promise.resolve({ ok: true, json: () => Promise.resolve(body) });
      })
    );
  }
  const STATS = (key: string, likeCount: number, dislikeCount: number) => ({
    videoId: key,
    viewCount: 43_880_799,
    likeCount,
    dislikeCount,
    commentCount: 0,
    channelTitle: "Warner Bros. UK",
    publishedAt: "2014-05-16T17:00:22.000Z",
  });

  it("reserves the row in the server HTML (the stats arrive after mount)", async () => {
    const { VideoGallery } = await import("./video-gallery");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const html = renderToString(<VideoGallery videos={VIDEOS as any} />);
    expect(html).toContain('data-pulse="pending"');
  });

  it("shows the playing video's liked share, labelled for assistive tech", async () => {
    stubYouTube((key) => STATS(key, 254_603, 6_738));
    await renderGallery();
    const pulse = await screen.findByRole("img", { name: "97% liked, 255K likes, 6.7K dislikes, 44M views" });
    expect(pulse).toHaveTextContent("97%");
    expect(pulse).toHaveTextContent("liked");
    expect(document.querySelector('[data-pulse="pending"]')).toBeNull();
    // The views close the same line.
    expect(document.querySelector("[data-pulse]")).toHaveTextContent("44M views");
  });

  it("shows no pulse without a dislike estimate, only the views", async () => {
    stubYouTube((key) => STATS(key, 254_603, 0));
    await renderGallery();
    await waitFor(() => expect(document.querySelector('[data-pulse="views-only"]')).not.toBeNull());
    expect(document.querySelector('[data-pulse="views-only"]')).toHaveTextContent("44M views");
    expect(screen.queryByRole("img", { name: /liked/ })).toBeNull();
  });

  it("shows no pulse under the vote floor", async () => {
    stubYouTube((key) => STATS(key, 30, 5));
    await renderGallery();
    await waitFor(() => expect(document.querySelector('[data-pulse="views-only"]')).not.toBeNull());
    expect(screen.queryByRole("img", { name: /liked/ })).toBeNull();
  });

  it("frees the reserved row when the stats never come", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok: false, json: () => Promise.resolve({}) })));
    await renderGallery();
    await waitFor(() => expect(document.querySelector('[data-pulse="pending"]')).toBeNull());
    expect(document.querySelector("[data-pulse]")).toBeNull();
  });

  it("follows the chosen video, never showing the previous one's numbers", async () => {
    stubYouTube((key) => (key === "abc123" ? STATS(key, 9_000, 1_000) : STATS(key, 500, 500)));
    await renderGallery();
    await screen.findByRole("img", { name: /^90% liked/ });
    fireEvent.click(within(screen.getByTestId("video-thumbnails")).getByRole("button", { name: /Teaser/ }));
    await screen.findByRole("img", { name: /^50% liked/ });
    expect(screen.queryByRole("img", { name: /^90% liked/ })).toBeNull();
  });

  it("keeps the numbers when the shown video is played (no refetch, no blank)", async () => {
    stubYouTube((key) => STATS(key, 9_000, 1_000));
    await renderGallery();
    await screen.findByRole("img", { name: /^90% liked/ });
    pressPlay();
    expect(screen.getByRole("img", { name: /^90% liked/ })).toBeInTheDocument();
  });
});

describe("VideoGallery — comments, views and avatars", () => {
  const comment = (id: string, textOriginal: string) => ({
    id,
    author: { displayName: `@${id}`, profileImageUrl: "", channelUrl: "" },
    textDisplay: `${textOriginal}<img src=x onerror=alert(1)>`,
    textOriginal,
    likeCount: 40_097,
    publishedAt: "2016-10-09T11:25:41Z",
    updatedAt: "2016-10-09T11:25:41Z",
    replyCount: 0,
    isHearted: false,
  });

  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        const key = new URL(url, "http://localhost").searchParams.get("videoId");
        const body = key
          ? {
              stats: {
                videoId: key,
                viewCount: 1_000,
                likeCount: 900,
                dislikeCount: 100,
                commentCount: 6_570,
                channelTitle: "Warner Bros.",
                publishedAt: "2014-05-16T17:00:22.000Z",
              },
              comments: {
                comments: Array.from({ length: 8 }, (_, i) => comment(`${key}-${i}`, `${key} says ${i}`)),
                totalCount: 6_570,
              },
            }
          : { videos: { def456: { viewCount: 778_300, likeCount: 960, dislikeCount: 40, duration: "PT1M", title: "Teaser" } } };
        return Promise.resolve({ ok: true, json: () => Promise.resolve(body) });
      })
    );
  });

  const toggle = () => screen.findByRole("button", { name: /6.6K comments/ });

  it("shows the top comment, opens the list in plain text, and closes it on a switch", async () => {
    await renderGallery();
    expect(await toggle()).toHaveTextContent("abc123 says 0");
    expect(screen.queryByRole("region", { name: "Comments from YouTube" })).toBeNull();

    fireEvent.click(await toggle());
    // One column in its own scroll box: every comment is there at once.
    const list = screen.getByRole("region", { name: "Comments from YouTube" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(8);
    // YouTube's HTML is never rendered.
    expect(list.querySelector("img")).toBeNull();

    // Playing the shown video keeps the list open; another video closes it.
    pressPlay();
    expect(screen.getByRole("region", { name: "Comments from YouTube" })).toBeInTheDocument();
    fireEvent.click(within(screen.getByTestId("video-thumbnails")).getByRole("button", { name: /Teaser/ }));
    expect(screen.queryByRole("region", { name: "Comments from YouTube" })).toBeNull();
    expect(await toggle()).toHaveTextContent("def456 says 0");
  });

  it("shows an attached image, says so when there is no text, and drops one that fails", async () => {
    const { VideoComments, VideoCommentsToggle } = await import("./video-comments");
    const gif = { ...comment("gif", ""), imagePath: "/yt-comment-img/gif/sig" };
    render(<VideoCommentsToggle topComment={gif} total={1} open={false} onToggle={() => {}} controls="c" />);
    expect(screen.getByRole("button")).toHaveTextContent("Posted an image");
    render(<VideoComments comments={[gif]} />);
    const img = screen.getByRole("img", { name: "Image posted by @gif" });
    expect(img.getAttribute("src")).toContain("/yt-comment-img/gif/sig");
    fireEvent.error(img);
    await waitFor(() => expect(screen.queryByRole("img", { name: /Image posted/ })).toBeNull());
  });

  it("shows the views on the other queue entries", async () => {
    await renderGallery();
    const teaser = within(screen.getByTestId("video-thumbnails")).getByRole("button", { name: /Teaser/ });
    await waitFor(() => expect(teaser).toHaveTextContent("778K views"));
  });

  it("falls back to the channel's initial when its picture fails", async () => {
    const { YouTubeAvatar } = await import("./youtube-avatar");
    const { container } = render(
      <YouTubeAvatar src="https://yt3.ggpht.com/x" name="@warner" className="h-10 w-10" />
    );
    fireEvent.error(container.querySelector("img")!);
    await waitFor(() => expect(container.querySelector("img")).toBeNull());
    expect(container).toHaveTextContent("W");
  });
});
