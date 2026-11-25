"use client";
import { ErrorNotice } from "@/components/shared";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="content">
      <h1>Something went wrong</h1>
      <ErrorNotice message="The workspace could not load." retry={reset} />
    </main>
  );
}
