import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (path: string) => revalidatePath(path) }));
vi.mock("@/server/services/cdn", () => ({ notifyTitleContentChanged: vi.fn() }));

import { NextRequest } from "next/server";
import { POST } from "./route";

function request(body: unknown, secret = "s3cret"): NextRequest {
  return new NextRequest("http://localhost:3002/api/revalidate", {
    method: "POST",
    headers: { "x-revalidate-secret": secret, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/revalidate", () => {
  beforeEach(() => {
    revalidatePath.mockClear();
    vi.stubEnv("AUTH_SECRET", "s3cret");
  });

  it("revalidates the build-prerendered pages by default", async () => {
    const response = await POST(request({}));
    expect(response.status).toBe(200);
    const paths = revalidatePath.mock.calls.map(([path]) => path);
    expect(paths).toEqual(expect.arrayContaining(["/", "/topics"]));
  });

  it("revalidates only the paths it is given", async () => {
    await POST(request({ paths: ["/browse"] }));
    expect(revalidatePath.mock.calls).toEqual([["/browse"]]);
  });

  it("refuses a wrong secret", async () => {
    const response = await POST(request({}, "nope"));
    expect(response.status).toBe(401);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
