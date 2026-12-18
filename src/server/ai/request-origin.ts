/**
 * Origin check for the paid Cue endpoints (chat, speech, voice sessions).
 *
 * Browsers send `Origin` on every POST, same-origin included, so a request from
 * our own pages always carries our host. This stops another website from
 * spending Cue through its visitors' browsers (and their sessions). It does not
 * stop a script, which can send any header: the per-visitor limits and the
 * daily caps are the guard there.
 *
 * Allowed: the host the request was sent to (Caddy keeps `Host`; beta and dev
 * work without config) and the host of NEXT_PUBLIC_SITE_URL.
 */

function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).host.toLowerCase();
  } catch {
    return null;
  }
}

export function isSameSiteRequest(
  headers: Headers,
  siteUrl: string | undefined = process.env.NEXT_PUBLIC_SITE_URL
): boolean {
  const originHost = hostOf(headers.get("origin"));
  if (!originHost) return false;

  const allowed = new Set<string>();
  const requestHost = (headers.get("x-forwarded-host") ?? headers.get("host"))?.split(",")[0]?.trim().toLowerCase();
  if (requestHost) allowed.add(requestHost);
  const siteHost = hostOf(siteUrl);
  if (siteHost) allowed.add(siteHost);

  return allowed.has(originHost);
}

export const CROSS_SITE_ERROR = "Cue only answers requests from themoviebrowser.com.";
