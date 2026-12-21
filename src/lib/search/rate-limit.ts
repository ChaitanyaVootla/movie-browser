import { extractIP } from "@/lib/geoip";

// Single PM2 process. The global cap also bounds map growth under IP churn.
const WINDOW_MS = 10_000;
const MAX_PER_IP = 12;
const MAX_TOTAL = 80;
const counts = new Map<string, number>();
let expiresAt = 0;
let total = 0;

/** Returns zero when admitted, otherwise the seconds until the window resets. */
export function checkSearchRateLimit(headers: Pick<Headers, "get">): number {
  const now = Date.now();
  if (now >= expiresAt) {
    expiresAt = now + WINDOW_MS;
    counts.clear();
    total = 0;
  }

  const ip = extractIP(headers);
  const hits = counts.get(ip) ?? 0;
  if (total >= MAX_TOTAL || hits >= MAX_PER_IP) {
    return Math.ceil((expiresAt - now) / 1000);
  }
  counts.set(ip, hits + 1);
  total++;
  return 0;
}
