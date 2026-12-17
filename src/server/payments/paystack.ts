import "server-only";
import { env, paymentMode } from "../config/server-env";
import { hmac, safeEqual } from "../security/crypto";
import { GatewayError, type GatewayTransaction, type PaymentGateway } from "./types";

/**
 * Paystack (https://paystack.com/docs/api/). Amounts are sent in the
 * sub-unit (kobo/cents). Webhooks: X-Paystack-Signature = HMAC-SHA512 of the
 * raw body with the secret key.
 */
const key = () => {
  const k = env().PAYSTACK_SECRET_KEY;
  if (!k) throw new GatewayError("Paystack is not configured (PAYSTACK_SECRET_KEY missing)");
  return k;
};

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${env().PAYSTACK_API_BASE}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let body: { status?: boolean; message?: string; data?: T; meta?: { pageCount?: number } } = {};
  try {
    body = JSON.parse(text);
  } catch {
    /* non-JSON */
  }
  if (!res.ok || body.status === false) throw new GatewayError(`Paystack: ${body.message ?? `HTTP ${res.status}`}`, text.slice(0, 5000));
  return body.data as T;
}

const toMinor = (n: number) => Math.round(n * 100);
const toMajor = (n: number) => Math.round(n) / 100;

export const paystack: PaymentGateway = {
  id: "paystack",
  label: "Paystack",
  isConfigured: () => !!env().PAYSTACK_SECRET_KEY,
  mode: () => paymentMode().paystack,
  supports: (c) => c === "NGN" || c === "USD",

  async initialise(r) {
    const data = await call<{ authorization_url: string; reference: string }>("/transaction/initialize", {
      method: "POST",
      body: JSON.stringify({
        email: r.email,
        amount: toMinor(r.amount),
        currency: r.currency,
        reference: r.reference,
        callback_url: r.callbackUrl,
        metadata: { booking_id: r.bookingId, booking_reference: r.bookingReference, custom_fields: [{ display_name: "Booking", variable_name: "booking", value: r.bookingReference }] },
      }),
    });
    if (data.reference !== r.reference) throw new GatewayError("Paystack returned a different reference");
    return { checkoutUrl: data.authorization_url };
  },

  async verify(reference) {
    const d = await call<{ id: number; status: string; reference: string; amount: number; currency: string; fees: number | null; paid_at: string | null }>(
      `/transaction/verify/${encodeURIComponent(reference)}`,
    );
    return {
      status: d.status === "success" ? "success" : d.status === "ongoing" || d.status === "pending" || d.status === "processing" ? "pending" : "failed",
      reference: d.reference,
      gatewayTransactionId: String(d.id),
      amountPaid: toMajor(d.amount),
      currency: d.currency,
      fee: d.fees != null ? toMajor(d.fees) : null,
      paidAt: d.paid_at,
      raw: d,
    };
  },

  parseWebhook(rawBody, headers) {
    const sig = headers.get("x-paystack-signature") ?? "";
    const k = env().PAYSTACK_SECRET_KEY;
    const valid = !!k && !!sig && safeEqual(hmac("sha512", k, rawBody), sig);
    let p: { event?: string; data?: { id?: number; reference?: string; transaction_reference?: string; status?: string } } = {};
    try {
      p = JSON.parse(rawBody);
    } catch {
      return { valid: false, eventType: "malformed", eventId: null, reference: null, payload: null };
    }
    const type = p.event ?? "unknown";
    if (type.startsWith("refund.")) {
      return {
        valid,
        eventType: type,
        eventId: `${type}:${p.data?.id ?? ""}`,
        reference: null,
        refund: { gatewayRefundId: p.data?.id != null ? String(p.data.id) : null, transactionReference: p.data?.transaction_reference ?? null, status: type === "refund.processed" ? "processed" : type === "refund.failed" ? "failed" : "pending" },
        payload: p,
      };
    }
    return { valid, eventType: type, eventId: `${type}:${p.data?.id ?? p.data?.reference ?? ""}`, reference: p.data?.reference ?? null, payload: p };
  },

  async refund({ reference, amount }) {
    const d = await call<{ id: number; status: string }>("/refund", { method: "POST", body: JSON.stringify({ transaction: reference, amount: toMinor(amount) }) });
    return { gatewayRefundId: String(d.id), status: d.status === "processed" ? "processed" : "pending" };
  },

  async listTransactions(from, to) {
    const out: GatewayTransaction[] = [];
    for (let page = 1; page <= 50; page++) {
      const res = await fetch(`${env().PAYSTACK_API_BASE}/transaction?perPage=100&page=${page}&from=${from}&to=${to}`, {
        headers: { Authorization: `Bearer ${key()}` },
        cache: "no-store",
      });
      const body = (await res.json()) as { data?: { id: number; reference: string; amount: number; currency: string; fees: number | null; status: string; paid_at: string | null }[]; meta?: { pageCount?: number } };
      for (const t of body.data ?? []) out.push({ reference: t.reference, gatewayTransactionId: String(t.id), amount: toMajor(t.amount), currency: t.currency, fee: t.fees != null ? toMajor(t.fees) : null, status: t.status, paidAt: t.paid_at });
      if (!body.meta?.pageCount || page >= body.meta.pageCount) break;
    }
    return out;
  },
};
