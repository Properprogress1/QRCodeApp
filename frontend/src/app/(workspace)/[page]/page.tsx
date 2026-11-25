import { notFound } from "next/navigation";
import { Dashboard } from "@/features/dashboard";
import { Generate } from "@/features/generate";
import { History } from "@/features/history";
import { Scan } from "@/features/scan";
import { Settings } from "@/features/settings";

export default async function WorkspacePage({
  params,
}: {
  params: Promise<{ page: string }>;
}) {
  const { page } = await params;
  switch (page) {
    case "dashboard":
    case "merchant":
    case "customer":
      return <Dashboard view={page} />;
    case "generate":
      return <Generate />;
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
