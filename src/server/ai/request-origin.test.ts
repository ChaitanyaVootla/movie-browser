import { describe, expect, it } from "vitest";
import { isSameSiteRequest } from "./request-origin";

const SITE = "https://themoviebrowser.com";

function h(values: Record<string, string>): Headers {
  return new Headers(values);
}

describe("isSameSiteRequest", () => {
  it("accepts our own pages", () => {
    expect(isSameSiteRequest(h({ origin: SITE, host: "themoviebrowser.com" }), SITE)).toBe(true);
  });

  it("accepts the host the request was sent to (beta, local dev)", () => {
    expect(
      isSameSiteRequest(h({ origin: "https://beta.themoviebrowser.com", host: "beta.themoviebrowser.com" }), SITE)
    ).toBe(true);
    expect(isSameSiteRequest(h({ origin: "http://localhost:3009", host: "localhost:3009" }), SITE)).toBe(true);
  });

  it("rejects another website", () => {
    expect(isSameSiteRequest(h({ origin: "https://evil.example", host: "themoviebrowser.com" }), SITE)).toBe(false);
    expect(
      isSameSiteRequest(h({ origin: "https://themoviebrowser.com.evil.example", host: "themoviebrowser.com" }), SITE)
    ).toBe(false);
  });

  it("rejects a request with no Origin, or a malformed one", () => {
    expect(isSameSiteRequest(h({ host: "themoviebrowser.com" }), SITE)).toBe(false);
    expect(isSameSiteRequest(h({ origin: "null", host: "themoviebrowser.com" }), SITE)).toBe(false);
  });

  it("uses the first forwarded host when a proxy sets one", () => {
    expect(
      isSameSiteRequest(
        h({ origin: "https://beta.themoviebrowser.com", "x-forwarded-host": "beta.themoviebrowser.com, internal", host: "127.0.0.1:3002" }),
        SITE
      )
    ).toBe(true);
  });
});
