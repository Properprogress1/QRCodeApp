"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { ArrowRight, Copy, Download, Link2, QrCode } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ErrorNotice, Heading, Status } from "@/components/shared";
import { api, ApiError } from "@/lib/api";
import {
  decimal,
  generated,
  money,
  payment,
  reference,
  recipientName,
  transaction,
  type Payment,
} from "@/lib/contracts";
import { overviewQuery, transactionQuery } from "@/lib/queries";

const recentKey = "qrpay:recent-request";

function rememberKey(name: string, key: string) {
  try {
    sessionStorage.setItem(name, key);
  } catch {
    // The current request remains recoverable in this view.
  }
}

function savedKey(name: string) {
  try {
    return sessionStorage.getItem(name);
  } catch {
    return null;
  }
}

export function Generate({
  recoveryReference,
  initialRecipient,
}: { recoveryReference?: unknown; initialRecipient?: 1 | 2 } = {}) {
  const client = useQueryClient();
  const [copied, setCopied] = useState("");
  const lock = useRef(false);
  const activeKey = useRef<{ id: string; key: string } | null>(null);
  const attempt = useRef<{ request: Payment; key: string } | null>(null);
  const [lastRecovered, setLastRecovered] = useState<Awaited<
    ReturnType<typeof recoverLast>
  > | null>(null);
  const form = useForm<Payment>({
    resolver: zodResolver(payment),
    defaultValues: {
      userId: initialRecipient === 1 ? 2 : 1,
      merchantId: initialRecipient === undefined ? 12345 : undefined,
      recipientUserId: initialRecipient,
      amount: "",
      currency: "USD",
    },
  });
  const recipient = useWatch({
    control: form.control,
    name: "recipientUserId",
  });
  const payer = useWatch({ control: form.control, name: "userId" });
  const refreshOverview = () =>
    client.invalidateQueries({ queryKey: overviewQuery.queryKey });
  const mutation = useMutation({
    mutationFn: async ({ request, key }: { request: Payment; key: string }) => {
      const data = await api("generate", generated, {
        post: true,
        body: {
          ...request,
          description: request.description?.trim() || undefined,
        },
        requestKey: key,
      });
      activeKey.current = { id: data.transactionId, key };
      rememberKey(data.transactionId, key);
      return { ...data, request };
    },
    onSuccess: refreshOverview,
  });
  const recoveredId = reference.safeParse(recoveryReference).data;
  const recovery = useQuery({
    queryKey: ["payment-qr", recoveredId],
    queryFn: ({ signal }) => api(`qr/${recoveredId}`, generated, { signal }),
    enabled: !!recoveredId,
  });
  async function recoverLast() {
    const key = savedKey(recentKey);
    if (!key)
      throw new Error("There is no request to recover in this browser tab.");
    const data = await api("recover", generated, { requestKey: key });
    activeKey.current = { id: data.transactionId, key };
    rememberKey(data.transactionId, key);
    return data;
  }
  const recover = useMutation({
    mutationFn: recoverLast,
    onSuccess: (data) => {
      mutation.reset();
      setLastRecovered(data);
      void refreshOverview();
    },
  });
  const amount = decimal.safeParse(
    useWatch({ control: form.control, name: "amount" }),
  );
  const result =
    mutation.isPending || mutation.isError
      ? undefined
      : (mutation.data ?? lastRecovered ?? recovery.data);
  const id = result?.transactionId ?? "";
  const current = useQuery({ ...transactionQuery(id), enabled: !!id });
  const cancellation = useMutation({
    mutationFn: async (paymentId: string) => {
      const key =
        activeKey.current?.id === paymentId
          ? activeKey.current.key
          : savedKey(paymentId);
      if (!key)
        throw new Error(
          "Open this request in the tab that created it to cancel it.",
        );
      const updated = await api(`cancel/${paymentId}`, transaction, {
        post: true,
        requestKey: key,
      });
      if (updated.id !== paymentId || updated.status !== "CANCELLED") {
        throw new ApiError("INVALID_RESPONSE", 502);
      }
      return updated;
    },
    onSuccess: (updated) => {
      client.setQueryData(transactionQuery(updated.id).queryKey, updated);
      void refreshOverview();
    },
    onError: () =>
      client.invalidateQueries({ queryKey: transactionQuery(id).queryKey }),
  });
  const pending = current.data?.status === "PENDING";
  const displayAmount = current.data?.amount ?? mutation.data?.request.amount;
  const image = result ? `data:image/png;base64,${result.qrCodeBase64}` : "";
  const ambiguous =
    mutation.error instanceof ApiError &&
    (mutation.error.status === 0 || mutation.error.status >= 500);
  async function send(request: Payment, key: string) {
    if (lock.current) return;
    lock.current = true;
    setCopied("");
    cancellation.reset();
    try {
      await mutation.mutateAsync({ request, key });
    } catch {
      // The error and recovery action are rendered with the mutation.
    } finally {
      lock.current = false;
    }
  }
  function submit(request: Payment) {
    if (lock.current || ambiguous) return;
    const key = crypto.randomUUID();
    attempt.current = { request, key };
    rememberKey(recentKey, key);
    return send(request, key);
  }
  return (
    <>
      <Heading
        title="Request money"
        description="Create a fixed-amount QR code for a merchant or individual."
      />
      <div className="two">
        <section className="panel padded">
          <h2>Payment details</h2>
          <form
            className="form"
            onSubmit={(event) => void form.handleSubmit(submit)(event)}
          >
            <label>
              Request as
              <select
                value={recipient ?? 12345}
                onChange={(event) => {
                  const selected = Number(event.target.value);
                  const individual =
                    selected === 1 || selected === 2 ? selected : undefined;
                  const nextPayer = individual === 1 ? 2 : 1;
                  form.setValue("recipientUserId", individual);
                  form.setValue(
                    "merchantId",
                    individual === undefined ? 12345 : undefined,
                  );
                  form.setValue("userId", nextPayer);
                }}
              >
                <option value={12345}>{recipientName()}</option>
                <option value={1}>{recipientName(1)}</option>
                <option value={2}>{recipientName(2)}</option>
              </select>
            </label>
            <label>
              Requested from
              <select
                value={payer}
                onChange={(event) => {
                  const selected = event.target.value === "2" ? 2 : 1;
                  form.setValue("userId", selected);
                }}
              >
                {[1, 2]
                  .filter((id) => id !== recipient)
                  .map((id) => (
                    <option key={id} value={id}>
                      {recipientName(id)}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              {recipient === undefined
                ? "Order reference (optional)"
                : "Note (optional)"}
              <input {...form.register("description")} maxLength={255} />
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
              disabled={
                ambiguous ||
                recover.isPending ||
                mutation.isPending ||
                form.formState.isSubmitting
              }
            >
              <QrCode size={17} />
              {mutation.isPending ? "Generating…" : "Generate QR code"}
            </Button>
          </form>
          {mutation.isError && (
            <ErrorNotice
              message={
                ambiguous
                  ? "The request may have been saved. Retry to recover the same QR code."
                  : mutation.error.message
              }
              retry={
                ambiguous
                  ? () => {
                      const last = attempt.current;
                      if (last) void send(last.request, last.key);
                    }
                  : undefined
              }
            />
          )}
          <div className="actions">
            <Button
              variant="outline"
              disabled={mutation.isPending || recover.isPending}
              onClick={() => void recover.mutate()}
            >
              Recover last request
            </Button>
          </div>
          {recover.isError && <ErrorNotice message={recover.error.message} />}
          {recovery.isError && <ErrorNotice message={recovery.error.message} />}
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
                {displayAmount && <strong>{money(displayAmount)}</strong>}
                <p>
                  USD ·{" "}
                  {recipientName(
                    current.data
                      ? current.data.recipientUserId
                      : mutation.data?.request.recipientUserId,
                  )}
                </p>
                {current.data && <Status status={current.data.status} />}
              </div>
              <div className="reference">
                <span>Transaction reference</span>
                <code>{result.transactionId}</code>
              </div>
              {pending && (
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
                        await navigator.clipboard.writeText(
                          result.transactionId,
                        );
                        setCopied("Reference copied.");
                      } catch {
                        setCopied("Copy the reference manually.");
                      }
                    }}
                  >
                    <Copy size={16} /> Copy reference
                  </Button>
                  <Button
                    variant="outline"
                    onClick={async () => {
                      const url = new URL(
                        result.paymentPath,
                        window.location.origin,
                      ).href;
                      try {
                        await navigator.clipboard.writeText(url);
                        setCopied("Payment link copied.");
                      } catch {
                        setCopied(url);
                      }
                    }}
                  >
                    <Link2 size={16} /> Copy payment link
                  </Button>
                  <ConfirmDialog
                    disabled={cancellation.isPending}
                    onConfirm={() => cancellation.mutate(result.transactionId)}
                    labels={{
                      trigger: "Cancel request",
                      title: "Cancel this payment request?",
                      confirm: "Cancel request",
                      dismiss: "Keep request",
                    }}
                  >
                    The QR code and payment link will stop accepting payments.
                  </ConfirmDialog>
                </div>
              )}
              {cancellation.isError && (
                <ErrorNotice message={cancellation.error.message} />
              )}
              <p className="reference" role="status">
                {copied}
              </p>
              <Button asChild>
                <Link href={result.paymentPath}>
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
