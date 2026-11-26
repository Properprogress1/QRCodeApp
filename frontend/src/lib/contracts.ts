import { z } from "zod";
export const reference = z.uuid();
export const decimal = z.string().regex(/^\d{1,17}(?:\.\d{1,2})?$/);
export const payment = z.object({
  userId: z.literal(1),
  merchantId: z.literal(12345),
  amount: decimal.pipe(
    z
      .string()
      .refine(
        (value) => cents(value) > 0n,
        "Enter an amount greater than zero",
      ),
  ),
  currency: z.literal("USD"),
});
const paymentPath = z.string().regex(/^\/payment\/[a-f0-9-]{36}$/);
export const transaction = z
  .object({
    id: reference,
    userId: z.literal(1),
    merchantId: z.literal(12345),
    amount: decimal,
    currency: z.string().min(1).max(50),
    status: z.enum(["PENDING", "COMPLETED", "CANCELLED"]),
    paymentPath,
    createdAt: z.iso
      .datetime({ local: true, precision: undefined })
      .or(z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)),
  })
  .refine((record) => record.paymentPath === `/payment/${record.id}`);
export const overview = z.object({
  customerBalance: decimal,
  merchantBalance: decimal,
  transactions: z.array(transaction).max(500),
});
export const generated = z
  .object({
    transactionId: reference,
    paymentPath,
    qrCodeBase64: z
      .string()
      .max(100000)
      .regex(/^[A-Za-z0-9+/]+={0,2}$/),
  })
  .refine(
    (record) => record.paymentPath === `/payment/${record.transactionId}`,
  );

export const processed = z.object({
  transactionId: reference,
  status: z.literal("SUCCESS"),
});
export type Transaction = z.infer<typeof transaction>;
export type Payment = z.infer<typeof payment>;
export function cents(value: string) {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}
export function money(value: string | bigint, currency = "USD") {
  const amount = typeof value === "bigint" ? value : cents(value);
  return `${currency === "USD" ? "$" : currency + " "}${(amount / 100n).toLocaleString("en-US")}.${String(amount % 100n).padStart(2, "0")}`;
}
export function decodeReference(payload: string) {
  const input = payload.trim();
  return reference.safeParse(
    input.startsWith('"') && input.endsWith('"')
      ? input.slice(1, -1).toLowerCase()
      : input.toLowerCase(),
  );
}
