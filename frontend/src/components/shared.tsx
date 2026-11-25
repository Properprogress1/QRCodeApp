"use client";
import { AlertCircle, CheckCircle2, Clock3 } from "lucide-react";
import { Button } from "./ui/button";
export function Status({ status }: { status: "PENDING" | "COMPLETED" }) {
  const done = status === "COMPLETED",
    Icon = done ? CheckCircle2 : Clock3;
  return (
    <span className={`status ${done ? "done" : "pending"}`}>
      <Icon size={13} />
      {done ? "Completed" : "Pending"}
    </span>
  );
}
export function ErrorNotice({
  message,
  retry,
}: {
  message: string;
  retry?: () => void;
}) {
  return (
    <div className="notice error" role="alert">
      <AlertCircle size={18} />
      <span>{message}</span>
      {retry && (
        <Button variant="outline" onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  );
}
export function Loading() {
  return (
    <div role="status" aria-label="Loading data" className="loading">
      <div />
      <div />
      <div />
    </div>
  );
}
export function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </div>
  );
}
