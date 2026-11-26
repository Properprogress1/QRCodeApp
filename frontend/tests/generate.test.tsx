import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Generate } from "@/features/generate";

afterEach(() => vi.unstubAllGlobals());
it("validates the form and renders the QR returned by the server", async () => {
  const id = "d4fc046d-3003-4c7c-8ca7-ae6c30fe22ae";
  const fetcher = vi.fn().mockImplementation(async (path: string) => {
    if (path.includes("transaction/"))
      return Response.json({
        id,
        userId: 1,
        merchantId: 12345,
        amount: "5.25",
        currency: "USD",
        status: "PENDING",
        createdAt: "2026-11-26T00:00:00",
        paymentPath: `/payment/${id}`,
      });
    return Response.json({
      transactionId: id,
      paymentPath: `/payment/${id}`,
      qrCodeBase64: "aGVsbG8=",
    });
  });
  vi.stubGlobal("fetch", fetcher);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <Generate />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Generate QR code" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("positive amount");
  expect(fetcher).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Amount"), {
    target: { value: "5.25" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Generate QR code" }));
  expect(
    await screen.findByAltText("Scan this QR code to review the payment"),
  ).toHaveAttribute("src", "data:image/png;base64,aGVsbG8=");
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toMatchObject({
    amount: "5.25",
    userId: 1,
    merchantId: 12345,
    currency: "USD",
  });
  expect(screen.getByRole("link", { name: "Review payment" })).toHaveAttribute(
    "href",
    `/payment/${id}`,
  );
});
