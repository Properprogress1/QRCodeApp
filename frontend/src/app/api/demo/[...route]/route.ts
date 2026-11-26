import { z } from "zod";
import {
  generated,
  overview,
  payment,
  processed,
  reference,
  transaction,
} from "@/lib/contracts";

const upstreamHosts = new Set(["localhost", "127.0.0.1", "backend"]);
const errors: Record<string, number> = {
  TRANSACTION_NOT_FOUND: 404,
  SELF_PAYMENT: 400,
  PAYER_MISMATCH: 403,
  USER_NOT_FOUND: 404,
  MERCHANT_NOT_FOUND: 404,
  ALREADY_PROCESSED: 409,
  PAYMENT_CANCELLED: 409,
  CANCELLATION_FORBIDDEN: 403,
  REQUEST_KEY_CONFLICT: 409,
  INVALID_REQUEST_KEY: 400,
  INSUFFICIENT_BALANCE: 422,
};
const json = (payload: unknown, status = 200) =>
  Response.json(payload, { status, headers: { "Cache-Control": "no-store" } });
const problem = (code: string, status: number) => json({ code }, status);

async function body(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return;
  const reader = request.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let output = "",
    size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 4096) {
      await reader.cancel();
      return;
    }
    output += decoder.decode(value, { stream: true });
  }
  return JSON.parse(output + decoder.decode()) as unknown;
}

async function handle(
  request: Request,
  { params }: { params: Promise<{ route: string[] }> },
) {
  const [action, id, ...rest] = (await params).route;
  const read = request.method === "GET";
  if (rest.length || (id && !reference.safeParse(id).success))
    return problem("INVALID_REFERENCE", 400);
  let path: string;
  let schema: z.ZodType;
  let payload: PaymentInput | undefined;
  const key = request.headers.get("idempotency-key");
  const payer = request.headers.get("x-demo-payer") ?? "1";
  if (read && action === "overview" && !id) {
    const account = new URL(request.url).searchParams.get("account");
    if (account !== null && !["1", "2", "12345"].includes(account))
      return problem("INVALID_PAYMENT", 400);
    path =
      account === null
        ? "/api/demo/overview"
        : `/api/demo/overview?account=${account}`;
    schema = overview;
  } else if (read && action === "transaction" && id) {
    path = `/api/demo/transactions/${id}`;
    schema = transaction;
  } else if (read && action === "recover" && !id) {
    path = "/api/demo/requests/current";
    schema = generated;
  } else if (read && action === "qr" && id) {
    path = `/api/demo/transactions/${id}/qr`;
    schema = generated;
  } else if (!read && action === "cancel" && id) {
    path = `/api/demo/transactions/${id}/cancel`;
    schema = transaction;
  } else if (!read && action === "generate" && !id) {
    path = "/api/payments/generate-qr";
    schema = generated;
  } else if (!read && action === "process" && id) {
    path = `/api/payments/process/${id}`;
    schema = processed;
  } else return problem("NOT_FOUND", 404);
  if (
    !read &&
    request.headers.get("origin") !==
      (process.env.QRPAY_ORIGIN ?? "http://localhost:3000")
  )
    return problem("FORBIDDEN", 403);
  if (
    (action === "cancel" ||
      action === "recover" ||
      (action === "generate" && key !== null)) &&
    !reference.safeParse(key).success
  )
    return problem("INVALID_REQUEST_KEY", 400);
  if (action === "generate") {
    const parsed = payment.safeParse(
      await body(request).catch(() => undefined),
    );
    if (!parsed.success) return problem("INVALID_PAYMENT", 400);
    payload = parsed.data;
  }
  const controller = AbortSignal.timeout(
    Number(process.env.QRPAY_TIMEOUT_MS) || 8000,
  );
  const signal = AbortSignal.any([controller, request.signal]);
  try {
    const upstream = new URL(
      process.env.SPRING_BOOT_API_URL ?? "http://localhost:8080",
    );
    if (
      !upstreamHosts.has(upstream.hostname) ||
      !["http:", "https:"].includes(upstream.protocol) ||
      upstream.username ||
      upstream.password
    )
      return problem("UNAVAILABLE", 503);
    if (action === "process") {
      if (payer !== "1" && payer !== "2")
        return problem("INVALID_PAYMENT", 400);
      const lookup = await fetch(
        new URL(`/api/demo/transactions/${id}`, upstream),
        { signal, cache: "no-store", redirect: "error" },
      );
      if (lookup.status === 404) return problem("TRANSACTION_NOT_FOUND", 404);
      if (!lookup.ok) return problem("UNAVAILABLE", 503);
      const record = transaction.safeParse(await lookup.json());
      if (
        !record.success ||
        record.data.id !== id ||
        record.data.currency !== "USD"
      )
        return problem("INVALID_PAYMENT", 400);
      if (record.data.status === "CANCELLED")
        return problem("PAYMENT_CANCELLED", 409);
      if (record.data.status === "COMPLETED")
        return problem("ALREADY_PROCESSED", 409);
    }
    const response = await fetch(new URL(path, upstream), {
      method: request.method,
      cache: "no-store",
      redirect: "error",
      signal,
      headers: {
        Accept: "application/json",
        ...(action === "process" ? { "X-Demo-Payer": payer } : {}),
        ...(key &&
        (action === "generate" || action === "cancel" || action === "recover")
          ? { "Idempotency-Key": key }
          : {}),
        ...(payload ? { "Content-Type": "application/json" } : {}),
      },
      body: payload ? JSON.stringify(payload) : undefined,
    });
    if (!response.headers.get("content-type")?.startsWith("application/json"))
      return problem("INVALID_RESPONSE", 502);
    const data: unknown = await response.json();
    if (!response.ok) {
      const code = z.object({ code: z.string() }).safeParse(data);
      if (code.success && errors[code.data.code] === response.status)
        return problem(code.data.code, response.status);
      if ([400, 401, 403].includes(response.status))
        return problem(
          response.status === 400
            ? "INVALID_PAYMENT"
            : response.status === 401
              ? "UNAUTHORIZED"
              : "FORBIDDEN",
          response.status,
        );
      return problem("UNAVAILABLE", 503);
    }
    const parsed = schema.safeParse(data);
    return parsed.success
      ? json(parsed.data)
      : problem("INVALID_RESPONSE", 502);
  } catch {
    return controller.aborted
      ? problem("TIMEOUT", 504)
      : problem("UNAVAILABLE", 503);
  }
}
type PaymentInput = z.infer<typeof payment>;
export { handle as GET, handle as POST };
