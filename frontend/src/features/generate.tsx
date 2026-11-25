"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { ArrowRight, Copy, Download, QrCode } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorNotice, Heading, Status } from "@/components/shared";
import { api } from "@/lib/api";
import {
  decimal,
  generated,
  money,
  payment,
  type Payment,
} from "@/lib/contracts";
import { overviewQuery, transactionQuery } from "@/lib/queries";

export function Generate() {
  const client = useQueryClient();
  const [copied, setCopied] = useState("");
  const lock = useRef(false);
  const form = useForm<Payment>({
    resolver: zodResolver(payment),
    defaultValues: {
      userId: 1,
      merchantId: 12345,
      amount: "",
      currency: "USD",
    },
  });
  const mutation = useMutation({
    mutationFn: async (request: Payment) => ({
      ...(await api("generate", generated, { post: true, body: request })),
      request,
    }),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: overviewQuery.queryKey }),
  });
  const amount = decimal.safeParse(
    useWatch({ control: form.control, name: "amount" }),
  );
  const result = mutation.data;
  const current = useQuery({
    ...transactionQuery(result?.transactionId ?? ""),
    enabled: !!result,
  });
  const image = result ? `data:image/png;base64,${result.qrCodeBase64}` : "";
  async function submit(request: Payment) {
    if (lock.current) return;
    lock.current = true;
    setCopied("");
    try {
      await mutation.mutateAsync(request);
    } catch {
      /* Mutation state renders the error. */
    } finally {
      lock.current = false;
    }
  }
  return (
    <>
      <Heading
        title="Generate payment QR"
        description="Create a payment request for the seeded merchant and customer."
      />
      <div className="two">
        <section className="panel padded">
          <h2>Payment details</h2>
          <form
            className="form"
            onSubmit={(event) => void form.handleSubmit(submit)(event)}
          >
            <label>
              Customer
              <select value={1} onChange={() => form.setValue("userId", 1)}>
                <option value={1}>Demo customer #1</option>
              </select>
            </label>
            <label>
              Merchant
              <select
                value={12345}
                onChange={() => form.setValue("merchantId", 12345)}
              >
                <option value={12345}>Demo merchant #12345</option>
              </select>
            </label>
            <div className="form-row">
              <label>
                Amount
                <input
                  {...form.register("amount")}
                  autoComplete="off"
                  inputMode="decimal"
                  placeholder="0.00"
                  maxLength={20}
                  aria-invalid={!!form.formState.errors.amount}
                  aria-describedby={
                    form.formState.errors.amount ? "amount-error" : undefined
                  }
                />
              </label>
              <label>
                Currency
                <select {...form.register("currency")}>
                  <option>USD</option>
                </select>
              </label>
            </div>
            {form.formState.errors.amount && (
              <p id="amount-error" role="alert" className="field-error">
                Enter a positive amount with up to two decimal places.
              </p>
            )}
            <div className="summary">
              <span>Request total</span>
              <strong>
                {amount.success ? money(amount.data) : "Enter amount"}
              </strong>
            </div>
            <Button
              disabled={mutation.isPending || form.formState.isSubmitting}
            >
              <QrCode size={17} />
              {mutation.isPending ? "Generating…" : "Generate QR code"}
            </Button>
          </form>
          {mutation.isError && <ErrorNotice message={mutation.error.message} />}
        </section>
        <section className="panel padded qr-panel">
          <h2>Payment QR</h2>
          {result ? (
            <div className="qr-result">
              {/* The backend returns a validated Base64 PNG for direct display and download. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                width="220"
                height="220"
                src={image}
                alt="Scan this QR code to review the payment"
              />
              <div aria-live="polite">
                <strong>{money(result.request.amount)}</strong>
                <p>USD · Demo merchant #12345</p>
                <Status status={current.data?.status ?? "PENDING"} />
              </div>
              <div className="reference">
                <span>Transaction reference</span>
                <code>{result.transactionId}</code>
              </div>
              <div className="actions">
                <Button asChild variant="outline">
                  <a href={image} download="qrpay-payment.png">
                    <Download size={16} /> Download
                  </a>
                </Button>
                <Button
                  variant="outline"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(result.transactionId);
                      setCopied("Reference copied.");
                    } catch {
                      setCopied("Copy the reference manually.");
                    }
                  }}
                >
                  <Copy size={16} /> Copy reference
                </Button>
              </div>
              <p role="status">{copied}</p>
              <Button asChild>
                <Link href={`/payment/${result.transactionId}`}>
                  Review payment <ArrowRight size={16} />
                </Link>
              </Button>
            </div>
          ) : (
            <div className="empty qr-empty">
              <QrCode size={46} />
              <strong>Your QR code will appear here</strong>
              <span>Enter an amount to create a payment request.</span>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
