import { notFound } from "next/navigation";
import { Dashboard } from "@/features/dashboard";
import { Generate } from "@/features/generate";
import { History } from "@/features/history";
import { Scan } from "@/features/scan";
import { Settings } from "@/features/settings";

export default async function WorkspacePage({
  params,
  searchParams,
}: {
  params: Promise<{ page: string }>;
  searchParams: Promise<{
    reference?: string | string[];
    recipient?: string | string[];
  }>;
}) {
  const { page } = await params;
  switch (page) {
    case "dashboard":
    case "merchant":
    case "customer":
      return <Dashboard view={page} />;
    case "generate": {
      const { reference, recipient } = await searchParams;
      const initialRecipient =
        recipient === "1" ? 1 : recipient === "2" ? 2 : undefined;
      return (
        <Generate
          key={recipient?.toString()}
          recoveryReference={reference}
          initialRecipient={initialRecipient}
        />
      );
    }
    case "transactions":
      return <History />;
    case "scan":
      return <Scan />;
    case "settings":
      return <Settings />;
    default:
      notFound();
  }
}
