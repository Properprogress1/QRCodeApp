import { afterEach, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/demo/[...route]/route";
const context = (...route: string[]) => ({
  params: Promise.resolve({ route }),
});
const request = (body: string, origin = "http://localhost:3000") =>
  new Request("http://localhost:3000/api/demo/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json", origin },
    body,
  });
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("rejects routes, origins, payloads and upstream destinations outside the allowlist", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  expect(
    (
      await GET(
        new Request("http://localhost/api/demo/status"),
        context("status"),
      )
    ).status,
  ).toBe(404);
  expect(
    (await POST(request("{}", "https://example.org"), context("generate")))
      .status,
  ).toBe(403);
  expect(
    (await POST(request(" ".repeat(4097)), context("generate"))).status,
  ).toBe(400);
  vi.stubEnv("SPRING_BOOT_API_URL", "https://example.org");
  expect(
    (
      await GET(
        new Request("http://localhost/api/demo/overview"),
        context("overview"),
      )
    ).status,
  ).toBe(503);
  expect(fetcher).not.toHaveBeenCalled();
});
it("discards unexpected data and disables caching", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ customerBalance: 1000 })),
  );
  const result = await GET(
    new Request("http://localhost/api/demo/overview"),
    context("overview"),
  );
  expect(result.status).toBe(502);
  expect(result.headers.get("Cache-Control")).toBe("no-store");
});
