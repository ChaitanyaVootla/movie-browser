/**
 * Bot Detection
 *
 * Identifies bots, crawlers, and automated traffic from user agent strings.
 * Used to filter analytics data for accurate human traffic metrics.
 */

// =============================================================================
// Types
// =============================================================================

interface BotPattern {
  /** Regex pattern to match */
  pattern: RegExp;
  /** Bot type identifier */
  type: string;
  /** Bot category */
  category: BotCategory;
}

export type BotCategory = "search_engine" | "social" | "tool" | "monitoring" | "scraper" | "ai";

export interface BotDetectionResult {
  isBot: boolean;
  botType: string | null;
  botCategory: BotCategory | null;
}

// =============================================================================
// Bot Patterns
// =============================================================================

const BOT_PATTERNS: BotPattern[] = [
  // Search Engines
  { pattern: /googlebot/i, type: "googlebot", category: "search_engine" },
  { pattern: /bingbot/i, type: "bingbot", category: "search_engine" },
  { pattern: /yandexbot/i, type: "yandex", category: "search_engine" },
  { pattern: /baiduspider/i, type: "baidu", category: "search_engine" },
  { pattern: /duckduckbot/i, type: "duckduckgo", category: "search_engine" },
  { pattern: /slurp/i, type: "yahoo", category: "search_engine" },
  { pattern: /applebot/i, type: "apple", category: "search_engine" },
  { pattern: /msnbot/i, type: "msn", category: "search_engine" },
  { pattern: /googleother/i, type: "googleother", category: "search_engine" },
  { pattern: /google-inspectiontool/i, type: "google_inspection", category: "search_engine" },

  // Social Media
  { pattern: /facebookexternalhit/i, type: "facebook", category: "social" },
  { pattern: /twitterbot/i, type: "twitter", category: "social" },
  { pattern: /linkedinbot/i, type: "linkedin", category: "social" },
  { pattern: /pinterestbot/i, type: "pinterest", category: "social" },
  { pattern: /telegrambot/i, type: "telegram", category: "social" },
  { pattern: /whatsapp/i, type: "whatsapp", category: "social" },
  { pattern: /discordbot/i, type: "discord", category: "social" },
  { pattern: /slackbot/i, type: "slack", category: "social" },
  { pattern: /redditbot/i, type: "reddit", category: "social" },
  { pattern: /vkshare/i, type: "vk", category: "social" },
  { pattern: /embedly/i, type: "embedly", category: "social" },
  { pattern: /flipboard/i, type: "flipboard", category: "social" },

  // Performance/SEO Tools
  { pattern: /lighthouse/i, type: "lighthouse", category: "tool" },
  { pattern: /pagespeed/i, type: "pagespeed", category: "tool" },
  { pattern: /gtmetrix/i, type: "gtmetrix", category: "tool" },
  { pattern: /pingdom/i, type: "pingdom", category: "tool" },
  { pattern: /ahrefsbot/i, type: "ahrefs", category: "tool" },
  { pattern: /semrushbot/i, type: "semrush", category: "tool" },
  { pattern: /mj12bot/i, type: "majestic", category: "tool" },
  { pattern: /screaming frog/i, type: "screaming_frog", category: "tool" },
  { pattern: /dotbot/i, type: "dotbot", category: "tool" },
  { pattern: /rogerbot/i, type: "moz", category: "tool" },
  { pattern: /seznambot/i, type: "seznam", category: "tool" },

  // Monitoring
  { pattern: /uptimerobot/i, type: "uptimerobot", category: "monitoring" },
  { pattern: /statuscake/i, type: "statuscake", category: "monitoring" },
  { pattern: /site24x7/i, type: "site24x7", category: "monitoring" },
  { pattern: /newrelicpinger/i, type: "newrelic", category: "monitoring" },
  { pattern: /datadog/i, type: "datadog", category: "monitoring" },
  { pattern: /prtg/i, type: "prtg", category: "monitoring" },

  // AI/LLM Crawlers
  { pattern: /gptbot/i, type: "openai", category: "ai" },
  { pattern: /chatgpt-user/i, type: "chatgpt", category: "ai" },
  { pattern: /claudebot/i, type: "anthropic", category: "ai" },
  { pattern: /claude-web/i, type: "anthropic", category: "ai" },
  { pattern: /ccbot/i, type: "common_crawl", category: "ai" },
  { pattern: /bytespider/i, type: "bytedance", category: "ai" },
  { pattern: /petalbot/i, type: "huggingface", category: "ai" },
  { pattern: /meta-externalagent/i, type: "meta", category: "ai" },
  { pattern: /cohere-ai/i, type: "cohere", category: "ai" },
  { pattern: /amazonbot/i, type: "amazon", category: "ai" },
  { pattern: /anthropic-ai/i, type: "anthropic", category: "ai" },

  // Generic Bot/Script Patterns (check last - less specific)
  { pattern: /bot[^a-z]/i, type: "generic_bot", category: "scraper" },
  { pattern: /crawler/i, type: "crawler", category: "scraper" },
  { pattern: /spider/i, type: "spider", category: "scraper" },
  { pattern: /scraper/i, type: "scraper", category: "scraper" },
  { pattern: /^curl\//i, type: "curl", category: "scraper" },
  { pattern: /^wget\//i, type: "wget", category: "scraper" },
  { pattern: /python-requests/i, type: "python_requests", category: "scraper" },
  { pattern: /python-urllib/i, type: "python_urllib", category: "scraper" },
  { pattern: /go-http-client/i, type: "go_http", category: "scraper" },
  { pattern: /java\//i, type: "java", category: "scraper" },
  { pattern: /^php\//i, type: "php", category: "scraper" },
  { pattern: /headless/i, type: "headless", category: "scraper" },
  { pattern: /phantomjs/i, type: "phantomjs", category: "scraper" },
  { pattern: /selenium/i, type: "selenium", category: "scraper" },
  { pattern: /puppeteer/i, type: "puppeteer", category: "scraper" },
  { pattern: /playwright/i, type: "playwright", category: "scraper" },
  { pattern: /axios/i, type: "axios", category: "scraper" },
  { pattern: /node-fetch/i, type: "node_fetch", category: "scraper" },
  { pattern: /undici/i, type: "undici", category: "scraper" },
  { pattern: /^okhttp/i, type: "okhttp", category: "scraper" },
  { pattern: /libwww-perl/i, type: "perl", category: "scraper" },

  // Headless-automation fingerprints behind otherwise-clean browser UAs.
  // June 2026 (post-GA): a stealth scraper fleet appeared as ~3.4k "human"
  // sessions/12h — 98% single-pageview, exactly 1.0 views/session. Their UAs
  // were Puppeteer/Playwright DEVICE-EMULATION PRESETS (ancient strings
  // shipped with the libraries) and years-stale Chrome versions.
  { pattern: /SM-G900P Build\/LRX21T/i, type: "headless_preset", category: "scraper" },
  { pattern: /Pixel 2 Build\/OPD3\.170816\.012/i, type: "headless_preset", category: "scraper" },
  { pattern: /iPhone OS 13_2_3/i, type: "headless_preset", category: "scraper" },
  // Chrome major <= 109 in 2026: auto-update makes real usage ~zero; these
  // are stale UA strings baked into scraper configs. Matches "Chrome/NN.d"
  // for majors 10-109 only (110+ never matches: "11x." fails both branches).
  { pattern: /chrome\/(?:[1-9]\d|10[0-9])\.\d/i, type: "stale_chrome", category: "scraper" },
];

// =============================================================================
// Detection Functions
// =============================================================================

/**
 * Every `bot_type` string that maps to a given category, derived from the
 * pattern table above so the analytics-side taxonomy (`audience.ts`) cannot
 * drift out of sync with what ingest actually writes.
 *
 * Read-only derivation — it does NOT participate in classification.
 */
export function getBotTypesByCategory(...categories: BotCategory[]): string[] {
  const wanted = new Set(categories);
  return [...new Set(BOT_PATTERNS.filter((p) => wanted.has(p.category)).map((p) => p.type))];
}

/**
 * Detect if a user agent belongs to a bot
 */
export function detectBot(userAgent: string): BotDetectionResult {
  // Empty or missing user agent is suspicious
  if (!userAgent || userAgent.trim() === "") {
    return {
      isBot: true,
      botType: "empty_ua",
      botCategory: "scraper",
    };
  }

  // Check against known patterns
  for (const { pattern, type, category } of BOT_PATTERNS) {
    if (pattern.test(userAgent)) {
      return {
        isBot: true,
        botType: type,
        botCategory: category,
      };
    }
  }

  return {
    isBot: false,
    botType: null,
    botCategory: null,
  };
}

/**
 * Request-level bot detection: combines the UA patterns with signals a spoofed
 * user agent cannot hide as easily —
 * - `sec-ch-ua` client hints: headless Chrome ≥110 reports "HeadlessChrome"
 *   as its brand even when the UA string is overridden.
 * - `navigator.webdriver`: true under Puppeteer/Playwright/Selenium unless
 *   deliberately evaded; the client sends it as the `x-analytics-wd` header.
 */
/**
 * True only for a client that wants markdown and will NOT take HTML — i.e. a
 * markdown-only agent hitting an HTML path. Used by the proxy shed.
 *
 * The `!text/html` half is LOAD-BEARING and was added 2026-08-01 after a real
 * incident: the shed originally fired on any `Accept` merely CONTAINING
 * `text/markdown`, and **desktop Googlebot sends `text/markdown` as one
 * q-weighted option alongside `text/html`**. That was harmless until CloudFront
 * began forwarding all viewer headers (Jul 28 2026) — from Jul 29 the real
 * Accept header reached the origin and every origin-bound Googlebot request was
 * 429'd (60-86k/day, 100% of them on HTML paths). Search Console clicks fell
 * 620 → 496 → 262 over the following days. A content-negotiating crawler that
 * accepts HTML must always be served; only a markdown-EXCLUSIVE client is shed.
 */
export function isMarkdownOnlyClient(accept: string | null): boolean {
  if (!accept) return false;
  const value = accept.toLowerCase();
  if (!value.includes("text/markdown")) return false;
  // A client that also accepts HTML (Googlebot, browsers) is content
  // negotiating, not a markdown scraper — serve it.
  return !value.includes("text/html");
}

/**
 * True for a `Referer` that names an origin with NO path component at all —
 * a header no real user agent can produce, and therefore a hand-built one.
 *
 * WHY IT WORKS: the WHATWG URL serializer always emits "/" for an empty path,
 * so a browser referring from a site root sends `https://example.com/`. Under
 * our `strict-origin-when-cross-origin` policy, a cross-origin referral is
 * trimmed to the ORIGIN — which still serializes with the slash — and a
 * same-origin navigation keeps the full path. Either way there is a "/".
 * A scraper concatenating a plausible-looking `Referer` string omits it.
 *
 * MEASURED before this shipped (Aug 11 2026 incident, prod ClickHouse):
 * `https://themoviebrowser.com` with no slash accounted for 2,192,483 views
 * over 7 days across 2,002,073 sessions with ZERO authenticated views (~1.09
 * views/session — the fleet signature), while the slashed form carried 118
 * authenticated views. Every other origin-only referer on the site (Bing,
 * DuckDuckGo, Google, Baidu, Yandex, Yahoo, Brave, Ecosia, our own www/http
 * variants) had the slash. Against 1,099 CONFIRMED human sessions over 30 days
 * the rule shed 0 sessions and 0 of 54,736 views.
 *
 * Deliberately HOST-AGNOSTIC: the Jul 2026 fleet rotated hosting providers
 * within a day, so keying on our own origin would just relocate the forgery.
 * The invariant is about URL serialization, not about who is being imitated.
 *
 * Deliberately FAILS OPEN on anything unparseable: a false positive here
 * blocks a person, a miss costs one render. Referer-LESS requests (Googlebot,
 * direct navigation, link-unfurl bots) are never matched.
 */
export function isForgedOriginReferer(referer: string | null): boolean {
  if (!referer) return false;
  const value = referer.trim();
  // http(s) only. Anything else (android-app://, about:, relative) is either
  // not a browser navigation or not parseable with confidence — serve it.
  const match = /^https?:\/\/(.+)$/i.exec(value);
  if (!match) return false;
  const authority = match[1];
  // An empty authority is malformed, not forged.
  if (!authority) return false;
  // A real referer has a path, so the authority is followed by "/". Anything
  // that reaches the end of the string (or a query/fragment) without one has
  // no path at all.
  return !/[/]/.test(authority);
}

/**
 * UA-vs-header CONSISTENCY check for the two forged browser personas behind
 * the Sep 14-15 2026 heap-OOM crash loop (12+ `next-server` exit-134 restarts
 * a day, always inside a 03:00-07:00 UTC burst): a residential-proxy fleet
 * (81% CN-geolocated) doing ~28k cold long-tail SSR renders/hr — 45,847 req/hr
 * from 43,948 one-request "sessions", 0 authenticated, 0 web-vitals beacons —
 * wearing Chrome 142-145 / Edge / Firefox 151 UAs WITH valid client hints and
 * Sec-Fetch-* headers, so it passed every earlier shed. A tcpdump of the
 * plaintext Caddy->Next leg found the tells. Like the client-hints and
 * no-slash-referer rules these are protocol invariants — no conforming browser
 * emits them — which is what makes a per-request 429 safe:
 *
 *  - "forged_chromium": desktop Chromium >= 100 ALWAYS advertises
 *    `application/signed-exchange;v=b3;q=0.7` in its navigation Accept header
 *    (SXG shipped in Chrome 73, never removed; Edge/Chromium/Vivaldi/Arc
 *    inherit it). The fleet sends the pre-73 Accept with a Chrome/14x UA. In
 *    the same capture every real-looking Chrome/Edge navigation (US/TR/ID,
 *    incl. real Edge 148) carried it — and a `Priority` header — while every
 *    fleet request carried neither. Brave (brand in Sec-CH-UA), Opera, Yandex,
 *    Samsung, WebView, iOS Chrome (CriOS), Electron and declared bots are
 *    excluded from the match rather than trusted to carry SXG.
 *  - "forged_firefox": Firefox >= 65 ALWAYS lists `image/webp` in its
 *    navigation Accept (avif since 92; png,svg since ~128) AND always sends
 *    `Upgrade-Insecure-Requests: 1` on document navigations. The 24/7
 *    "Firefox 151" persona (~7k req/hr) sends the 2018 Accept
 *    (`text/html,application/xhtml+xml,application/xml;q=0.9` + the bare
 *    wildcard at q=0.8 — no image/* types) and no UIR. BOTH must be missing.
 *  - "forged_client_hints" (Dec 6 2026): `Sec-CH-UA` is the low-entropy brand
 *    list and carries only each brand's MAJOR version (`"Google Chrome";v="146"`).
 *    Dotted versions exist only in `Sec-CH-UA-Full-Version-List`. The Dec 6
 *    fleet (Mac "Chrome/142|145|146", zh-CN, ~44k cold renders/hr) sends
 *    `"Not/A)Brand";v="99.0.0.0"` while passing both checks above. Any UA.
 *  - "no_sec_fetch" (Dec 11 2026): desktop Chromium sends `Sec-Fetch-*` on
 *    EVERY request to an HTTPS origin (navigations, its own RSC fetches, API
 *    calls; Chrome 76+). The Dec 11 fleet (Windows "Chrome/120-156",
 *    residential IPs in BR/AR/VN/PK/BD/US, 217 ASNs in 20 s, no cookie) sends
 *    a Chrome UA and `Sec-CH-UA` with NO `Sec-Fetch-*` at all: 330 of 604
 *    requests in a 20 s capture, while every signed-in request and every
 *    genuine RSC fetch in the same capture carried them. It doubled origin
 *    renders and took render p50 from ~225 ms to ~1.2 s. `Sec-CH-UA` is
 *    required so crawlers and curl (which send neither) never match. This is
 *    the ONE persona check that is not limited to navigations: the missing
 *    header is the signal.
 *
 * The other three are document navigations only (`Sec-Fetch-Mode: navigate` + `Sec-Fetch-Dest:
 * document`): RSC/prefetch/API fetches are `cors`, and crawlers that send no
 * Sec-Fetch headers at all (Googlebot, link unfurlers) can never match. The
 * caller must still exempt signed-in sessions and Cloudflare-verified bots.
 * Fails OPEN on anything unexpected — a false positive blocks a person, a miss
 * costs one render.
 *
 * TWIN of the `@forgedchromium` / `@forgedfirefox` / `@forgedclienthints` matchers in the Caddyfile,
 * (and `@nosecfetchchromium`), which shed first (a Caddy 429 never reaches Next, so it never becomes a
 * page_view row — Caddy's /metrics is where those show up). Keep the two in
 * sync. Tests: bot-detection.test.ts ("isForgedBrowserPersona").
 */
export type ForgedPersona = "forged_chromium" | "forged_firefox" | "forged_client_hints" | "no_sec_fetch";

/** A dotted version inside a `Sec-CH-UA` brand entry, e.g. `v="99.0.0.0"`. */
const DOTTED_SEC_CH_UA_VERSION_RE = /v="\d+\.\d/;

const CHROMIUM_DESKTOP_UA_RE = /\bChrome\/[1-9]\d\d\.\d+\.\d+\.\d+\s+Safari\/537\.36/i;
const CHROMIUM_PERSONA_EXCLUDE_RE =
  /(Mobile|Android|wv\)|CriOS|OPR\/|YaBrowser|SamsungBrowser|Electron|HeadlessChrome|bot|spider|crawl|preview|fetch)/i;
const FIREFOX_MODERN_UA_RE = /\bFirefox\/(6[5-9]|[7-9]\d|[1-9]\d\d)\./i;
const DECLARED_BOT_UA_RE = /(bot|spider|crawl|preview|fetch)/i;

export function isForgedBrowserPersona(headers: {
  get: (name: string) => string | null;
}): ForgedPersona | null {
  try {
    const ua = headers.get("user-agent") ?? "";
    if (!ua) return null;

    if (
      headers.get("sec-fetch-mode") === null &&
      headers.get("sec-ch-ua") !== null &&
      CHROMIUM_DESKTOP_UA_RE.test(ua) &&
      !CHROMIUM_PERSONA_EXCLUDE_RE.test(ua)
    ) {
      return "no_sec_fetch";
    }

    if ((headers.get("sec-fetch-mode") ?? "").trim().toLowerCase() !== "navigate") return null;
    if ((headers.get("sec-fetch-dest") ?? "").trim().toLowerCase() !== "document") return null;
    const accept = headers.get("accept") ?? "";

    if (DOTTED_SEC_CH_UA_VERSION_RE.test(headers.get("sec-ch-ua") ?? "")) return "forged_client_hints";

    if (CHROMIUM_DESKTOP_UA_RE.test(ua) && !CHROMIUM_PERSONA_EXCLUDE_RE.test(ua)) {
      if (/brave/i.test(headers.get("sec-ch-ua") ?? "")) return null;
      return /signed-exchange/i.test(accept) ? null : "forged_chromium";
    }

    if (FIREFOX_MODERN_UA_RE.test(ua) && !DECLARED_BOT_UA_RE.test(ua)) {
      const hasWebp = /image\/webp/i.test(accept);
      const hasUir = headers.get("upgrade-insecure-requests") !== null;
      return !hasWebp && !hasUir ? "forged_firefox" : null;
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * TRUE when Cloudflare has cryptographically/DNS-verified the client as a known
 * good bot — i.e. `cf.client.bot`, surfaced to the origin as `X-Verified-Bot` by
 * a request-header Transform Rule (Cloudflare exposes it only as a ruleset
 * field). Cloudflare verifies via reverse DNS and published IP ranges.
 *
 * WHY THIS MATTERS: every other bot signal we have is UA-derived, and a UA is
 * free to forge — `audience.ts` says so explicitly ("a forged Googlebot lands
 * here; reverse-DNS is out of scope"). This is the first signal we have ever had
 * that a crawler is genuinely who it claims to be, and it is free on the
 * Cloudflare plan. CloudFront had no equivalent.
 *
 * Returns false when the header is absent, so it is inert behind CloudFront and
 * during the migration — never a silent behaviour change.
 */
export function isVerifiedBot(headers: { get: (name: string) => string | null }): boolean {
  return headers.get("x-verified-bot") === "true";
}

/**
 * Cloudflare's category for a verified bot ("Search Engine Crawler",
 * "AI Crawler", …) from `cf.verified_bot_category`, or null. Only meaningful
 * when `isVerifiedBot` is true.
 */
export function verifiedBotCategory(headers: {
  get: (name: string) => string | null;
}): string | null {
  const raw = headers.get("x-verified-bot-category");
  const value = raw?.trim();
  return value ? value : null;
}

export function detectBotFromRequest(
  userAgent: string,
  secChUa: string | null,
  webdriverHeader: string | null
): BotDetectionResult {
  if (webdriverHeader === "1") {
    return { isBot: true, botType: "webdriver", botCategory: "scraper" };
  }
  if (secChUa && /headless/i.test(secChUa)) {
    return { isBot: true, botType: "headless_hint", botCategory: "scraper" };
  }
  const uaResult = detectBot(userAgent);
  if (uaResult.isBot) return uaResult;
  // Chromium >= 89 sends sec-ch-ua client hints on every HTTPS request. A UA
  // claiming modern Chrome with NO client hints is an HTTP client wearing a
  // browser costume (the post-GA scraper fleet: 1.0 views/session, no JS).
  // iOS Chrome/Edge (CriOS/EdgiOS) are WebKit and send no hints — excluded.
  if (secChUa === null && /chrome\/\d{2,}/i.test(userAgent) && !/crios|edgios/i.test(userAgent)) {
    return { isBot: true, botType: "missing_client_hints", botCategory: "scraper" };
  }
  return uaResult;
}

// =============================================================================
// Suspicious Traffic Detection
// =============================================================================

export interface SuspiciousTrafficResult {
  suspicious: boolean;
  reason: string | null;
  confidence: "low" | "medium" | "high";
}

interface SuspiciousTrafficInput {
  userAgent: string;
  acceptLanguage: string | null;
  acceptEncoding: string | null;
  referer: string | null;
  requestsPerMinute?: number;
}

/**
 * Detect suspicious (likely automated) traffic patterns
 * beyond simple bot detection
 */
export function detectSuspiciousTraffic(request: SuspiciousTrafficInput): SuspiciousTrafficResult {
  // Missing standard headers that browsers always send
  if (!request.acceptLanguage && !request.acceptEncoding) {
    return {
      suspicious: true,
      reason: "missing_browser_headers",
      confidence: "high",
    };
  }

  // Missing accept-language specifically (most bots miss this)
  if (!request.acceptLanguage) {
    return {
      suspicious: true,
      reason: "missing_accept_language",
      confidence: "medium",
    };
  }

  // Suspiciously high request rate (>60 req/min from single session)
  if (request.requestsPerMinute && request.requestsPerMinute > 60) {
    return {
      suspicious: true,
      reason: "high_request_rate",
      confidence: "high",
    };
  }

  // Very short user agent (suspicious)
  if (request.userAgent.length < 20) {
    return {
      suspicious: true,
      reason: "short_user_agent",
      confidence: "low",
    };
  }

  return {
    suspicious: false,
    reason: null,
    confidence: "low",
  };
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Check if a bot should be tracked (some bots like search engines are useful to track)
 */
export function shouldTrackBot(botCategory: BotCategory | null): boolean {
  // Track search engines and social bots (useful for SEO analysis)
  if (botCategory === "search_engine" || botCategory === "social") {
    return true;
  }
  // Track AI crawlers (useful for monitoring AI training data access)
  if (botCategory === "ai") {
    return true;
  }
  // Skip monitoring tools, scrapers, and generic tools
  return false;
}

/**
 * Get a human-readable description of a bot type
 */
export function getBotDescription(botType: string): string {
  const descriptions: Record<string, string> = {
    googlebot: "Google Search Crawler",
    bingbot: "Bing Search Crawler",
    facebook: "Facebook Link Preview",
    twitter: "Twitter/X Card Fetcher",
    lighthouse: "Google Lighthouse Audit",
    openai: "OpenAI GPTBot",
    anthropic: "Anthropic Claude Bot",
    generic_bot: "Generic Bot",
    empty_ua: "Empty User Agent",
  };

  return descriptions[botType] || `Bot: ${botType}`;
}
