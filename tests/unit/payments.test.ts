import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { acceptance, recommendedGateway } from "@/server/payments/types";
import { bookingReference, BOOKING_REFERENCE_PATTERN, paymentReference, PAYMENT_REFERENCE_PATTERN } from "@/server/payments/references";
import { resetEnvCache } from "@/server/config/server-env";
import { paystack } from "@/server/payments/paystack";
import { flutterwave } from "@/server/payments/flutterwave";
import { maskPayload } from "@/server/payments/service-mask";

beforeEach(() => {
  Object.assign(process.env, {
    DATABASE_URL: "postgres://x",
    APP_SECRET: "x".repeat(40),
    DATA_ENCRYPTION_KEY: "1".repeat(64),
    CRON_SECRET: "cron-secret",
    NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
    PAYSTACK_SECRET_KEY: "sk_test_abc",
    FLUTTERWAVE_SECRET_KEY: "FLWSECK_TEST-abc",
    FLUTTERWAVE_SECRET_HASH: "my-hash",
  });
  resetEnvCache();
});

const exp = { reference: "CRSPAY-CRS-261216-ABCDE-1", amount: 495000, currency: "NGN" as const };

describe("payment acceptance (flow step 5)", () => {
  it("accepts only success + same reference + currency + amount ≥ expected", () => {
    expect(acceptance({ status: "success", reference: exp.reference, amountPaid: 495000, currency: "NGN" }, exp)).toBe("success");
    expect(acceptance({ status: "success", reference: exp.reference, amountPaid: 500000, currency: "NGN" }, exp)).toBe("success");
  });
  it("flags tampered or underpaid amounts", () => {
    expect(acceptance({ status: "success", reference: exp.reference, amountPaid: 4950, currency: "NGN" }, exp)).toBe("amount_mismatch");
  });
  it("flags currency mismatch", () => {
    expect(acceptance({ status: "success", reference: exp.reference, amountPaid: 495000, currency: "USD" }, exp)).toBe("amount_mismatch");
  });
  it("rejects a different reference", () => {
    expect(acceptance({ status: "success", reference: "CRSPAY-OTHER", amountPaid: 495000, currency: "NGN" }, exp)).toBe("failed");
  });
  it("passes through failed and pending", () => {
    expect(acceptance({ status: "failed", reference: exp.reference, amountPaid: 0, currency: "NGN" }, exp)).toBe("failed");
    expect(acceptance({ status: "pending", reference: exp.reference, amountPaid: 0, currency: "NGN" }, exp)).toBe("pending");
  });
});

describe("gateway selection", () => {
  it("NGN → Paystack, USD → Flutterwave unless Paystack USD is enabled", () => {
    expect(recommendedGateway("NGN", false)).toBe("paystack");
    expect(recommendedGateway("USD", false)).toBe("flutterwave");
    expect(recommendedGateway("USD", true)).toBe("paystack");
  });
});

describe("references (FR-4.4)", () => {
  it("formats CRS-YYMMDD-XXXXX in Lagos time with unambiguous characters", () => {
    const r = bookingReference(new Date("2026-12-16T23:30:00Z"), () => 0);
    expect(r).toBe("CRS-261217-AAAAA");
    for (let i = 0; i < 200; i++) expect(bookingReference()).toMatch(BOOKING_REFERENCE_PATTERN);
  });
  it("payment references embed the booking reference and attempt", () => {
    const p = paymentReference("CRS-261216-ABCDE", 2);
    expect(p).toBe("CRSPAY-CRS-261216-ABCDE-2");
    expect(p).toMatch(PAYMENT_REFERENCE_PATTERN);
  });
});

describe("webhook signatures", () => {
  const body = JSON.stringify({ event: "charge.success", data: { id: 42, reference: exp.reference } });
  it("Paystack: valid HMAC-SHA512 of the raw body", () => {
    const sig = createHmac("sha512", "sk_test_abc").update(body).digest("hex");
    const r = paystack.parseWebhook(body, new Headers({ "x-paystack-signature": sig }));
    expect(r.valid).toBe(true);
    expect(r.reference).toBe(exp.reference);
    expect(r.eventId).toBe("charge.success:42");
  });
  it("Paystack: rejects forged or altered bodies", () => {
    const sig = createHmac("sha512", "sk_test_abc").update(body).digest("hex");
    expect(paystack.parseWebhook(body.replace("42", "43"), new Headers({ "x-paystack-signature": sig })).valid).toBe(false);
    expect(paystack.parseWebhook(body, new Headers({ "x-paystack-signature": "deadbeef" })).valid).toBe(false);
    expect(paystack.parseWebhook(body, new Headers()).valid).toBe(false);
  });
  it("Flutterwave: verif-hash must equal the secret hash", () => {
    const fw = JSON.stringify({ event: "charge.completed", data: { id: 7, tx_ref: exp.reference, status: "successful" } });
    expect(flutterwave.parseWebhook(fw, new Headers({ "verif-hash": "my-hash" })).valid).toBe(true);
    expect(flutterwave.parseWebhook(fw, new Headers({ "verif-hash": "wrong" })).valid).toBe(false);
    expect(flutterwave.parseWebhook(fw, new Headers({ "verif-hash": "my-hash" })).reference).toBe(exp.reference);
  });
  it("parses refund events", () => {
    const rb = JSON.stringify({ event: "refund.processed", data: { id: 9, transaction_reference: exp.reference } });
    const sig = createHmac("sha512", "sk_test_abc").update(rb).digest("hex");
    expect(paystack.parseWebhook(rb, new Headers({ "x-paystack-signature": sig })).refund).toEqual({ gatewayRefundId: "9", transactionReference: exp.reference, status: "processed" });
  });
});

describe("payload masking", () => {
  it("masks personal and card data before storage", () => {
    const m = maskPayload({ customer: { email: "ada@example.com", phone: "08031234567" }, authorization: { last4: "4081" }, amount: 1 }) as Record<string, Record<string, unknown>>;
    expect(m.customer!.email).toBe("a***@example.com");
    expect(String(m.customer!.phone)).not.toContain("0803123");
    expect(m.authorization).toBe("[masked]");
  });
});
