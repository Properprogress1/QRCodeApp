import { afterEach, expect, it, vi } from "vitest";
import { api } from "@/lib/api";
import { processed } from "@/lib/contracts";
afterEach(() => vi.unstubAllGlobals());
it("normalizes backend errors and never retries a mutation", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(
      Response.json({ code: "INSUFFICIENT_BALANCE" }, { status: 422 }),
    );
  vi.stubGlobal("fetch", fetcher);
  await expect(
    api("process/example", processed, { post: true }),
  ).rejects.toMatchObject({ code: "INSUFFICIENT_BALANCE", status: 422 });
  expect(fetcher).toHaveBeenCalledTimes(1);
});
it("rejects malformed success and handles interrupted requests", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ status: "SUCCESS" }))
      .mockRejectedValueOnce(new TypeError("Offline")),
  );
  await expect(
    api("process/example", processed, { post: true }),
  ).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  await expect(
    api("process/example", processed, { post: true }),
  ).rejects.toMatchObject({ code: "NETWORK" });
});
