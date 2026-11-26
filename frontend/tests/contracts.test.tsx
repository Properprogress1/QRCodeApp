import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import {
  decodeReference,
  generated,
  money,
  payment,
  transaction,
} from "@/lib/contracts";
import { ConfirmDialog } from "@/components/ui/dialog";
import { ErrorNotice, Loading, Status } from "@/components/shared";
import { csvCell, TransactionTable } from "@/features/history";
const id = "d4fc046d-3003-4c7c-8ca7-ae6c30fe22ae";

describe("payment data", () => {
  it("validates the seeded accounts and exact decimal amount", () => {
    const request = {
      userId: 1,
      merchantId: 12345,
      currency: "USD",
      amount: "0.01",
    };
    expect(payment.safeParse(request).success).toBe(true);
    for (const amount of ["0", "-2", "1e2", "0.001", "100000000000000000"])
      expect(payment.safeParse({ ...request, amount }).success).toBe(false);
    expect(payment.safeParse({ ...request, userId: 3 }).success).toBe(false);
    const personal = { ...request, merchantId: undefined, recipientUserId: 2 };
    expect(payment.safeParse(personal).success).toBe(true);
    expect(payment.safeParse({ ...personal, userId: 2 }).success).toBe(false);
    expect(payment.safeParse({ ...personal, merchantId: 12345 }).success).toBe(
      false,
    );
    expect(money("99999999999999999.99")).toBe("$99,999,999,999,999,999.99");
  });
  it("accepts backend QR and plain references, and rejects URLs", () => {
    expect(decodeReference(JSON.stringify(id)).data).toBe(id);
    expect(decodeReference(id.toUpperCase()).data).toBe(id);
    expect(decodeReference("https://example.org/" + id).success).toBe(false);
    expect(
      generated.safeParse({
        transactionId: id,
        paymentPath: `/payment/${id}`,
        qrCodeBase64: "<html>",
      }).success,
    ).toBe(false);
  });
  it("requires authoritative amounts and statuses", () => {
    const record = {
      id,
      userId: 1,
      merchantId: 12345,
      currency: "USD",
      amount: "50.00",
      createdAt: "2026-11-26T00:00:00",
      paymentPath: `/payment/${id}`,
      status: "COMPLETED",
    };
    expect(transaction.safeParse(record).success).toBe(true);
    expect(transaction.safeParse({ ...record, amount: 50 }).success).toBe(
      false,
    );
    expect(transaction.safeParse({ ...record, status: "FAILED" }).success).toBe(
      false,
    );
  });
  it("quotes CSV values and neutralizes spreadsheet formulas", () => {
    expect(csvCell(" =SUM(1,2)")).toBe('"\' =SUM(1,2)"');
    expect(csvCell('a"b')).toBe('"a""b"');
  });
});
describe("accessible payment components", () => {
  it("waits for explicit dialog confirmation", () => {
    const confirm = vi.fn();
    render(
      <ConfirmDialog disabled={false} onConfirm={confirm}>
        Pay $1.00.
      </ConfirmDialog>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm payment" }));
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(confirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Pay now" }));
    expect(confirm).toHaveBeenCalledOnce();
  });
  it("shows accessible loading, error, empty and pending states", () => {
    render(
      <>
        <Loading />
        <ErrorNotice message="Unavailable" />
        <TransactionTable rows={[]} />
        <Status status="PENDING" />
      </>,
    );
    expect(screen.getByRole("status", { name: "Loading data" })).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("Unavailable");
    expect(screen.getByText("No transactions to show")).toBeVisible();
    expect(screen.getByText("Pending")).toBeVisible();
  });
});
