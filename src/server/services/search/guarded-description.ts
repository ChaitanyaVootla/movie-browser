import { detectBotFromRequest, isVerifiedBot } from "@/lib/analytics/bot-detection";
import { extractIP } from "@/lib/geoip";
import { searchDescription } from "./description";

// One PM2 worker. Count attempted work (including failures), not page views.
// Neither spoofed client addresses nor a flood of different queries bypasses
// the global caps. Counters reset on process restart.
const cache = new Map<string, { expires: number; task: ReturnType<typeof searchDescription> }>();
const hits = new Map<string, number>();
let reset = 0;
let dailyReset = 0;
let daily = 0;
let active = 0;

export async function guardedDescription(query: string, headers: Headers) {
  const ua = headers.get("user-agent");
  if (
    !ua ||
    isVerifiedBot(headers) ||
    detectBotFromRequest(ua, headers.get("sec-ch-ua"), headers.get("x-analytics-wd")).isBot ||
    process.env.DISABLE_DESCRIPTION_SEARCH === "true"
  )
    return null;

  const now = Date.now();
  const key = query.trim().replace(/\s+/g, " ").toLowerCase();
  const cached = cache.get(key);
  if (cached && cached.expires > now) return cached.task;
  if (now >= reset) {
    reset = now + 600_000;
    hits.clear();
  }
  if (now >= dailyReset) {
    dailyReset = now + 86_400_000;
    daily = 0;
  }
  const ip = extractIP(headers);
  const count = hits.get(ip) ?? 0;
  if (count >= 10 || daily >= 1000 || active >= 2) return null;
  hits.set(ip, count + 1);
  daily++;
  active++;
  cache.delete(key);
  if (cache.size >= 128) cache.delete(cache.keys().next().value!);
  const task = searchDescription(query)
    .catch((error) => {
      cache.delete(key);
      throw error;
    })
    .finally(() => {
      active--;
    });
  cache.set(key, { expires: now + 900_000, task });
  return task;
}
