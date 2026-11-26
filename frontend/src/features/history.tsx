"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  ArrowDownToLine,
  ChevronLeft,
  ChevronRight,
  History as HistoryIcon,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorNotice, Heading, Loading, Status } from "@/components/shared";
import { overviewQuery } from "@/lib/queries";
import { money, recipientName, type Transaction } from "@/lib/contracts";

export function TransactionTable({ rows }: { rows: Transaction[] }) {
  if (!rows.length)
    return (
      <div className="empty">
        <HistoryIcon size={23} />
        <strong>No transactions to show</strong>
        <span>Payments matching this view will appear here.</span>
      </div>
    );
  return (
    <div
      className="table-scroll"
      tabIndex={0}
      role="region"
      aria-label="Transaction records"
    >
      <table>
        <thead>
          <tr>
            <th scope="col">Transaction reference</th>
            <th scope="col">Created</th>
            <th scope="col">Payer → recipient</th>
            <th scope="col">Amount</th>
            <th scope="col">Status</th>
            <th scope="col">Details</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td title={row.id}>
                <code>{row.id.slice(0, 8)}…</code>
              </td>
              <td>
                <time dateTime={row.createdAt}>
                  {row.createdAt.slice(0, 16).replace("T", " ")}
                </time>
              </td>
              <td>
                {recipientName(row.userId)} →{" "}
                {recipientName(row.recipientUserId)}
              </td>
              <td>{money(row.amount, row.currency)}</td>
              <td>
                <Status status={row.status} />
              </td>
              <td>
                <Link
                  href={row.paymentPath}
                  aria-label={`View transaction ${row.id}`}
                >
                  View
                </Link>
                {row.status === "PENDING" && (
                  <>
                    {" "}
                    ·{" "}
                    <Link href={`/generate?reference=${row.id}`}>
                      Recover QR
                    </Link>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function csvCell(value: string) {
  const safe =
    /^[\s\uFEFF]*[=+@\-\t\r\n]/.test(value) || /^[\t\r\n]/.test(value)
      ? "'" + value
      : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}
function exportRows(rows: Transaction[]) {
  const raw = [
    ["Reference", "Date", "Amount", "Currency", "Status"],
    ...rows.map((row) => [
      row.id,
      row.createdAt,
      row.amount,
      row.currency,
      row.status,
    ]),
  ];
  const url = URL.createObjectURL(
    new Blob([raw.map((row) => row.map(csvCell).join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "qrpay-demo-transactions.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function History() {
  const query = useQuery(overviewQuery);
  const [search, setSearch] = useState(""),
    [status, setStatus] = useState(""),
    [account, setAccount] = useState(""),
    [currency, setCurrency] = useState(""),
    [date, setDate] = useState(""),
    [order, setOrder] = useState("newest"),
    [page, setPage] = useState(0);
  const rows = query.data?.transactions ?? [];
  const matches = rows
    .filter(
      (row) =>
        row.id.includes(search.trim().toLowerCase()) &&
        (!status || row.status === status) &&
        (!account ||
          [row.userId, row.recipientUserId, row.merchantId].some(
            (id) => id === Number(account),
          )) &&
        (!currency || row.currency === currency) &&
        (!date || row.createdAt.startsWith(date)),
    )
    .sort((a, b) =>
      order === "newest"
        ? b.createdAt.localeCompare(a.createdAt)
        : a.createdAt.localeCompare(b.createdAt),
    );
  const pages = Math.max(1, Math.ceil(matches.length / 10));
  const active = Math.min(page, pages - 1);
  return (
    <>
      <Heading
        title="Transactions"
        description="Search and review the latest 500 seeded-account transactions."
      >
        <div className="actions">
          <Button
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            <RefreshCw size={16} /> Refresh
          </Button>
          <Button
            onClick={() => exportRows(matches)}
            disabled={!matches.length}
          >
            <ArrowDownToLine size={16} /> Export CSV
          </Button>
        </div>
      </Heading>
      <section className="panel">
        <div className="filters">
          <label>
            Reference
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search reference"
            />
          </label>
          <label>
            Status
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </label>
          <label>
            Account
            <select
              value={account}
              onChange={(event) => {
                setAccount(event.target.value);
                setPage(0);
              }}
            >
              <option value="">All accounts</option>
              <option value="12345">{recipientName()}</option>
              <option value="1">{recipientName(1)}</option>
              <option value="2">{recipientName(2)}</option>
            </select>
          </label>
          <label>
            Currency
            <select
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All currencies</option>
              {Array.from(new Set(rows.map((row) => row.currency))).map(
                (code) => (
                  <option key={code}>{code}</option>
                ),
              )}
            </select>
          </label>
          <label>
            Created date
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setPage(0);
              }}
            />
          </label>
          <label>
            Sort
            <select
              value={order}
              onChange={(e) => {
                setOrder(e.target.value);
                setPage(0);
              }}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </label>
        </div>
        {query.isPending ? (
          <Loading />
        ) : query.isError ? (
          <ErrorNotice
            message={query.error.message}
            retry={() => void query.refetch()}
          />
        ) : (
          <TransactionTable
            rows={matches.slice(active * 10, active * 10 + 10)}
          />
        )}
        <div className="pagination">
          <span>{matches.length} matching transactions</span>
          <div className="actions">
            <Button
              variant="outline"
              aria-label="Previous page"
              disabled={active === 0}
              onClick={() => setPage(active - 1)}
            >
              <ChevronLeft size={16} />
            </Button>
            <span>
              Page {active + 1} of {pages}
            </span>
            <Button
              variant="outline"
              aria-label="Next page"
              disabled={active + 1 === pages}
              onClick={() => setPage(active + 1)}
            >
              <ChevronRight size={16} />
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
