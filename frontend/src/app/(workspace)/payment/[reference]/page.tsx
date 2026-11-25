import Link from "next/link";
import { reference } from "@/lib/contracts";
import { Review } from "@/features/review";
export default async function PaymentPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const id = reference.safeParse((await params).reference);
  return id.success ? (
    <Review id={id.data} />
  ) : (
    <>
      <h1>Invalid transaction</h1>
      <p>Enter a valid transaction reference.</p>
      <Link href="/scan">Return to scan</Link>
    </>
  );
}
