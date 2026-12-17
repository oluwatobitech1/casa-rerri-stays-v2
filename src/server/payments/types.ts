import type { PaymentGatewayId } from "@/lib/types";

export type Ccy = "NGN" | "USD";

export interface InitialiseRequest {
  reference: string; // CRSPAY-<bookingRef>-<n>
  bookingId: string;
  bookingReference: string;
  amount: number; // major units
  currency: Ccy;
  email: string;
  name: string;
  phone?: string | null;
  callbackUrl: string;
}

export interface VerifyResult {
  status: "success" | "failed" | "pending";
  reference: string;
  gatewayTransactionId: string | null;
  amountPaid: number; // major units
  currency: string;
  fee: number | null; // major units
  paidAt: string | null;
  raw: unknown;
}

export interface WebhookParse {
  valid: boolean;
  eventType: string;
  eventId: string | null;
  reference: string | null; // our CRSPAY reference (charges)
  refund?: { gatewayRefundId: string | null; transactionReference: string | null; status: "processed" | "failed" | "pending" };
  payload: unknown;
}

export interface GatewayTransaction {
  reference: string;
  gatewayTransactionId: string;
  amount: number;
  currency: string;
  fee: number | null;
  status: string;
  paidAt: string | null;
}

export interface PaymentGateway {
  readonly id: PaymentGatewayId;
  readonly label: string;
  isConfigured(): boolean;
  mode(): "test" | "live" | "missing";
  supports(currency: Ccy): boolean;
  initialise(req: InitialiseRequest): Promise<{ checkoutUrl: string }>;
  verify(reference: string, hint?: { transactionId?: string | null }): Promise<VerifyResult>;
  parseWebhook(rawBody: string, headers: Headers): WebhookParse;
  refund(input: { reference: string; gatewayTransactionId: string | null; amount: number; currency: Ccy }): Promise<{ gatewayRefundId: string; status: "pending" | "processed" }>;
  listTransactions(fromISO: string, toISO: string): Promise<GatewayTransaction[]>;
}

export class GatewayError extends Error {
  constructor(
    message: string,
    public readonly raw?: unknown,
  ) {
    super(message);
    this.name = "GatewayError";
  }
}

/**
 * Acceptance rule (payment flow step 5): successful, same reference, same
 * currency, and paid amount ≥ expected. Anything else is not "paid".
 */
export function acceptance(v: Pick<VerifyResult, "status" | "reference" | "amountPaid" | "currency">, expected: { reference: string; amount: number; currency: Ccy }): "success" | "failed" | "pending" | "amount_mismatch" {
  if (v.reference !== expected.reference) return "failed";
  if (v.status === "pending") return "pending";
  if (v.status !== "success") return "failed";
  if (v.currency !== expected.currency) return "amount_mismatch";
  if (v.amountPaid + 0.005 < expected.amount) return "amount_mismatch";
  return "success";
}

/** NGN → Paystack, USD → Flutterwave (unless Paystack USD is enabled). */
export function recommendedGateway(currency: Ccy, paystackUsd: boolean): PaymentGatewayId {
  return currency === "NGN" || paystackUsd ? "paystack" : "flutterwave";
}
