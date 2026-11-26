"use client";
import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CircleCheck,
  History,
  QrCode,
  ScanLine,
  Store,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorNotice, Heading, Loading } from "@/components/shared";
import { overviewQuery } from "@/lib/queries";
import { cents, money } from "@/lib/contracts";
import { TransactionTable } from "./history";
const ActivityChart = dynamic(() => import("./activity-chart"), {
  loading: () => <Loading />,
});

function dateRange() {
  const now = new Date();
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now);
    date.setDate(now.getDate() - 6 + index);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return {
      key,
      day: date.toLocaleDateString("en-US", { weekday: "short" }),
    };
  });
}
export function Dashboard({
  view = "dashboard",
}: {
  view?: "dashboard" | "merchant" | "customer";
}) {
  const query = useQuery(overviewQuery);
  const title =
    view === "merchant"
      ? "Merchant dashboard"
      : view === "customer"
        ? "Customer dashboard"
        : "Payment overview";
  const description =
    view === "merchant"
      ? "Track incoming demo payments for merchant #12345."
      : view === "customer"
        ? "Review activity and balances for demo customer #1."
        : "Monitor balances, transactions, and payment activity in your demo workspace.";
  const rows = query.data?.transactions ?? [];
  const complete = rows.filter((row) => row.status === "COMPLETED");
  const pending = rows.filter((row) => row.status === "PENDING").length;
  const cancelled = rows.length - complete.length - pending;
  const volume = complete
    .filter((row) => row.currency === "USD")
    .reduce((sum, row) => sum + cents(row.amount), 0n);
  const merchantView = view === "merchant";
  const chart = dateRange().map(({ key, day }) => {
    const records = complete.filter((row) => row.createdAt.startsWith(key));
    if (!merchantView) {
      return { day, total: records.length, label: String(records.length) };
    }
    const revenue = records
      .filter((row) => row.currency === "USD")
      .reduce((sum, row) => sum + cents(row.amount), 0n);
    return { day, total: Number(revenue) / 100, label: money(revenue) };
  });
  return (
    <>
      <Heading title={title} description={description}>
        <div className="actions">
          {view !== "merchant" && (
            <Button variant="outline" asChild>
              <Link href="/scan">
                <ScanLine size={17} /> Scan & pay
              </Link>
            </Button>
          )}
          {view !== "customer" && (
            <Button asChild>
              <Link href="/generate">
                <QrCode size={17} /> Generate QR
              </Link>
            </Button>
          )}
        </div>
      </Heading>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorNotice
          message={query.error.message}
          retry={() => void query.refetch()}
        />
      ) : (
        <>
          <div className="stats">
            {view !== "merchant" && (
              <Metric
                icon={Wallet}
                label="Customer balance"
                value={money(query.data.customerBalance)}
                caption="Demo customer #1"
              />
            )}
            {view !== "customer" && (
              <Metric
                icon={Store}
                label="Merchant balance"
                value={money(query.data.merchantBalance)}
                caption="Demo merchant #12345"
              />
            )}
            <Metric
              icon={History}
              label="Total transactions"
              value={String(rows.length)}
              caption={`${complete.length} completed · ${pending} pending · ${cancelled} cancelled`}
            />
            <Metric
              icon={ArrowUpRight}
              label="Payment volume"
              value={money(volume)}
              caption="Completed USD payments"
            />
          </div>
          <div className="analytics">
            <section className="panel chart-panel">
              <div className="section-head">
                <div>
                  <h2>
                    {merchantView
                      ? "Received payment volume"
                      : "Payment activity"}
                  </h2>
                  <p>
                    {merchantView
                      ? "Completed USD volume by request date"
                      : "Completed payments by request date"}
                  </p>
                </div>
                <span className="pill">
                  <CalendarDays size={14} /> Last 7 days
                </span>
              </div>
              <ActivityChart data={chart} currency={merchantView} />
            </section>
            <section className="panel distribution">
              <div className="section-head">
                <div>
                  <h2>Transaction status</h2>
                  <p>Breakdown by current status</p>
                </div>
                <Activity size={18} />
              </div>
              <div
                className="donut"
                style={
                  {
                    "--completed": `${rows.length ? (complete.length / rows.length) * 100 : 0}%`,
                    "--pending": `${rows.length ? ((complete.length + pending) / rows.length) * 100 : 0}%`,
                  } as React.CSSProperties
                }
              >
                <div>
                  <strong>{rows.length}</strong>
                  <span>Transactions</span>
                </div>
              </div>
              <div className="legend">
                <span>
                  <i className="green-dot" /> Completed{" "}
                  <strong>{complete.length}</strong>
                </span>
                <span>
                  <i className="gold-dot" /> Pending <strong>{pending}</strong>
                </span>
                <span>
                  Cancelled <strong>{cancelled}</strong>
                </span>
              </div>
            </section>
          </div>
          <section className="panel table-panel">
            <div className="section-head">
              <div>
                <h2>Recent transactions</h2>
                <p>Latest payments in this workspace</p>
              </div>
              <Button variant="ghost" asChild>
                <Link href="/transactions">
                  View all <ArrowRight size={15} />
                </Link>
              </Button>
            </div>
            <TransactionTable rows={rows.slice(0, 5)} />
          </section>
          {rows.length === 500 && (
            <p className="muted">
              Analytics cover the 500 most recent demo transactions.
            </p>
          )}
        </>
      )}
    </>
  );
}
function Metric({
  icon: Icon,
  label,
  value,
  caption,
}: {
  icon: typeof CircleCheck;
  label: string;
  value: string;
  caption: string;
}) {
  return (
    <section className="panel metric">
      <span className="metric-icon">
        <Icon size={18} />
      </span>
      <p>{label}</p>
      <strong>{value}</strong>
      <small>{caption}</small>
    </section>
  );
}
