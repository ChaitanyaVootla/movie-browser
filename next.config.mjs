import { fileURLToPath } from "url";
import { withSerwist } from "@serwist/turbopack";

/**
 * Origins allowed to embed this site in an iframe.
 *
 * The creator's portfolio (vootlachaitanya.com, a static S3 site) runs a live
 * `<iframe src="https://themoviebrowser.com">` preview. That was blocked twice
 * over — by `frame-ancestors 'self'` AND by `X-Frame-Options: SAMEORIGIN` — so
 * BOTH had to change: XFO has no allowlist mechanism at all (`ALLOW-FROM` is
 * dead and was never supported by Chrome), and while Chrome/Firefox ignore XFO
 * when `frame-ancestors` is present, Safari is not reliable about that. XFO is
 * therefore GONE, and `frame-ancestors` (strictly more expressive) is the sole
 * anti-clickjacking control. See `.claude/rules/cdn.md`.
 *
 * Clickjacking exposure from this is minimal: the Auth.js session cookie is
 * `SameSite=Lax` (v5 default, not overridden), so it is NOT sent in a
 * cross-site iframe — a framed instance is always anonymous and no
 * authenticated action can be triggered inside it.
 *
 * NOTE when adding an origin: the CSP rides on the HTML response, which
 * CloudFront edge-caches (s-maxage 3600 + SWR), so a change here keeps serving
 * the OLD policy from the edge for up to ~2h unless a manual invalidation is
 * run. Never `/*` — see cdn.md.
 */
const FRAME_ANCESTORS = [
  "'self'",
  "https://vootlachaitanya.com",
  "https://www.vootlachaitanya.com",
];

/**
 * Content-Security-Policy, built from a directive array so dev and prod differ
 * only in the dev-augmented connect-src (Turbopack HMR websocket). PRODUCTION
 * stays strict — no localhost/ws sources are emitted there.
 */
function buildCsp() {
  // connect-src: self (server actions POST same-origin) + analytics ingest.
  const connectSrc = [
    "'self'",
    "https://*.themoviebrowser.com",
    // Google Identity Services (One Tap / Sign in with Google) + the Cloudflare
    // Web Analytics beacon Cloudflare injects at the edge.
    "https://accounts.google.com/gsi/",
    "https://cloudflareinsights.com",
    // The image viewer's "Download original" fetches the TMDB file as a blob
    // (TMDB sends Access-Control-Allow-Origin: *) so it saves under a real name.
    "https://image.tmdb.org",
  ];
  if (process.env.NODE_ENV !== "production") {
    // Dev only: Turbopack's HMR socket (ws://localhost) + dev asset fetches.
    // The headers() CSP applies in dev too, and without these connect-src
    // would block the HMR websocket. NEVER emitted in production.
    connectSrc.push(
      "ws://localhost:*",
      "ws://127.0.0.1:*",
      "http://localhost:*",
      "http://127.0.0.1:*",
    );
  }
  return [
    "default-src 'self'",
    // Next inlines hydration bootstrap + uses eval in dev; allow both
    // unsafe-inline/eval for scripts (matches Next's documented CSP
    // guidance until nonce-based CSP is wired — a separate hardening
    // task). Keep this conservative: no wildcard.
    // + Google Identity Services and the Cloudflare beacon. Both were blocked
    // until Nov 2026: every page logged "Failed to load Google Identity
    // Services", so One Tap / the GSI button never rendered.
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com/gsi/client https://static.cloudflareinsights.com",
    "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
    // Images: our CDNs + TMDB + YouTube thumbnails + the favicon host +
    // flag CDN (country-language-badges/country-selector) + Google account
    // avatars (Auth.js Google user.image = lh3.googleusercontent.com,
    // rendered in comment-item, mobile nav, profiles).
    // NO arbitrary external hotlinks (rung 7 image proxy deferred).
    "img-src 'self' data: blob: https://image.tmdb.org https://image.themoviebrowser.com https://img.youtube.com https://i.ytimg.com https://www.google.com https://*.googleusercontent.com https://*.ggpht.com",
    "font-src 'self' data:",
    // YouTube facade iframe (lite-youtube → youtube-nocookie.com) only.
    // Also covers trailer-modal.tsx (youtube.com/embed) + video-gallery.tsx (youtube-nocookie.com/embed)
    // + chat-tags.tsx (youtube.com/embed).
    "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com https://accounts.google.com/gsi/",
    `connect-src ${connectSrc.join(" ")}`,
    "media-src 'self' https://image.themoviebrowser.com",
    "object-src 'none'",
    "base-uri 'self'",
    `frame-ancestors ${FRAME_ANCESTORS.join(" ")}`,
    "form-action 'self'",
  ].join("; ");
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,

  // DO NOT set `deploymentId` (removed Jun 12 2026 — it broke the whole site).
  // It was added (b83c870) for CDN build-skew protection ("Server Action not
  // found" from edge-cached HTML of an older build). But on Next 16.1.0 +
  // Turbopack, RUNTIME renders apply it inconsistently: entry scripts/CSS are
  // emitted WITHOUT ?dpl= while flight-manifest chunk URLs carry it — even when
  // build-time and runtime config values match exactly (reproduced locally on a
  // clean build). The browser sees the same chunk under two URLs, executes
  // every module twice (two React instances), and hydration dies SILENTLY
  // site-wide: pages render but nothing is interactive, zero console errors.
  // Only build-time prerenders get consistent ?dpl= tagging, which is why the
  // breakage looked intermittent/cache-dependent. Accepted tradeoff: action
  // POSTs from stale edge HTML can fail for up to the edge TTL (~1h) after a
  // deploy — far less harm than dead hydration everywhere. Re-evaluate when
  // upstream fixes runtime deploymentId under Turbopack.

  // Server Actions run behind CloudFront: the browser sends Origin
  // https://themoviebrowser.com but the origin sees Host
  // origin.themoviebrowser.com (CloudFront's origin domain), so Next's
  // action CSRF check (Origin vs Host) would reject every action. Allow the
  // real public origins explicitly. (Jun 11: broke series season episodes.)
  experimental: {
    serverActions: {
      allowedOrigins: ["themoviebrowser.com", "www.themoviebrowser.com"],
    },
  },
  // geoip-lite reads .dat files from node_modules at runtime — must not be bundled
  serverExternalPackages: ["geoip-lite"],

  // Bounds the stale-while-revalidate window Next emits on ISR HTML
  // (SWR = expireTime - revalidate). The default (1y) let CloudFront serve
  // year-stale HTML while revalidating; combined with no-invalidation deploys
  // that serves old-build pages whose server-action IDs the new build 404s
  // (Jun 12 2026 UnrecognizedActionError incident). 7200 → movie/series
  // (revalidate 3600) get SWR=3600; person (revalidate 86400 > expireTime)
  // gets no SWR window. Outage protection is unaffected — stale-if-error is
  // appended by Caddy, not SWR.
  expireTime: 7200,

  // Bounded LRU disk cache for ISR (prod only — dev keeps the default).
  // Next's default file-system cache has NO size eviction: on Jun 10 2026 it
  // grew to 41GB under bot crawl, filled the disk and crash-looped the server.
  // Budget via BOUNDED_CACHE_MB env (default 4GB). See cache-handler.cjs.
  // The file ships in the deploy tar (deploy-ec2.yml) — it is loaded at
  // runtime from the app root, not bundled.
  ...(process.env.NODE_ENV === "production"
    ? {
        cacheHandler: fileURLToPath(
          new URL("./cache-handler.cjs", import.meta.url),
        ),
      }
    : {}),

  // Disable streaming metadata for ALL user agents (not just the default bot
  // list). With streaming metadata (Next 15.2+ default), generateMetadata no
  // longer blocks the first flush, which silently breaks notFound() /
  // permanentRedirect() thrown from generateMetadata: garbage media IDs
  // returned 200 soft-404s and wrong-slug URLs couldn't 308. Blocking metadata
  // restores real status codes and keeps meta/JSON-LD in <head> (not streamed
  // into <body>, which some crawlers/social scrapers never parse). Cost: a
  // cache-miss render waits for data before first byte — acceptable since ISR
  // serves most hits from cache.
  htmlLimitedBots: /.*/,

  images: {
    // unoptimized: ALL image sources are already optimized + CDN-served at a
    // fixed size — our CDN (image.themoviebrowser.com) serves pre-rendered WebP,
    // and the TMDB fallback URLs are pre-sized variants (poster w500, backdrop
    // w1280, wide w780 — see src/lib/image.ts), as are Google avatars / YouTube
    // thumbs. The origin optimizer re-downloaded each, re-encoded it with `sharp`
    // on the 2-vCPU box, and cached the result in `.next/cache/images` with NO
    // size bound — which filled the disk and took prod down (Jun 19 2026; the
    // Jun 10 twin was the ISR cache). There is no image on this app that
    // warrants origin optimization, so disable it globally: `next/image` now
    // passes `src` straight through (layout/lazy-load/`sizes` still apply).
    // Eliminates the unbounded cache AND the sharp CPU load. Was previously
    // toggled per-component via `unoptimized` props (inconsistent → the leak).
    unoptimized: true,
    // remotePatterns/formats only gate the optimizer (now off) — kept as
    // documentation of the allowed external hosts.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "image.tmdb.org",
        pathname: "/t/p/**",
      },
      {
        protocol: "https",
        hostname: "image.themoviebrowser.com",
        pathname: "/**",
      },
    ],
    formats: ["image/avif", "image/webp"],
  },

  // 301s for URLs indexed from the legacy Nuxt site that have no Next.js
  // route: removed/renamed theme topics (Google still sends traffic) and the
  // old /movie + /series listing hubs. Targets verified to return 200.
  async redirects() {
    const goneThemeToTarget = {
      "theme-timetravel-movie": "/topics/theme-time-travel-movie",
      "theme-timetravel-tv": "/topics/theme-time-travel-tv",
      "theme-alien-movie": "/topics/theme-space-movie",
      "theme-alien-tv": "/topics/theme-space-tv",
      "theme-apocalyptic-movie": "/topics/theme-dystopia-movie",
      "theme-apocalyptic-tv": "/topics/theme-dystopia-tv",
      "theme-nuclear-movie": "/topics/theme-dystopia-movie",
      "theme-nuclear-tv": "/topics/theme-dystopia-tv",
      "theme-mythology-movie": "/topics/genre-fantasy-movie",
      "theme-mythology-tv": "/topics/genre-sci-fi-fantasy-tv",
      "genre-scifi-fantasy-tv": "/topics/genre-sci-fi-fantasy-tv",
      "theme-demon-movie": "/topics/genre-horror-movie",
      "theme-ghost-movie": "/topics/genre-horror-movie",
      "theme-monster-movie": "/topics/genre-horror-movie",
      "theme-possession-movie": "/topics/genre-horror-movie",
      "theme-vampire-movie": "/topics/genre-horror-movie",
      "theme-werewolf-movie": "/topics/genre-horror-movie",
      "theme-witch-movie": "/topics/genre-horror-movie",
      "theme-demon-tv": "/topics/genre-mystery-tv",
      "theme-ghost-tv": "/topics/genre-mystery-tv",
      "theme-monster-tv": "/topics/genre-mystery-tv",
      "theme-possession-tv": "/topics/genre-mystery-tv",
      "theme-vampire-tv": "/topics/genre-mystery-tv",
      "theme-werewolf-tv": "/topics/genre-mystery-tv",
      "theme-witch-tv": "/topics/genre-mystery-tv",
    };
    return [
      ...Object.entries(goneThemeToTarget).map(([slug, destination]) => ({
        source: `/topics/${slug}`,
        destination,
        permanent: true,
      })),
      // Legacy listing hubs (indexed on the old site, 404 on Next.js)
      { source: "/movie", destination: "/browse", permanent: true },
      { source: "/series", destination: "/browse", permanent: true },
    ];
  },

  // Security headers + edge-cache TTLs for static-ish files
  async headers() {
    return [
      // Service worker: was inheriting s-maxage=31536000, which pinned one
      // build's SW at CloudFront for a year (deploys ship new SW bytes at the
      // same URL and never invalidate). Browsers ignore max-age>=86400 for SW
      // scripts anyway; the s-maxage=60 is what matters (edge).
      {
        source: "/serwist/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=0, s-maxage=60, must-revalidate",
          },
        ],
      },
      // Public-dir files served with max-age=0 by default → every PWA client
      // and crawler hits the 2-vCPU origin for static bytes. Cache at the
      // edge for a day; clients revalidate after 5 min.
      {
        source: "/(manifest.json|favicon.ico|robots.txt)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=300, s-maxage=86400",
          },
        ],
      },
      // Public images (logos, rating/OTT icons, popcorn, backdrop) had NO rule,
      // so they inherited `public, max-age=0` and Cloudflare REVALIDATED every
      // request against the origin — web-1, Nov 16 2026: each new visitor's SW
      // precache pulled ~60 of these, i.e. ~60 origin round-trips per install,
      // on a single-threaded Node that was already saturated. They are
      // unversioned, so: a day in the browser, a week at the edge.
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, s-maxage=604800",
          },
        ],
      },
      // Spotlight page assets: the world map behind the year in review globe
      // (public/data/world-ind.json, ~hundreds of KB) and the self-hosted Tengwar
      // face for the Ring's inscription. Same public-dir default problem as the
      // images above, and equally unversioned.
      {
        source: "/(data|fonts)/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, s-maxage=604800",
          },
        ],
      },
      {
        source: "/(popcorn.png|popcorn-lite.png|apple-touch-icon.png|backdrop.webp)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, s-maxage=604800",
          },
        ],
      },
      // Sitemaps were MISSING from the rule above (it names robots.txt but not
      // sitemap*.xml), so they were served `public, max-age=0` — the public-dir
      // default — meaning EVERY sitemap fetch by every crawler was a full origin
      // transfer of a multi-MB file off the 2-vCPU box (measured Aug 2 2026:
      // `x-cache: Miss from cloudfront` on sitemap_movies.xml, 6.1MB). Google,
      // Bing, Yandex, Seznam and the IndexNow-fed engines all poll these.
      // s-maxage is 6h rather than the 24h its neighbours get, because the
      // sitemap-generator cron rewrites these files nightly — a 24h edge TTL
      // could serve a full-day-stale sitemap, while 6h still absorbs crawler
      // bursts and refreshes 4x/day.
      {
        // Character class (not `.*`) so the pattern cannot cross a `/`.
        source: "/:file(sitemap[\\w.-]*\\.xml)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=300, s-maxage=21600",
          },
        ],
      },
      // llms.txt gets a DELIBERATELY SHORT edge TTL, unlike its neighbours
      // above. It is the discovery index for the `.md` layer and the one
      // agent-facing surface we want to measure; tracking happens in the proxy,
      // which only ever sees CDN cache MISSES, so a 24h s-maxage would hide
      // almost every fetch. The file is ~1KB and low-volume (fetched once per
      // agent session, not per title), so the extra origin hits are noise.
      // The admin Agent-layer panel still labels these counts origin-observed.
      {
        source: "/llms.txt",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=300, s-maxage=300",
          },
        ],
      },
      {
        source: "/:path*",
        headers: [
          // NO X-Frame-Options: it cannot express an allowlist, so it would
          // block the creator-portfolio iframe no matter what `frame-ancestors`
          // says on Safari. `frame-ancestors` (below, via buildCsp) is the
          // anti-clickjacking control — see FRAME_ANCESTORS.
          {
            key: "X-Content-Type-Options",
            value: "nosniff", // Prevent MIME type sniffing
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin", // Control referrer info
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(self), geolocation=()", // Microphone: Cue voice input (same origin only)
          },
          {
            key: "Content-Security-Policy",
            value: buildCsp(),
          },
        ],
      },
    ];
  },
};

export default withSerwist(nextConfig);
