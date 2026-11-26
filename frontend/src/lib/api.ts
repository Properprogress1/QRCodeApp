import { z } from "zod";
export class ApiError extends Error {
  constructor(
    public code: string,
    public status: number,
  ) {
    super(messages[code] ?? "An unexpected error occurred.");
  }
}
const messages: Record<string, string> = {
  PAYER_MISMATCH:
    "Switch to the individual named on this request before paying.",
  SELF_PAYMENT: "Choose a different payer and recipient.",
  INVALID_REFERENCE: "Enter a valid transaction reference.",
  TRANSACTION_NOT_FOUND:
    "This transaction was not found in the demo environment.",
  ALREADY_PROCESSED: "This payment has already been processed.",
  INSUFFICIENT_BALANCE: "The demo customer has insufficient balance.",
  PAYMENT_CANCELLED: "This payment request was cancelled.",
  CANCELLATION_FORBIDDEN:
    "This browser tab cannot cancel this payment request.",
  REQUEST_KEY_CONFLICT:
    "This request key was already used with different payment details.",
  INVALID_REQUEST_KEY: "This request key is invalid.",
  INVALID_PAYMENT: "This payment is outside the supported demo settings.",
  UNAUTHORIZED: "Your request could not be authenticated.",
  FORBIDDEN: "The request is forbidden.",
  UNAVAILABLE: "The payment service is unavailable.",
  TIMEOUT: "The payment service timed out.",
  INVALID_RESPONSE: "The payment service returned an unexpected response.",
  NETWORK: "The connection was interrupted.",
};
export async function api<T>(
  path: string,
  schema: z.ZodType<T>,
  options?: {
    signal?: AbortSignal;
    post?: true;
    body?: unknown;
    requestKey?: string;
    payer?: 1 | 2;
  },
) {
  let response: Response;
  try {
    response = await fetch(`/api/demo/${path}`, {
      method: options?.post ? "POST" : "GET",
      signal: options?.signal,
      cache: "no-store",
      headers: {
        ...(options?.payer ? { "X-Demo-Payer": String(options.payer) } : {}),
        ...(options?.body ? { "Content-Type": "application/json" } : {}),
        ...(options?.requestKey
          ? { "Idempotency-Key": options.requestKey }
          : {}),
      },
      body: options?.body ? JSON.stringify(options.body) : undefined,
    });
  } catch (error) {
    if (options?.signal?.aborted) throw error;
    throw new ApiError("NETWORK", 0);
  }
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = z.object({ code: z.string() }).safeParse(data);
    throw new ApiError(
      parsed.success ? parsed.data.code : "INVALID_RESPONSE",
      response.status,
    );
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new ApiError("INVALID_RESPONSE", 502);
  return parsed.data;
}
