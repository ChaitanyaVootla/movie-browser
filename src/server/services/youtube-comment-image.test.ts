import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { commentImagePath, verifyCommentImagePath } from "./youtube-comment-image";

const ID = "UgxGikczHaY8fmN-4rZ4AaABAg";

describe("comment image address", () => {
  beforeEach(() => vi.stubEnv("AUTH_SECRET", "test-secret"));
  afterEach(() => vi.unstubAllEnvs());

  const parts = () => commentImagePath(ID)!.split("/").slice(2);

  it("is stable and verifies back to the comment", () => {
    expect(commentImagePath(ID)).toBe(commentImagePath(ID));
    expect(commentImagePath(ID)).toMatch(/^\/yt-comment-img\/UgxGikczHaY8fmN-4rZ4AaABAg\/[\w-]{22}$/);
    expect(verifyCommentImagePath(parts())).toBe(ID);
  });

  it("rejects another comment id, a wrong or missing signature, and odd ids", () => {
    const [, sig] = parts();
    expect(verifyCommentImagePath(["UgxOtherComment-4rZ4AaABAg", sig])).toBeNull();
    expect(verifyCommentImagePath([ID, "x".repeat(22)])).toBeNull();
    expect(verifyCommentImagePath([ID, "é".repeat(22)])).toBeNull();
    expect(verifyCommentImagePath([ID])).toBeNull();
    expect(commentImagePath("../../etc/passwd")).toBeUndefined();
  });

  it("gives no address without a secret", () => {
    vi.stubEnv("AUTH_SECRET", "");
    vi.stubEnv("NEXTAUTH_SECRET", "");
    expect(commentImagePath(ID)).toBeUndefined();
  });
});
