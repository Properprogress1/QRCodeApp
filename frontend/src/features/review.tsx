"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Printer, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { ErrorNotice, Heading, Loading, Status } from "@/components/shared";
import { api, ApiError } from "@/lib/api";
import { money, processed, recipientName, transaction } from "@/lib/contracts";
import { overviewQuery, transactionQuery } from "@/lib/queries";

export function Review({ id }: { id: string }) {
  const client = useQueryClient();
  const options = transactionQuery(id);
  const query = useQuery(options);
  const lock = useRef(false);
  const [payer, setPayer] = useState<1 | 2>(1);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [alreadyProcessed, setAlreadyProcessed] = useState(false);
  const mutation = useMutation({
    mutationFn: () => api(`process/${id}`, processed, { post: true, payer }),
  });

  async function reconcile() {
    const current = await api(`transaction/${id}`, transaction);
    if (current.id !== id) throw new ApiError("INVALID_RESPONSE", 502);
    client.setQueryData(options.queryKey, current);
    await client.invalidateQueries({ queryKey: overviewQuery.queryKey });
    return current;
  }
  async function confirm() {
    if (lock.current || unknown || query.data?.status !== "PENDING") return;
    lock.current = true;
    setBusy(true);
    setNotice("");
    try {
      const latest = await reconcile();
      if (latest.status === "COMPLETED") {
        setAlreadyProcessed(true);
        return;
      }
      if (latest.status !== "PENDING") return;
      const result = await mutation.mutateAsync();
      if (result.transactionId !== id)
        throw new ApiError("INVALID_RESPONSE", 502);
      const confirmed = await reconcile();
      if (confirmed.status !== "COMPLETED")
        throw new ApiError("INVALID_RESPONSE", 502);
    } catch (error) {
      if (
        error instanceof ApiError &&
        [400, 401, 403, 404, 422].includes(error.status)
      ) {
        setNotice(error.message);
        return;
      }
      if (error instanceof ApiError && error.code === "ALREADY_PROCESSED")
        setAlreadyProcessed(true);
      try {
        const latest = await reconcile();
        if (latest.status === "PENDING") {
          setUnknown(true);
          setNotice(
            "Payment outcome unknown. Check the status before confirming again.",
          );
        }
      } catch {
        setUnknown(true);
        setNotice(
          "Payment outcome unknown. Check the transaction status when the service reconnects.",
        );
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function check() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await reconcile();
      setUnknown(false);
      setNotice("");
    } catch {
      setNotice("The current transaction status could not be verified.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (query.isPending)
    return (
      <>
        <Heading
          title="Review payment"
          description="Retrieving the transaction from the payment service."
        />
        <Loading />
      </>
    );
  if (query.isError || query.data.id !== id)
    return (
      <>
        <Heading
          title="Payment unavailable"
          description="The transaction could not be verified."
        />
        <ErrorNotice
          message={query.error?.message ?? "Invalid transaction response."}
          retry={() => void query.refetch()}
        />
        <Button asChild variant="outline" className="spaced">
          <Link href="/scan">Return to scan</Link>
        </Button>
      </>
    );
  const record = query.data,
    complete = record.status === "COMPLETED";
  const cancelled = record.status === "CANCELLED";
  return (
    <>
      <Heading
        title={
          complete
            ? alreadyProcessed
              ? "Payment already processed"
              : "Payment completed"
            : cancelled
              ? "Payment request cancelled"
              : "Review payment"
        }
        description={
          complete
            ? "Backend-confirmed demo receipt."
            : cancelled
              ? "This payment request can no longer be paid."
              : "Verify the details before confirming a simulated transfer."
        }
      />
      <section className="panel padded receipt">
        {complete && <CheckCircle2 size={38} className="success-icon" />}
        <div className="receipt-amount">
          {money(record.amount, record.currency)}
        </div>
        <Status status={record.status} />
        <dl>
          <dt>Recipient</dt>
          <dd>{recipientName(record.recipientUserId)}</dd>
          <dt>Requested from</dt>
          <dd>{recipientName(record.userId)}</dd>
          {record.description && (
            <>
              <dt>{record.merchantId ? "Order reference" : "Note"}</dt>
              <dd>{record.description}</dd>
            </>
          )}
          <dt>Currency</dt>
          <dd>{record.currency}</dd>
          <dt>Reference</dt>
          <dd>
            <code>{record.id}</code>
          </dd>
          <dt>Request created</dt>
          <dd>{record.createdAt.slice(0, 19).replace("T", " ")}</dd>
        </dl>
        {!complete && !cancelled && notice && <ErrorNotice message={notice} />}
        {!complete && !cancelled && (
          <label className="form no-print">
            Paying as
            <select
              value={payer}
              disabled={busy || unknown}
              onChange={(event) => {
                setPayer(event.target.value === "2" ? 2 : 1);
                setNotice("");
              }}
            >
              <option value={1}>{recipientName(1)}</option>
              <option value={2}>{recipientName(2)}</option>
            </select>
          </label>
        )}
        {!complete && !cancelled && payer !== record.userId && (
          <p role="status">
            Select {recipientName(record.userId)} to confirm this request.
          </p>
        )}
        <div className="actions no-print">
          {complete ? (
            <>
              <Button onClick={() => window.print()}>
                <Printer size={17} /> Print demo receipt
              </Button>
              <Button asChild variant="outline">
                <Link href="/dashboard">Return to dashboard</Link>
              </Button>
            </>
          ) : (
            <>
              {cancelled ? null : unknown ? (
                <Button disabled={busy} onClick={() => void check()}>
                  <RefreshCw size={17} /> Check status
                </Button>
              ) : (
                <ConfirmDialog
                  disabled={
                    busy || payer !== record.userId || record.currency !== "USD"
                  }
                  onConfirm={() => void confirm()}
                >{`Pay ${money(record.amount, record.currency)} to ${recipientName(record.recipientUserId)}.`}</ConfirmDialog>
              )}
              <Button variant="outline" asChild>
                <Link href="/scan">Return to scan</Link>
              </Button>
            </>
          )}
        </div>
        {busy && <p role="status">Processing payment…</p>}
        {!complete && !cancelled && record.currency !== "USD" && (
          <p role="status">
            Only USD transactions can be confirmed in this demo.
          </p>
        )}
        <p className="muted">Simulated payment · Demo environment</p>
      </section>
    </>
  );
}
